/*
 * WHAT THIS FILE IS FOR
 * Tests ExperimentService end to end against a REAL Postgres (Testcontainers): service + entities +
 * Hibernate + Flyway schema together. Covers what a unit test can't:
 *   - data really is saved and reloaded intact (jsonb config/workload snapshot, history rows, hash);
 *   - dirty checking persists submit/cancel without an explicit save();
 *   - the business rules throw the right exceptions (-> 400 / 404 / 409);
 *   - rerun copies everything that determines a result;
 *   - the list filters (status, paperSlug JOIN, implementationId) and pagination produce correct SQL.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ./gradlew build / make backend-test -> PostgresIntegrationTest starts one throwaway Postgres
 *   (shared by all integration tests) -> Flyway migrates + seeds papers -> these tests call the service.
 *   Docker Desktop must be running.
 *
 * ON THE FRONTEND
 *   Nothing visible. It guards what the New Experiment form, the experiment list filters and the
 *   Rerun button depend on.
 */
package com.mlsystemslab.experiment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.IllegalStateTransitionException;
import com.mlsystemslab.experiment.domain.Workload;
import com.mlsystemslab.experiment.repository.WorkloadRepository;
import com.mlsystemslab.experiment.web.dto.CreateExperimentRequest;
import com.mlsystemslab.experiment.web.dto.CreateExperimentRequest.WorkloadSpec;
import com.mlsystemslab.experiment.web.dto.ExperimentResponse;
import com.mlsystemslab.experiment.web.dto.ExperimentSummaryResponse;
import com.mlsystemslab.shared.web.ConflictException;
import com.mlsystemslab.shared.web.InvalidRequestException;
import com.mlsystemslab.shared.web.PageResponse;
import com.mlsystemslab.shared.web.ResourceNotFoundException;
import com.mlsystemslab.support.PostgresIntegrationTest;

// Full application context + the shared Testcontainers Postgres (same setup as the smoke test).
@SpringBootTest
class ExperimentServiceIntegrationTest extends PostgresIntegrationTest {

    @Autowired
    private ExperimentService experimentService;
    @Autowired
    private PaperRepository paperRepository;
    @Autowired
    private ImplementationRepository implementationRepository;
    @Autowired
    private WorkloadRepository workloadRepository;
    // Raw SQL, used once to retire an implementation (nothing in the app can until the 2b sync).
    @Autowired
    private JdbcTemplate jdbc;

    private Implementation implementation;

    // Every test gets its OWN fresh implementation (random moduleKey). The database is shared by all
    // test classes, so filtering by this id keeps each test's counts exact whatever else ran before.
    // paged-attention is one of the papers seeded by the Flyway migration.
    @BeforeEach
    void createImplementation() {
        Paper paper = paperRepository.findBySlug("paged-attention").orElseThrow();
        implementation = implementationRepository.save(new Implementation(UUID.randomUUID(), paper,
                "test." + UUID.randomUUID(), "0.1.0", "Test module", null, Map.of(), List.of("cpu"),
                Instant.now()));
    }

    // ---------------------------------------------------------------- create / submit / cancel

    // Reloads with get() (a new transaction) so we know it reached Postgres and came back intact:
    // jsonb -> Map, the hash, and the first history row.
    @Test
    void createStoresAQueuedExperimentWithItsSnapshotAndHistory() {
        ExperimentResponse created = experimentService.create(request("Run 1", inline(), null));

        ExperimentResponse loaded = experimentService.get(created.id());
        assertThat(loaded.status()).isEqualTo(ExperimentStatus.QUEUED);
        assertThat(loaded.paper().slug()).isEqualTo("paged-attention");
        assertThat(loaded.implementation().id()).isEqualTo(implementation.getId());
        assertThat(loaded.config()).isEqualTo(Map.of("block_size", 16));
        assertThat(loaded.configSha256()).hasSize(64);
        assertThat(loaded.workload()).isEqualTo(Map.of("generator", "poisson", "params", Map.of("rate", 4)));
        assertThat(loaded.seed()).isEqualTo(42L);
        assertThat(loaded.timestamps().queuedAt()).isNotNull();
        // extracting pulls one field out of every list item, so we compare just the statuses.
        assertThat(loaded.transitions()).extracting(ExperimentResponse.Transition::to)
                .containsExactly(ExperimentStatus.QUEUED);
    }

    // Choosing a saved workload template copies (snapshots) its generator + params into the
    // experiment, so editing the template later can't change past runs.
    @Test
    void createFromATemplateSnapshotsTheTemplate() {
        Workload template = workloadRepository.save(new Workload(UUID.randomUUID(), "tpl-" + UUID.randomUUID(),
                "uniform", Map.of("n", 100), null, Instant.now()));

        ExperimentResponse created = experimentService.create(
                request("From template", new WorkloadSpec(template.getId(), null, null), null));

        assertThat(created.workload()).isEqualTo(Map.of("generator", "uniform", "params", Map.of("n", 100)));
    }

    // submit() never calls save(); reading the 2 history rows back proves dirty checking persisted it.
    // Submitting again is an illegal QUEUED -> QUEUED move (409).
    @Test
    void draftThenSubmitThenSubmitAgain() {
        ExperimentResponse draft = experimentService.create(request("Draft", inline(), true));
        assertThat(draft.status()).isEqualTo(ExperimentStatus.CREATED);

        ExperimentResponse submitted = experimentService.submit(draft.id());
        assertThat(submitted.status()).isEqualTo(ExperimentStatus.QUEUED);
        assertThat(experimentService.get(draft.id()).transitions()).hasSize(2);

        assertThatThrownBy(() -> experimentService.submit(draft.id()))
                .isInstanceOf(IllegalStateTransitionException.class);
    }

    // Cancel twice -> still one CANCELLED row in the persisted history (idempotent, no 409).
    @Test
    void cancelIsIdempotentAndPersisted() {
        ExperimentResponse created = experimentService.create(request("To cancel", inline(), null));

        experimentService.cancel(created.id());
        ExperimentResponse again = experimentService.cancel(created.id());

        assertThat(again.status()).isEqualTo(ExperimentStatus.CANCELLED);
        assertThat(again.cancelRequested()).isTrue();
        assertThat(experimentService.get(created.id()).transitions()).extracting(ExperimentResponse.Transition::to)
                .containsExactly(ExperimentStatus.QUEUED, ExperimentStatus.CANCELLED);
    }

    // ---------------------------------------------------------------- rerun and hashing

    // Every field that determines the result must be copied; if one weren't, "rerun reproduces
    // the result" would quietly stop being true. Also checks the default and custom names.
    @Test
    void rerunCopiesEverythingThatDeterminesTheResult() {
        ExperimentResponse original = experimentService.create(request("Original", inline(), null));

        ExperimentResponse rerun = experimentService.rerun(original.id(), null);

        assertThat(rerun.id()).isNotEqualTo(original.id());
        assertThat(rerun.name()).isEqualTo("Original (rerun)");
        assertThat(rerun.rerunOfId()).isEqualTo(original.id());
        assertThat(rerun.status()).isEqualTo(ExperimentStatus.QUEUED);
        assertThat(rerun.config()).isEqualTo(original.config());
        assertThat(rerun.configSha256()).isEqualTo(original.configSha256());
        assertThat(rerun.workload()).isEqualTo(original.workload());
        assertThat(rerun.seed()).isEqualTo(original.seed());
        assertThat(rerun.device()).isEqualTo(original.device());
        assertThat(experimentService.rerun(original.id(), "Named").name()).isEqualTo("Named");
    }

    // Same config, keys inserted in a different order (nested map too) -> same hash. LinkedHashMap
    // keeps insertion order, so the two maps really do serialize differently without canonicalisation.
    @Test
    void sameConfigInADifferentKeyOrderGetsTheSameHash() {
        Map<String, Object> ab = new LinkedHashMap<>();
        ab.put("a", 1);
        ab.put("b", Map.of("x", 1, "y", 2));
        Map<String, Object> ba = new LinkedHashMap<>();
        ba.put("b", Map.of("y", 2, "x", 1));
        ba.put("a", 1);

        String first = experimentService.create(request("A", inline(), null, ab)).configSha256();
        String second = experimentService.create(request("B", inline(), null, ba)).configSha256();

        assertThat(first).isEqualTo(second);
    }

    // ---------------------------------------------------------------- business rules

    // extracting("field") reads getField(), i.e. WHICH form input the 400 would highlight.
    @Test
    void businessRulesAreEnforced() {
        // Device the implementation doesn't support -> 400 on "device".
        assertThatThrownBy(() -> experimentService.create(request("x", inline(), null, Map.of(), "cuda")))
                .isInstanceOf(InvalidRequestException.class)
                .extracting("field").isEqualTo("device");
        // Both a template id AND an inline generator -> 400 "exactly one".
        assertThatThrownBy(() -> experimentService.create(
                request("x", new WorkloadSpec(UUID.randomUUID(), "poisson", null), null)))
                .isInstanceOf(InvalidRequestException.class)
                .extracting("field").isEqualTo("workload");
        // Neither -> same 400.
        assertThatThrownBy(() -> experimentService.create(request("x", new WorkloadSpec(null, null, null), null)))
                .isInstanceOf(InvalidRequestException.class)
                .extracting("field").isEqualTo("workload");
        // Unknown id -> 404.
        assertThatThrownBy(() -> experimentService.get(UUID.randomUUID()))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // Once the worker no longer ships a module, neither create nor rerun may use it (409):
    // you can't reproduce code that isn't there.
    @Test
    void retiredImplementationsCannotBeUsedOrRerun() {
        ExperimentResponse original = experimentService.create(request("Before retirement", inline(), null));
        jdbc.update("UPDATE implementations SET active = false WHERE id = ?", implementation.getId());

        assertThatThrownBy(() -> experimentService.create(request("After", inline(), null)))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> experimentService.rerun(original.id(), null))
                .isInstanceOf(ConflictException.class);
    }

    // ---------------------------------------------------------------- list

    // 3 experiments, page size 2 -> 2 pages. status=CREATED finds only the draft. paperSlug=zero
    // finds nothing, proving the paper JOIN in the Specification really filters. Every call also
    // filters by this test's implId so other tests' rows never affect the counts.
    @Test
    void listFiltersAndPaginates() {
        experimentService.create(request("One", inline(), null));
        experimentService.create(request("Two", inline(), null));
        ExperimentResponse draft = experimentService.create(request("Three", inline(), true));
        UUID implId = implementation.getId();

        PageResponse<ExperimentSummaryResponse> all = experimentService.list(null, null, implId,
                PageRequest.of(0, 2, Sort.by(Sort.Direction.DESC, "createdAt")));
        assertThat(all.totalItems()).isEqualTo(3);
        assertThat(all.totalPages()).isEqualTo(2);
        assertThat(all.items()).hasSize(2);

        PageResponse<ExperimentSummaryResponse> drafts = experimentService.list(ExperimentStatus.CREATED, null,
                implId, PageRequest.of(0, 20));
        assertThat(drafts.items()).extracting(ExperimentSummaryResponse::id).containsExactly(draft.id());

        assertThat(experimentService.list(null, "paged-attention", implId, PageRequest.of(0, 20)).totalItems())
                .isEqualTo(3);
        assertThat(experimentService.list(null, "zero", implId, PageRequest.of(0, 20)).totalItems())
                .isZero();
    }

    // ---------------------------------------------------------------- helpers

    // A valid inline workload (no template).
    private static WorkloadSpec inline() {
        return new WorkloadSpec(null, "poisson", Map.of("rate", 4));
    }

    // Overloads: each test passes only what matters to it; the rest gets defaults.
    // draft is a Boolean, so null = "not given", exactly like JSON that omits it.
    private CreateExperimentRequest request(String name, WorkloadSpec workload, Boolean draft) {
        return request(name, workload, draft, Map.of("block_size", 16));
    }

    private CreateExperimentRequest request(String name, WorkloadSpec workload, Boolean draft,
            Map<String, Object> config) {
        return new CreateExperimentRequest(name, implementation.getId(), config, workload, 42L, "cpu", draft);
    }

    private CreateExperimentRequest request(String name, WorkloadSpec workload, Boolean draft,
            Map<String, Object> config, String device) {
        return new CreateExperimentRequest(name, implementation.getId(), config, workload, 42L, device, draft);
    }
}

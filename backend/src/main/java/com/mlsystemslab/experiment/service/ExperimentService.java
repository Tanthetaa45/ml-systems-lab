/*
 * WHAT THIS FILE IS FOR
 * The experiment use cases: create, submit, cancel, rerun, get, list. It checks the rules that
 * annotations can't express (module active, device supported, exactly one kind of workload), asks
 * the Experiment entity to change state, and maps entities to response DTOs. Entities never leave
 * this class.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentController -> this service -> Experiment (state machine) + repositories -> Postgres.
 *   Broken rule -> InvalidRequestException / ConflictException / ResourceNotFoundException /
 *   IllegalStateTransitionException -> GlobalExceptionHandler -> 400 / 409 / 404 / 409.
 *   A QUEUED experiment created here is what the scheduler (Milestone 2b) sends to the worker.
 *
 * ON THE FRONTEND
 *   Milestone 4: the New-experiment form ("Run" / "Save draft"), the Submit / Cancel / Rerun buttons,
 *   and the experiments table with its status / paper / module filters. Until then the Experiments
 *   page is a preview.
 */
package com.mlsystemslab.experiment.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.Workload;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.experiment.repository.WorkloadRepository;
import com.mlsystemslab.experiment.web.dto.CreateExperimentRequest;
import com.mlsystemslab.experiment.web.dto.ExperimentResponse;
import com.mlsystemslab.experiment.web.dto.ExperimentSummaryResponse;
import com.mlsystemslab.shared.web.ConflictException;
import com.mlsystemslab.shared.web.InvalidRequestException;
import com.mlsystemslab.shared.web.PageResponse;
import com.mlsystemslab.shared.web.ResourceNotFoundException;

// @Transactional on the class: every public method runs in ONE database transaction (all changes
// saved, or none). It also enables dirty checking: submit()/cancel() only change the entity and
// Hibernate writes the UPDATE (plus the new transition row) at commit, with no save() call.
@Service
@Transactional
public class ExperimentService {

    // Same limit as the experiments.name varchar(200) column.
    private static final int MAX_NAME_LENGTH = 200;

    private final ExperimentRepository experimentRepository;
    private final ImplementationRepository implementationRepository;
    private final WorkloadRepository workloadRepository;
    private final ConfigHasher configHasher;
    private final Clock clock; // the UTC Clock from ClockConfig: use clock.instant(), never Instant.now()

    public ExperimentService(ExperimentRepository experimentRepository,
            ImplementationRepository implementationRepository, WorkloadRepository workloadRepository,
            ConfigHasher configHasher, Clock clock) {
        this.experimentRepository = experimentRepository;
        this.implementationRepository = implementationRepository;
        this.workloadRepository = workloadRepository;
        this.configHasher = configHasher;
        this.clock = clock;
    }

    // POST /api/experiments
    public ExperimentResponse create(CreateExperimentRequest request) {
        // 1. The module version must exist (404) and still be offered by the worker (409).
        Implementation implementation = implementationRepository.findById(request.implementationId())
                .orElseThrow(() -> new ResourceNotFoundException("Implementation", request.implementationId()));
        requireActive(implementation);

        // 2. The device must be one THIS module supports, e.g. ["cpu"] -> "cuda" is a 400 on "device".
        if (!implementation.getSupportedDevices().contains(request.device())) {
            throw new InvalidRequestException("device",
                    "must be one of " + implementation.getSupportedDevices() + " for " + implementation.getModuleKey());
        }

        // 3. Exactly one of workloadId / generator. hasTemplate == hasGenerator is true when BOTH or
        //    NEITHER are given, which are exactly the two wrong cases.
        CreateExperimentRequest.WorkloadSpec spec = request.workload();
        boolean hasTemplate = spec.workloadId() != null;
        boolean hasGenerator = spec.generator() != null && !spec.generator().isBlank();
        if (hasTemplate == hasGenerator) {
            throw new InvalidRequestException("workload", "provide exactly one of workloadId or generator");
        }

        // 4. Snapshot = a frozen copy of what will run. If a template is edited later, this
        //    experiment still records what it actually used.
        Workload template = null;
        Map<String, Object> snapshot = new LinkedHashMap<>();
        if (hasTemplate) {
            template = workloadRepository.findById(spec.workloadId())
                    .orElseThrow(() -> new ResourceNotFoundException("Workload", spec.workloadId()));
            snapshot.put("generator", template.getGeneratorKey());
            snapshot.put("params", template.getParameters());
        } else {
            snapshot.put("generator", spec.generator());
            snapshot.put("params", spec.params() != null ? spec.params() : Map.of());
        }

        // 5. rerunOf = null. Boolean.TRUE.equals(...) turns a missing (null) draft into false safely.
        //    The constructor sets DRAFT or QUEUED and records the first transition.
        Experiment experiment = new Experiment(UUID.randomUUID(), request.name(), implementation, template,
                snapshot, request.config(), configHasher.sha256(request.config()), request.seed(),
                request.device(), null, Boolean.TRUE.equals(request.draft()), clock.instant());
        return toResponse(experimentRepository.save(experiment));
    }

    // POST /api/experiments/{id}/submit: DRAFT -> QUEUED. Anything else -> 409 (rule in the entity).
    public ExperimentResponse submit(UUID id) {
        Experiment experiment = load(id);
        experiment.submit(clock.instant());
        return toResponse(experiment);
    }

    // POST /api/experiments/{id}/cancel: idempotent if already CANCELLED, 409 if COMPLETED/FAILED,
    // immediate if never dispatched; otherwise only REQUESTED (the worker stops it in Milestone 2b).
    public ExperimentResponse cancel(UUID id) {
        Experiment experiment = load(id);
        experiment.requestCancel(clock.instant());
        return toResponse(experiment);
    }

    // POST /api/experiments/{id}/rerun: a new experiment with everything that determines the result
    // copied (snapshot, config, hash, seed, device), linked to the original and queued immediately.
    public ExperimentResponse rerun(UUID id, String newName) {
        Experiment original = load(id);
        requireActive(original.getImplementation()); // can't reproduce code the worker no longer has

        String name = (newName == null || newName.isBlank()) ? original.getName() + " (rerun)" : newName;
        if (name.length() > MAX_NAME_LENGTH) {
            name = name.substring(0, MAX_NAME_LENGTH); // a 200-char name + " (rerun)" would overflow the column
        }

        Experiment copy = new Experiment(UUID.randomUUID(), name, original.getImplementation(),
                original.getWorkload(), original.getWorkloadSnapshot(), original.getConfig(),
                original.getConfigSha256(), original.getSeed(), original.getDeviceRequested(),
                original, false, clock.instant());
        return toResponse(experimentRepository.save(copy));
    }

    // GET /api/experiments/{id}. readOnly: Hibernate skips dirty checking; nothing is written.
    @Transactional(readOnly = true)
    public ExperimentResponse get(UUID id) {
        return toResponse(load(id));
    }

    // GET /api/experiments?status=&paperSlug=&implementationId=&page=&size=&sort=
    // Each Specification is one piece of a WHERE clause; we start with none and .and() only the
    // filters actually given (3 optional filters would otherwise need 8 repository methods).
    // The strings are Java FIELD names; Hibernate adds the JOINs for implementation -> paper.
    @Transactional(readOnly = true)
    public PageResponse<ExperimentSummaryResponse> list(ExperimentStatus status, String paperSlug,
            UUID implementationId, Pageable pageable) {
        Specification<Experiment> spec = Specification.unrestricted();
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (paperSlug != null && !paperSlug.isBlank()) {
            spec = spec.and((root, query, cb) ->
                    cb.equal(root.get("implementation").get("paper").get("slug"), paperSlug));
        }
        if (implementationId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("implementation").get("id"), implementationId));
        }
        Instant now = clock.instant(); // read once: every running row's duration uses the same moment
        return PageResponse.from(experimentRepository.findAll(spec, pageable), e -> toSummary(e, now));
    }

    // findWithDetailsById's @EntityGraph loads experiment + implementation + paper + transitions in
    // ONE query, so toResponse() triggers no extra lazy queries (the "N+1" problem).
    private Experiment load(UUID id) {
        return experimentRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Experiment", id));
    }

    // Shared by create and rerun, so both give the same 409 message.
    private void requireActive(Implementation implementation) {
        if (!implementation.isActive()) {
            throw new ConflictException("Implementation " + implementation.getModuleKey() + " "
                    + implementation.getVersion() + " is no longer offered by the worker");
        }
    }

    // One list row. Duration: null before start, live time so far while running, final once finished.
    private ExperimentSummaryResponse toSummary(Experiment e, Instant now) {
        Implementation impl = e.getImplementation();
        Paper paper = impl.getPaper(); // null for diagnostics modules
        Long durationMs = null;
        if (e.getStartedAt() != null) {
            Instant end = e.getCompletedAt() != null ? e.getCompletedAt() : now;
            durationMs = Duration.between(e.getStartedAt(), end).toMillis();
        }
        return new ExperimentSummaryResponse(e.getId(), e.getName(),
                paper != null ? paper.getSlug() : null, impl.getModuleKey(), impl.getVersion(),
                e.getStatus(), e.getCreatedAt(), e.getStartedAt(), e.getCompletedAt(), durationMs);
    }

    // The full experiment JSON. Arguments must be in the SAME ORDER as ExperimentResponse's fields:
    // Java matches record components by position, not by name.
    private ExperimentResponse toResponse(Experiment e) {
        Implementation impl = e.getImplementation();
        Paper paper = impl.getPaper();
        return new ExperimentResponse(
                e.getId(),
                e.getName(),
                e.getStatus(),
                paper != null ? new ExperimentResponse.PaperRef(paper.getSlug(), paper.getShortName()) : null,
                new ExperimentResponse.ImplementationRef(impl.getId(), impl.getModuleKey(), impl.getVersion()),
                e.getConfig(),
                e.getConfigSha256(),
                e.getWorkloadSnapshot(),
                e.getSeed(),
                e.getDeviceRequested(),
                e.getGitCommit(),
                e.getGitDirty(),
                e.getEnvironment(),
                e.getRerunOf() != null ? e.getRerunOf().getId() : null,
                e.getCancelRequestedAt() != null,                        // timestamp -> true/false
                e.getStatus() == ExperimentStatus.FAILED                  // failure only when FAILED
                        ? new ExperimentResponse.Failure(e.getFailureReason(), e.getFailureMessage())
                        : null,
                new ExperimentResponse.Timestamps(e.getCreatedAt(), e.getQueuedAt(), e.getStartedAt(),
                        e.getCompletedAt()),
                e.getTransitions().stream()                               // the status timeline
                        .map(t -> new ExperimentResponse.Transition(t.getFromStatus(), t.getToStatus(),
                                t.getOccurredAt(), t.getReason()))
                        .toList());
    }
}

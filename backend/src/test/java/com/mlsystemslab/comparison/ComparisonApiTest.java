/*
 * WHAT THIS FILE IS FOR
 * GET /api/experiments/compare against real Postgres: input differences, metric alignment, evidence
 * classes kept apart, the order of the request, and the 400 / 404 cases.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * MockMvc -> ComparisonController -> ComparisonService -> both repositories.
 *
 * ON THE FRONTEND
 * Guards the data for the Compare page.
 */
package com.mlsystemslab.comparison;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.support.PostgresIntegrationTest;
import com.mlsystemslab.telemetry.domain.EvidenceClass;
import com.mlsystemslab.telemetry.domain.ExperimentMetric;
import com.mlsystemslab.telemetry.repository.ExperimentMetricRepository;

@SpringBootTest
class ComparisonApiTest extends PostgresIntegrationTest {

    @Autowired
    private ExperimentRepository experiments;
    @Autowired
    private ExperimentMetricRepository metrics;
    @Autowired
    private PaperRepository papers;
    @Autowired
    private ImplementationRepository implementations;
    @Autowired
    private WebApplicationContext context;

    private MockMvc mvc;
    private Implementation implementation;

    @BeforeEach
    void createImplementation() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        implementation = implementations.save(new Implementation(UUID.randomUUID(),
                papers.findBySlug("paged-attention").orElseThrow(), "test." + UUID.randomUUID(), "0.1.0",
                "Test module", null, Map.of(), List.of("cpu"), Instant.now()));
    }

    @Test
    void inputsAreAlignedAndOnlyRealDifferencesAreFlagged() throws Exception {
        UUID a = experiment("a", Map.of("block_size", 16, "same", true), 4);
        UUID b = experiment("b", Map.of("block_size", 32, "same", true, "extra", "x"), 8);

        compare(b, a).andExpect(status().isOk())
                .andExpect(jsonPath("$.experiments[*].name", contains("b", "a"))) // the order of ?ids=
                .andExpect(jsonPath(input("config.block_size") + ".values[*]", contains(32, 16)))
                .andExpect(jsonPath(input("config.block_size") + ".differs", contains(true)))
                .andExpect(jsonPath(input("config.same") + ".differs", contains(false)))
                .andExpect(jsonPath(input("config.extra") + ".values[*]", contains("x", null)))
                .andExpect(jsonPath(input("config.extra") + ".differs", contains(true)))
                .andExpect(jsonPath(input("workload.params.rate") + ".values[*]", contains(8, 4)))
                .andExpect(jsonPath(input("seed") + ".differs", contains(false)));
    }

    @Test
    void metricsAreAlignedAndEvidenceClassesAreNeverMixed() throws Exception {
        UUID a = experiment("a", Map.of(), 1);
        UUID b = experiment("b", Map.of(), 1);
        metric(a, "latency", 1.5, EvidenceClass.MEASURED_CPU, null);
        metric(b, "latency", 9.0, EvidenceClass.SIMULATED, null);
        metric(a, "waste", 0.1, EvidenceClass.SIMULATED, null);
        metric(b, "waste", 0.3, EvidenceClass.SIMULATED, null);
        metric(a, "waste", 0.7, EvidenceClass.SIMULATED, 0L); // a series point, not a summary

        compare(a, b).andExpect(status().isOk())
                .andExpect(jsonPath("$.metrics[*].name", contains("latency", "latency", "waste")))
                .andExpect(jsonPath("$.metrics[0].values[0]").value(1.5))
                .andExpect(jsonPath("$.metrics[0].values[1]", nullValue()))
                .andExpect(jsonPath("$.metrics[1].values[0]", nullValue()))
                .andExpect(jsonPath("$.metrics[1].values[1]").value(9.0))
                .andExpect(jsonPath("$.metrics[2].values[*]", contains(0.1, 0.3)));
    }

    @Test
    void aBadSelectionIsRejected() throws Exception {
        UUID a = experiment("a", Map.of(), 1);

        compare(a).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("ids"));
        compare(a, a).andExpect(status().isBadRequest());
        compare(Stream.generate(UUID::randomUUID).limit(6).toArray(UUID[]::new)).andExpect(status().isBadRequest());
        compare(a, UUID.randomUUID()).andExpect(status().isNotFound());
        mvc.perform(get("/api/experiments/compare")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/experiments/{id}", a)).andExpect(status().isOk()); // "/{id}" still works
    }

    private ResultActions compare(UUID... ids) throws Exception {
        String joined = Stream.of(ids).map(UUID::toString).collect(Collectors.joining(","));
        return mvc.perform(get("/api/experiments/compare").param("ids", joined));
    }

    private static String input(String key) {
        return "$.inputs[?(@.key == '" + key + "')]";
    }

    private void metric(UUID experiment, String name, double value, EvidenceClass evidence, Long step) {
        metrics.save(new ExperimentMetric(experiment, name, value, "ratio", evidence, step, Map.of(), Instant.now()));
    }

    private UUID experiment(String name, Map<String, Object> config, int rate) {
        return experiments.save(new Experiment(UUID.randomUUID(), name, implementation, null,
                Map.of("generator", "poisson", "params", Map.of("rate", rate)), config, "0".repeat(64), 42L, "cpu",
                null, false, Instant.now())).getId();
    }
}

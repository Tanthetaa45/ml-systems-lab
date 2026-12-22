/*
 * WHAT THIS FILE IS FOR
 * Integration tests for event ingestion against real Postgres: full run to COMPLETED, resent batch skipped,
 * failure reason kept and late events ignored, cancel, and the HTTP contract (204 / 401 / 404 / 409).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Covers M2b Step 4: the receiving end of the worker's EventForwarder.
 *
 * ON THE FRONTEND
 * Guards the data behind the experiment detail page.
 */
package com.mlsystemslab.execution.ingest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.execution.client.WorkerProperties;
import com.mlsystemslab.execution.ingest.dto.RunEvent;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.FailureReason;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.support.PostgresIntegrationTest;
import com.mlsystemslab.telemetry.repository.ExperimentLogRepository;
import com.mlsystemslab.telemetry.repository.ExperimentMetricRepository;

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
class RunEventIngestionServiceTest extends PostgresIntegrationTest {

    @Autowired
    private RunEventIngestionService ingestion;
    @Autowired
    private ExperimentRepository experiments;
    @Autowired
    private ExperimentLogRepository logs;
    @Autowired
    private ExperimentMetricRepository metrics;
    @Autowired
    private PaperRepository papers;
    @Autowired
    private ImplementationRepository implementations;
    @Autowired
    private WorkerProperties workerProperties;
    @Autowired
    private WebApplicationContext context;

    private final JsonMapper json = JsonMapper.builder().build();
    private MockMvc mvc;
    private UUID experimentId;

    @BeforeEach
    void createQueuedExperiment() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        Implementation implementation = implementations.save(new Implementation(UUID.randomUUID(),
                papers.findBySlug("paged-attention").orElseThrow(), "test." + UUID.randomUUID(), "0.1.0",
                "Test module", null, Map.of(), List.of("cpu"), Instant.now()));
        experimentId = experiments.save(new Experiment(UUID.randomUUID(), "ingest", implementation, null,
                Map.of("generator", "none", "params", Map.of()), Map.of(), "0".repeat(64), 1L, "cpu",
                null, false, Instant.now())).getId();
    }

    @Test
    void aFullRunEndsCompletedWithItsLogsMetricsAndProvenance() {
        ingestion.ingest(experimentId, List.of(
                started(1), log(2, "INFO", "hello"), metric(3, 0.5, 1L), event(4, "run.heartbeat",
                        Map.of("progress", 0.5)), event(5, "run.completed", Map.of("exitCode", 0))));

        Experiment done = experiments.findById(experimentId).orElseThrow();
        assertThat(done.getStatus()).isEqualTo(ExperimentStatus.COMPLETED);
        assertThat(done.getLastEventSeq()).isEqualTo(5);
        assertThat(done.getGitCommit()).isEqualTo("abc1234");
        assertThat(done.getLastHeartbeatAt()).isNotNull();
        assertThat(logs.findAll()).filteredOn(l -> l.getExperimentId().equals(experimentId)).hasSize(1);
        assertThat(metrics.findByExperimentIdOrderByNameAscStepAscIdAsc(experimentId)).singleElement()
                .satisfies(m -> assertThat(m.getValue()).isEqualTo(0.5));
    }

    @Test
    void aResentBatchIsSkippedSoNothingIsStoredTwice() {
        List<RunEvent> batch = List.of(started(1), log(2, "INFO", "once"), metric(3, 1.0, 0L));
        ingestion.ingest(experimentId, batch);
        ingestion.ingest(experimentId, batch);
        ingestion.ingest(experimentId, List.of(log(2, "INFO", "once"), log(4, "WARNING", "new")));

        assertThat(experiments.findById(experimentId).orElseThrow().getLastEventSeq()).isEqualTo(4);
        assertThat(logs.findAll()).filteredOn(l -> l.getExperimentId().equals(experimentId)).hasSize(2);
        assertThat(metrics.findByExperimentIdOrderByNameAscStepAscIdAsc(experimentId)).hasSize(1);
    }

    @Test
    void aFailureKeepsTheWorkersReasonAndLateEventsAreIgnored() {
        ingestion.ingest(experimentId, List.of(started(1), event(2, "run.failed",
                Map.of("reason", "CHILD_CRASHED", "message", "exit 3", "exitCode", 3))));
        ingestion.ingest(experimentId, List.of(event(3, "run.completed", Map.of("exitCode", 0))));

        Experiment failed = experiments.findById(experimentId).orElseThrow();
        assertThat(failed.getStatus()).isEqualTo(ExperimentStatus.FAILED);
        assertThat(failed.getFailureReason()).isEqualTo(FailureReason.CHILD_CRASHED);
        assertThat(failed.getFailureMessage()).isEqualTo("exit 3");
        assertThat(failed.getLastEventSeq()).isEqualTo(3);
    }

    @Test
    void cancelledByTheWorkerBecomesCancelled() {
        ingestion.ingest(experimentId, List.of(started(1), event(2, "run.cancelled", Map.of("exitCode", -15))));

        assertThat(experiments.findById(experimentId).orElseThrow().getStatus())
                .isEqualTo(ExperimentStatus.CANCELLED);
    }

    @Test
    void endpointAcceptsABatchWith204() throws Exception {
        send(experimentId, token(), started(1)).andExpect(status().isNoContent());

        assertThat(experiments.findById(experimentId).orElseThrow().getStatus())
                .isEqualTo(ExperimentStatus.RUNNING);
    }

    @Test
    void aGapIsRejectedWith409AndTheSeqTheWorkerMustResendFrom() throws Exception {
        send(experimentId, token(), log(3, "INFO", "too early"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.expectedSeq").value(1));

        assertThat(experiments.findById(experimentId).orElseThrow().getLastEventSeq()).isZero();
    }

    @Test
    void wrongTokenIs401AndUnknownExperimentIs404() throws Exception {
        send(experimentId, "wrong", started(1)).andExpect(status().isUnauthorized());
        send(experimentId, null, started(1)).andExpect(status().isUnauthorized());
        send(UUID.randomUUID(), token(), started(1)).andExpect(status().isNotFound());
    }

    private ResultActions send(UUID id, String token, RunEvent... events) throws Exception {
        var request = post("/internal/v1/runs/{id}/events", id).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("events", List.of(events))));
        if (token != null) {
            request.header("X-Worker-Token", token);
        }
        return mvc.perform(request);
    }

    private String token() {
        return workerProperties.sharedSecret();
    }

    private static RunEvent started(long seq) {
        return event(seq, "run.started", Map.of("pid", 42, "gitCommit", "abc1234", "gitDirty", false));
    }

    private static RunEvent log(long seq, String level, String message) {
        return event(seq, "log", Map.of("level", level, "logger", "test", "message", message,
                "fields", Map.of()));
    }

    private static RunEvent metric(long seq, double value, Long step) {
        Map<String, Object> data = new java.util.HashMap<>(Map.of("name", "loss", "value", value,
                "unit", "ratio", "evidenceClass", "SIMULATED", "tags", Map.of()));
        data.put("step", step);
        return event(seq, "metric", data);
    }

    private static RunEvent event(long seq, String type, Map<String, Object> data) {
        return new RunEvent(seq, type, Instant.now(), new ArrayList<>(List.of(data)).getFirst());
    }
}

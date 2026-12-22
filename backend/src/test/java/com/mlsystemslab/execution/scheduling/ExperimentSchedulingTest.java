/*
 * WHAT THIS FILE IS FOR
 * Integration tests for M2b Step 5 against real Postgres, with the worker replaced by a Mockito mock:
 * dispatch request contents, claim kept / released / failed per worker answer, cancel forwarding,
 * and both watchdog timeouts (driven with an explicit "now" instead of sleeping).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Covers ExperimentScheduler and ExperimentWatchdog, the link between a QUEUED row and the worker.
 *
 * ON THE FRONTEND
 * Guards the status changes the experiment badge shows: Queued -> Running, or a red FAILED reason.
 */
package com.mlsystemslab.execution.scheduling;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.execution.client.DispatchOutcome;
import com.mlsystemslab.execution.client.WorkerClient;
import com.mlsystemslab.execution.client.WorkerUnavailableException;
import com.mlsystemslab.execution.client.dto.RunDispatchRequest;
import com.mlsystemslab.execution.client.dto.RunStatusResponse;
import com.mlsystemslab.execution.ingest.RunEventIngestionService;
import com.mlsystemslab.execution.ingest.dto.RunEvent;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.FailureReason;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.experiment.service.ExperimentService;
import com.mlsystemslab.support.PostgresIntegrationTest;

@SpringBootTest
class ExperimentSchedulingTest extends PostgresIntegrationTest {

    @MockitoBean // replaces the real WorkerClient bean: no HTTP, answers scripted per test
    private WorkerClient worker;
    @Autowired
    private ExperimentScheduler scheduler;
    @Autowired
    private ExperimentWatchdog watchdog;
    @Autowired
    private RunEventIngestionService ingestion;
    @Autowired
    private ExperimentService service;
    @Autowired
    private ExperimentRepository experiments;
    @Autowired
    private PaperRepository papers;
    @Autowired
    private ImplementationRepository implementations;

    private UUID experimentId;

    @BeforeEach
    void createQueuedExperiment() {
        experiments.deleteAll(); // the database is shared by all test classes: only this run may be queued
        Implementation implementation = implementations.save(new Implementation(UUID.randomUUID(),
                papers.findBySlug("paged-attention").orElseThrow(), "test." + UUID.randomUUID(), "0.1.0",
                "Test module", null, Map.of(), List.of("cpu"), Instant.now()));
        experimentId = experiments.save(new Experiment(UUID.randomUUID(), "sched", implementation, null,
                Map.of("generator", "none", "params", Map.of()), Map.of("steps", 3), "0".repeat(64), 7L, "cpu",
                null, false, Instant.now())).getId();
    }

    @Test
    void acceptedDispatchSendsTheFullRequestAndMarksItDispatched() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.ACCEPTED);

        scheduler.tick();

        ArgumentCaptor<RunDispatchRequest> sent = ArgumentCaptor.forClass(RunDispatchRequest.class);
        verify(worker).dispatch(sent.capture());
        assertThat(sent.getValue().experimentId()).isEqualTo(experimentId);
        assertThat(sent.getValue().config()).containsEntry("steps", 3);
        assertThat(sent.getValue().seed()).isEqualTo(7L);
        Experiment e = reload();
        assertThat(e.getStatus()).isEqualTo(ExperimentStatus.QUEUED); // RUNNING only after run.started
        assertThat(e.getDispatchedAt()).isNotNull();
        assertThat(e.getDispatchAttempts()).isEqualTo(1);

        scheduler.tick();
        verify(worker).dispatch(any()); // still exactly one call: never sent twice
    }

    @Test
    void noFreeSlotOrUnreachableWorkerLeavesItQueuedForTheNextTick() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.NO_FREE_SLOT);
        scheduler.tick();
        assertThat(reload().getDispatchedAt()).isNull();

        when(worker.dispatch(any())).thenThrow(new WorkerUnavailableException("POST /v1/runs",
                new RuntimeException("refused")));
        scheduler.tick();
        Experiment e = reload();
        assertThat(e.getStatus()).isEqualTo(ExperimentStatus.QUEUED);
        assertThat(e.getDispatchedAt()).isNull();
        assertThat(e.getDispatchAttempts()).isEqualTo(2);
    }

    @Test
    void rejectedDispatchFailsWithTheMatchingReason() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.INVALID_CONFIG);
        scheduler.tick();
        assertThat(reload().getFailureReason()).isEqualTo(FailureReason.INVALID_CONFIG);
    }

    @Test
    void cancelOfADispatchedRunIsForwardedToTheWorker() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.ACCEPTED);
        when(worker.cancelRun(experimentId)).thenReturn(true);
        scheduler.tick();
        service.cancel(experimentId);

        scheduler.tick();

        verify(worker).cancelRun(experimentId);
        assertThat(reload().getStatus()).isEqualTo(ExperimentStatus.QUEUED); // waits for run.cancelled
    }

    @Test
    void cancelForARunTheWorkerNeverHeardOfCompletesLocally() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.ACCEPTED);
        when(worker.cancelRun(experimentId)).thenReturn(false);
        scheduler.tick();
        service.cancel(experimentId);

        scheduler.tick();

        assertThat(reload().getStatus()).isEqualTo(ExperimentStatus.CANCELLED);
    }

    @Test
    void watchdogFailsASilentRunAndStopsItOnTheWorker() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.ACCEPTED);
        scheduler.tick();
        ingestion.ingest(experimentId, List.of(new RunEvent(1, "run.started", Instant.now(), Map.of())));

        watchdog.sweep(Instant.now().plus(Duration.ofSeconds(5)));
        assertThat(reload().getStatus()).isEqualTo(ExperimentStatus.RUNNING);

        watchdog.sweep(Instant.now().plus(Duration.ofMinutes(5)));
        assertThat(reload().getFailureReason()).isEqualTo(FailureReason.HEARTBEAT_TIMEOUT);
        verify(worker).cancelRun(experimentId);
    }

    @Test
    void watchdogFailsADispatchThatNeverStartedUnlessTheWorkerIsStillRunningIt() {
        when(worker.dispatch(any())).thenReturn(DispatchOutcome.ACCEPTED);
        scheduler.tick();
        Instant later = Instant.now().plus(Duration.ofMinutes(5));

        when(worker.runStatus(experimentId)).thenReturn(Optional.of(
                new RunStatusResponse(experimentId, "RUNNING", 42L, 0, null)));
        watchdog.sweep(later);
        assertThat(reload().getStatus()).isEqualTo(ExperimentStatus.QUEUED);

        when(worker.runStatus(experimentId)).thenReturn(Optional.empty());
        watchdog.sweep(later);
        assertThat(reload().getFailureReason()).isEqualTo(FailureReason.DISPATCH_TIMEOUT);
        verify(worker, never()).cancelRun(experimentId);
    }

    private Experiment reload() {
        return experiments.findById(experimentId).orElseThrow();
    }
}

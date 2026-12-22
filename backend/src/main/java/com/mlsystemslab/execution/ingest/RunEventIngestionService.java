/*
 * WHAT THIS FILE IS FOR
 * Applies a batch of worker events to one experiment, exactly once and in order. Locks the experiment row,
 * skips events it already has (seq <= lastEventSeq), rejects a gap, and turns each event into a log row,
 * a metric row, an artifact row or a lifecycle transition (RUNNING / COMPLETED / FAILED / CANCELLED).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * WorkerEventController -> here -> Experiment state machine + telemetry tables. Late lifecycle events for a
 * run that is already terminal (e.g. completed after a user cancel) are ignored, not errors.
 *
 * ON THE FRONTEND
 * The status badge, the logs tab and the metric charts on the experiment detail page are filled from what this writes.
 */
package com.mlsystemslab.execution.ingest;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.artifact.domain.ArtifactKind;
import com.mlsystemslab.artifact.service.ArtifactService;
import com.mlsystemslab.execution.ingest.dto.RunEvent;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.FailureReason;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.shared.web.ResourceNotFoundException;
import com.mlsystemslab.telemetry.domain.EvidenceClass;
import com.mlsystemslab.telemetry.domain.ExperimentLog;
import com.mlsystemslab.telemetry.domain.ExperimentMetric;
import com.mlsystemslab.telemetry.domain.LogLevel;
import com.mlsystemslab.telemetry.repository.ExperimentLogRepository;
import com.mlsystemslab.telemetry.repository.ExperimentMetricRepository;

@Service
public class RunEventIngestionService {

    private static final Logger log = LoggerFactory.getLogger(RunEventIngestionService.class);

    private final ExperimentRepository experiments;
    private final ExperimentLogRepository logs;
    private final ExperimentMetricRepository metrics;
    private final ArtifactService artifacts;
    private final Clock clock;

    public RunEventIngestionService(ExperimentRepository experiments, ExperimentLogRepository logs,
            ExperimentMetricRepository metrics, ArtifactService artifacts, Clock clock) {
        this.experiments = experiments;
        this.logs = logs;
        this.metrics = metrics;
        this.artifacts = artifacts;
        this.clock = clock;
    }

    @Transactional
    public void ingest(UUID experimentId, List<RunEvent> events) {
        // Row lock: a retried batch and a new batch for the same run apply one after another.
        Experiment experiment = experiments.findForUpdate(experimentId)
                .orElseThrow(() -> new ResourceNotFoundException("Experiment", experimentId));
        Instant now = clock.instant();
        for (RunEvent event : events) {
            long expected = experiment.getLastEventSeq() + 1;
            if (event.seq() < expected) { // already applied (a resend): skip, this is what makes delivery idempotent
                continue;
            }
            if (event.seq() > expected) { // events missing in between: roll back, worker resends from expected
                throw new EventSequenceGapException(expected, event.seq());
            }
            apply(experiment, event, now);
            experiment.recordEvent(event.seq(), now);
        }
    }

    private void apply(Experiment experiment, RunEvent event, Instant now) {
        switch (event.type()) {
            case "log" -> logs.save(toLog(experiment.getId(), event));
            case "metric" -> metrics.save(toMetric(experiment.getId(), event));
            case "artifact" -> recordArtifact(experiment.getId(), event);
            case "run.heartbeat" -> { }
            case "run.started" -> {
                experiment.recordRunEnvironment(event.text("gitCommit"),
                        (Boolean) event.data().get("gitDirty"), event.map("environment"));
                whenActive(experiment, event, () -> experiment.markStarted(now));
            }
            case "run.completed" -> whenActive(experiment, event, () -> experiment.markCompleted(now));
            case "run.cancelled" -> whenActive(experiment, event, () -> experiment.markCancelled(now));
            case "run.failed" -> whenActive(experiment, event,
                    () -> experiment.fail(failureReason(event), event.text("message"), now));
            default -> log.debug("Ignoring event type {} for {}", event.type(), experiment.getId());
        }
    }

    // Lifecycle events after a terminal state (user cancelled, then the worker reports completed) are dropped.
    private void whenActive(Experiment experiment, RunEvent event, Runnable transition) {
        if (experiment.getStatus().isTerminal()) {
            log.warn("Ignoring {} for {}: already {}", event.type(), experiment.getId(),
                    experiment.getStatus());
            return;
        }
        transition.run();
    }

    // Unknown or missing reason from the worker -> INTERNAL_ERROR rather than rejecting the whole batch.
    private static FailureReason failureReason(RunEvent event) {
        try {
            return FailureReason.valueOf(event.text("reason"));
        } catch (IllegalArgumentException | NullPointerException e) {
            return FailureReason.INTERNAL_ERROR;
        }
    }

    // Metadata only: the worker already wrote the file into the shared artifacts folder.
    private void recordArtifact(UUID experimentId, RunEvent event) {
        artifacts.record(experimentId, ArtifactKind.valueOf(event.text("kind")), event.text("relativePath"),
                event.text("contentType"), event.number("sizeBytes").longValue(), event.text("sha256"),
                event.ts());
    }

    private static ExperimentLog toLog(UUID experimentId, RunEvent event) {
        return new ExperimentLog(experimentId, event.seq(), event.ts(),
                LogLevel.valueOf(event.text("level")), event.text("logger"), event.text("message"),
                event.map("fields"));
    }

    private static ExperimentMetric toMetric(UUID experimentId, RunEvent event) {
        Number step = event.number("step");
        return new ExperimentMetric(experimentId, event.text("name"),
                event.number("value").doubleValue(), event.text("unit"),
                EvidenceClass.valueOf(event.text("evidenceClass")),
                step == null ? null : step.longValue(), event.map("tags"), event.ts());
    }
}

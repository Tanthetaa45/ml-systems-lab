/*
 * WHAT THIS FILE IS FOR
 * Finds runs that went wrong without anyone noticing:
 *   RUNNING with no event for heartbeat-timeout  -> FAILED / HEARTBEAT_TIMEOUT (and stop the child)
 *   dispatched but not started for dispatch-timeout -> FAILED / DISPATCH_TIMEOUT, unless the worker
 *   says it is still running it (reconciliation: ask before acting).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Timer -> sweep(now) -> ExperimentRepository finders -> re-check under the row lock -> Experiment.fail.
 * Every applied worker event refreshes last_heartbeat_at (RunEventIngestionService).
 *
 * ON THE FRONTEND
 * A crashed or hung worker no longer leaves a run "Running" forever: it turns red with a clear reason.
 */
package com.mlsystemslab.execution.scheduling;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.mlsystemslab.execution.client.WorkerClient;
import com.mlsystemslab.execution.client.WorkerUnavailableException;
import com.mlsystemslab.execution.client.dto.RunStatusResponse;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.FailureReason;
import com.mlsystemslab.experiment.repository.ExperimentRepository;

@Service
public class ExperimentWatchdog {

    private static final Logger log = LoggerFactory.getLogger(ExperimentWatchdog.class);

    private final ExperimentRepository experiments;
    private final WorkerClient worker;
    private final TransactionTemplate transaction;
    private final Clock clock;
    private final SchedulingProperties properties;

    public ExperimentWatchdog(ExperimentRepository experiments, WorkerClient worker,
            TransactionTemplate transaction, Clock clock, SchedulingProperties properties) {
        this.experiments = experiments;
        this.worker = worker;
        this.transaction = transaction;
        this.clock = clock;
        this.properties = properties;
    }

    @Scheduled(fixedDelayString = "${mlsl.execution.poll-interval}")
    void scheduledSweep() {
        if (properties.enabled()) {
            sweep(clock.instant());
        }
    }

    // "now" is a parameter: the timer passes the clock, tests pass "five minutes later" (no sleeping).
    public void sweep(Instant now) {
        failSilentRuns(now);
        failStuckDispatches(now);
    }

    private void failSilentRuns(Instant now) {
        Instant cutoff = now.minus(properties.heartbeatTimeout());
        for (UUID id : ids(experiments.findByStatusAndLastHeartbeatAtBefore(ExperimentStatus.RUNNING, cutoff))) {
            boolean failed = failIf(id, ExperimentStatus.RUNNING, cutoff, FailureReason.HEARTBEAT_TIMEOUT,
                    "No event from the worker for " + properties.heartbeatTimeout().toSeconds() + " s", now);
            if (failed) {
                stopOnWorker(id); // the child may still be alive but stuck
            }
        }
    }

    private void failStuckDispatches(Instant now) {
        Instant cutoff = now.minus(properties.dispatchTimeout());
        for (UUID id : ids(experiments.findByStatusAndDispatchedAtBefore(ExperimentStatus.QUEUED, cutoff))) {
            if (workerStillRunning(id)) {
                continue; // slow to report, not lost: its events are on the way
            }
            failIf(id, ExperimentStatus.QUEUED, cutoff, FailureReason.DISPATCH_TIMEOUT,
                    "Dispatched but never started within " + properties.dispatchTimeout().toSeconds() + " s", now);
        }
    }

    // Re-read under the row lock and check again: an event that arrived a moment ago wins.
    private boolean failIf(UUID id, ExperimentStatus expected, Instant cutoff, FailureReason reason,
            String message, Instant now) {
        Boolean failed = transaction.execute(status -> experiments.findForUpdate(id)
                .filter(e -> e.getStatus() == expected && stale(e, cutoff))
                .map(e -> {
                    e.fail(reason, message, now);
                    log.warn("Experiment {} failed: {}", id, reason);
                    return true;
                })
                .orElse(false));
        return Boolean.TRUE.equals(failed);
    }

    private static boolean stale(Experiment e, Instant cutoff) {
        Instant last = e.getStatus() == ExperimentStatus.RUNNING ? e.getLastHeartbeatAt() : e.getDispatchedAt();
        return last != null && last.isBefore(cutoff);
    }

    private boolean workerStillRunning(UUID id) {
        try {
            return worker.runStatus(id).map(RunStatusResponse::isActive).orElse(false);
        } catch (WorkerUnavailableException e) {
            return false; // worker gone: nothing will start this run
        }
    }

    // Best effort: the run is already FAILED either way.
    private void stopOnWorker(UUID id) {
        try {
            worker.cancelRun(id);
        } catch (WorkerUnavailableException e) {
            log.debug("Could not stop {} on the worker: {}", id, e.getMessage());
        }
    }

    private static List<UUID> ids(List<Experiment> list) {
        return list.stream().map(Experiment::getId).toList();
    }
}

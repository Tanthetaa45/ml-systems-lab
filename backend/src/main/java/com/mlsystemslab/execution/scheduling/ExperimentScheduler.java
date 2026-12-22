/*
 * WHAT THIS FILE IS FOR
 * Sends queued experiments to the worker and passes user cancels on to it. Every poll interval:
 * claim a QUEUED row (short transaction), call POST /v1/runs (no transaction open), then record the
 * outcome (second short transaction): keep the claim, release it, or fail the experiment.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * "Run" button -> ExperimentService saves a QUEUED row -> here -> WorkerClient.dispatch -> worker
 * starts the child -> run.started event -> RunEventIngestionService moves it to RUNNING.
 *
 * ON THE FRONTEND
 * The "Run" button now actually starts something; the badge goes Queued -> Running when the worker
 * reports run.started, or straight to FAILED if the worker rejects the config or module.
 */
package com.mlsystemslab.execution.scheduling;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.mlsystemslab.execution.client.DispatchOutcome;
import com.mlsystemslab.execution.client.WorkerClient;
import com.mlsystemslab.execution.client.WorkerUnavailableException;
import com.mlsystemslab.execution.client.dto.RunDispatchRequest;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.domain.FailureReason;
import com.mlsystemslab.experiment.repository.ExperimentRepository;

@Service
public class ExperimentScheduler {

    private static final Logger log = LoggerFactory.getLogger(ExperimentScheduler.class);
    private static final List<ExperimentStatus> ACTIVE = List.of(ExperimentStatus.QUEUED, ExperimentStatus.RUNNING);

    private final ExperimentRepository experiments;
    private final WorkerClient worker;
    private final TransactionTemplate transaction; // several short transactions per tick, HTTP in between
    private final Clock clock;
    private final SchedulingProperties properties;

    public ExperimentScheduler(ExperimentRepository experiments, WorkerClient worker,
            TransactionTemplate transaction, Clock clock, SchedulingProperties properties) {
        this.experiments = experiments;
        this.worker = worker;
        this.transaction = transaction;
        this.clock = clock;
        this.properties = properties;
    }

    // fixedDelay: the next tick starts poll-interval AFTER this one ends, so ticks never overlap.
    @Scheduled(fixedDelayString = "${mlsl.execution.poll-interval}")
    void scheduledTick() {
        if (properties.enabled()) {
            tick();
        }
    }

    // Public so tests can drive one tick at a time. A down worker just ends this tick early.
    public void tick() {
        try {
            dispatchQueued();
            forwardCancels();
        } catch (WorkerUnavailableException e) {
            log.warn("Worker unavailable, retrying next tick: {}", e.getMessage());
        }
    }

    private void dispatchQueued() {
        // Only ids leave the transaction; each run is re-read under a lock when claimed.
        List<UUID> candidates = transaction.execute(status -> experiments
                .findTop10ByStatusAndDispatchedAtIsNullOrderByQueuedAtAsc(ExperimentStatus.QUEUED)
                .stream().map(Experiment::getId).toList());
        for (UUID id : candidates) {
            Optional<RunDispatchRequest> request = claim(id);
            if (request.isEmpty()) {
                continue; // cancelled or claimed by someone else in the meantime
            }
            DispatchOutcome outcome;
            try {
                outcome = worker.dispatch(request.get());
            } catch (WorkerUnavailableException e) {
                release(id); // back in the queue; if the worker did accept, the resend gets 409
                throw e;
            }
            apply(id, outcome);
            if (outcome == DispatchOutcome.NO_FREE_SLOT) {
                return; // worker is full: the other candidates would get 503 too
            }
        }
    }

    // Transaction 1: lock the row, check it still waits, mark it dispatched, build the request.
    private Optional<RunDispatchRequest> claim(UUID id) {
        return transaction.execute(status -> experiments.findForUpdate(id)
                .filter(e -> e.getStatus() == ExperimentStatus.QUEUED && !e.isDispatched())
                .map(e -> {
                    e.markDispatched(clock.instant());
                    return RunDispatchRequest.from(e); // built inside the tx: lazy relations are loadable
                }));
    }

    private void release(UUID id) {
        transaction.executeWithoutResult(status -> experiments.findForUpdate(id)
                .filter(e -> e.getStatus() == ExperimentStatus.QUEUED)
                .ifPresent(Experiment::releaseDispatch));
    }

    // Transaction 2: what the worker's answer means for the experiment (protocol section 1).
    private void apply(UUID id, DispatchOutcome outcome) {
        switch (outcome) {
            case ACCEPTED -> log.info("Dispatched experiment {}", id);
            case NO_FREE_SLOT -> release(id);
            case INVALID_CONFIG -> failIfQueued(id, FailureReason.INVALID_CONFIG, "Worker rejected the config");
            case UNKNOWN_MODULE -> failIfQueued(id, FailureReason.DISPATCH_REJECTED,
                    "Worker does not know this module version");
        }
    }

    private void failIfQueued(UUID id, FailureReason reason, String message) {
        transaction.executeWithoutResult(status -> experiments.findForUpdate(id)
                .filter(e -> e.getStatus() == ExperimentStatus.QUEUED)
                .ifPresent(e -> e.fail(reason, message, clock.instant())));
    }

    // A cancel on a dispatched run only sets cancel_requested_at; the worker must stop the child and
    // confirm with run.cancelled. If the worker never heard of the run (404), cancel it here.
    private void forwardCancels() {
        List<UUID> pending = transaction.execute(status -> experiments
                .findByCancelRequestedAtIsNotNullAndDispatchedAtIsNotNullAndStatusIn(ACTIVE)
                .stream().map(Experiment::getId).toList());
        for (UUID id : pending) {
            if (!worker.cancelRun(id)) {
                transaction.executeWithoutResult(status -> experiments.findForUpdate(id)
                        .filter(e -> !e.getStatus().isTerminal())
                        .ifPresent(e -> e.markCancelled(clock.instant())));
            }
        }
    }
}

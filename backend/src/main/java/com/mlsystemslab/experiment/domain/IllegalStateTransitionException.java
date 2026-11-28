/*
 * WHAT THIS FILE IS FOR
 * The error thrown when code tries a status change the state machine forbids, e.g. cancelling a
 * COMPLETED experiment or submitting one that is already QUEUED.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   POST /api/experiments/{id}/cancel -> ExperimentService -> Experiment.requestCancel(now)
 *   -> ExperimentStatus says "COMPLETED cannot go to CANCELLED" -> throw this
 *   -> GlobalExceptionHandler.handleIllegalStateTransition -> HTTP 409 Conflict, Problem Details body
 *      {"title":"Illegal state transition","detail":"Experiment ... cannot go from COMPLETED to CANCELLED",
 *       "from":"COMPLETED","to":"CANCELLED", ...}
 *
 * ON THE FRONTEND (Milestone 4)
 *   A toast/alert such as "Can't cancel: experiment already COMPLETED", built from from/to.
 */
package com.mlsystemslab.experiment.domain;
import java.util.UUID;

/** Thrown when code tries a status change the state machine forbids. Mapped to HTTP 409. */
// RuntimeException = "unchecked": methods that may throw it don't need a "throws" clause.
public class IllegalStateTransitionException extends RuntimeException{

    // Kept as typed data (not only inside the message) so the error handler can put them in the
    // JSON response and tests can assert on them. "final" = set once in the constructor.
    private final UUID experimentId;
    private final ExperimentStatus from;
    private final ExperimentStatus to;

    public IllegalStateTransitionException(UUID experimentId, ExperimentStatus from, ExperimentStatus to){
        // super(...) must come first: it gives RuntimeException its human-readable message
        // (what getMessage() returns and what appears in logs), e.g.
        // "Experiment 0f8c... cannot go from RUNNING to QUEUED". Each %s is replaced in order.
        super("Experiment %s cannot go from %s to %s".formatted(experimentId,from, to));
        this.experimentId=experimentId;
        this.from=from;
        this.to=to;
    }

    // Read-only getters; no setters, because an exception describes something that already happened.
    public UUID getExperimentId() {
        return experimentId;
    }
    public ExperimentStatus getFrom() {
        return from;
    }
    public ExperimentStatus getTo() {
        return to;
    }

}

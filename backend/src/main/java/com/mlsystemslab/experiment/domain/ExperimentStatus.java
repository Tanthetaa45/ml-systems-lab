/*
 * WHAT THIS FILE IS FOR
 * The 6 states an experiment can be in, and the RULES for which state may follow which.
 * This is the single source of truth for the state machine in
 * docs/architecture/experiment-lifecycle.md:
 *
 *     CREATED --submit--> QUEUED --worker started--> RUNNING --finished--> COMPLETED
 *        |                  |  \                        |  \
 *        +--cancel--+       |   +--dispatch failed--+   |   +--error / no heartbeat--> FAILED
 *                   v       v                       v   v
 *                CANCELLED  CANCELLED             FAILED CANCELLED
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Experiment.transitionTo(target) asks status.canTransitionTo(target) before changing anything.
 *   If the answer is no -> IllegalStateTransitionException -> GlobalExceptionHandler -> HTTP 409.
 *   The names are stored as text in experiments.status; they must match the CHECK list in V1.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The coloured status badge (grey CREATED, blue QUEUED, amber RUNNING, green COMPLETED,
 *   red FAILED, slate CANCELLED), the status filter on the experiments list, and which buttons
 *   are shown (Submit only for CREATED; Cancel hidden once isTerminal() is true).
 */
package com.mlsystemslab.experiment.domain;
import java.util.EnumSet;
import java.util.Set;

/** The 6 experiment states. Transition rules: docs/architecture/experiment-lifecycle.md §1. */
public enum ExperimentStatus {
    // The only 6 instances that can ever exist. Saved as their names ('QUEUED', ...) in the database.
    CREATED, QUEUED, RUNNING, COMPLETED, FAILED, CANCELLED;

    /** True for final states: nothing can happen to the experiment afterwards (reruns create a new one). */
    public boolean isTerminal() {
        return this == COMPLETED || this == FAILED || this == CANCELLED;
    }

    /**
     * The states this one may move to. A switch EXPRESSION with no "default": Java forces every
     * constant to be handled, so adding a 7th state will not compile until this table is updated.
     */
    public Set<ExperimentStatus> allowedTargets(){
        return switch (this){
            case CREATED -> EnumSet.of(QUEUED,CANCELLED);           // draft: submit or cancel
            case QUEUED -> EnumSet.of(RUNNING,CANCELLED,FAILED);    // waiting: start, cancel, or fail to dispatch
            case RUNNING -> EnumSet.of(COMPLETED,FAILED,CANCELLED); // running: finish, fail, or be cancelled
            case COMPLETED, FAILED, CANCELLED -> EnumSet.noneOf(ExperimentStatus.class); // terminal: nowhere
        };
    }

    /** The one question the rest of the app asks: "may I move from here to target?" */
    public boolean canTransitionTo(ExperimentStatus target){
        return allowedTargets().contains(target);
    }
}

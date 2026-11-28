/*
 * It maps experiment_status_transitions, the audit trail. Every time an
 * experiment's status changes, one row is saved: from, to, when, and why.
 */
/*
 * WHAT THIS FILE IS FOR
 * One row of the experiment's HISTORY. Rows are only ever inserted, never updated or deleted
 * (except together with their experiment, via ON DELETE CASCADE).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Experiment.enter(...) creates one of these on EVERY status change (including creation:
 *   null -> QUEUED) and adds it to Experiment.transitions. Because that list has
 *   cascade = PERSIST, saving the experiment saves the new rows too, in the same transaction.
 *   The constructor is package-private, so no service can write a fake history row.
 *   Read back via Experiment.getTransitions() (detail page) or ExperimentStatusTransitionRepository.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The vertical timeline on the experiment detail page:
 *     ● QUEUED   10:15:30  submitted
 *     ● RUNNING  10:15:32  worker started run
 *     ● FAILED   10:16:05  MODULE_ERROR
 *   API shape: "transitions": [{"from": null, "to": "QUEUED", "at": "...", "reason": "submitted"}]
 */
package com.mlsystemslab.experiment.domain;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * One audit row per status change
 * (table experiment_status_transitions). Created only by Experiment.
 */
@Entity
@Table(name = "experiment_status_transitions")
public class ExperimentStatusTransition {

    // bigint identity column: Postgres assigns 1, 2, 3, ... on INSERT.
    // IDENTITY = "insert first, then read back the id Postgres chose".
    // Long (object), not long: it is null until the row is saved.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Many transitions belong to one experiment. This field OWNS the foreign key column
    // (experiment_id); Experiment.transitions is the mirror side (mappedBy = "experiment").
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "experiment_id", nullable = false)
    private Experiment experiment;

    // EnumType.STRING stores the NAME ('QUEUED'), never the position (ORDINAL), so reordering the
    // enum can't corrupt data. Nullable: the very first transition comes from "nothing".
    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 16)
    private ExperimentStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 16)
    private ExperimentStatus toStatus;

    // Why it changed: "submitted", "worker started run", "MODULE_ERROR", ...
    private String reason;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    // For Hibernate only.
    protected ExperimentStatusTransition() {
        // for JPA
    }

    // No access modifier = package-private: only classes in experiment.domain (i.e. Experiment)
    // can create a transition, so history is always written together with the status change.
    ExperimentStatusTransition(Experiment experiment, ExperimentStatus fromStatus,
            ExperimentStatus toStatus, String reason, Instant occurredAt) {
        this.experiment = experiment;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.reason = reason;
        this.occurredAt = occurredAt;
    }

    // ------------------------------------------------------------------ getters (read-only)
    // No getExperiment(): whoever reads a transition already got it from the experiment.

    public Long getId() {
        return id;
    }

    public ExperimentStatus getFromStatus() {
        return fromStatus;
    }

    public ExperimentStatus getToStatus() {
        return toStatus;
    }

    public String getReason() {
        return reason;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }
}

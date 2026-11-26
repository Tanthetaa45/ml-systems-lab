/*
 * It maps experiment_status_transitions, the audit trail. Every time an
 * experiment's status changes, one row is saved: from, to, when, and why.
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

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "experiment_id", nullable = false)
    private Experiment experiment;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 16)
    private ExperimentStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 16)
    private ExperimentStatus toStatus;

    private String reason;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected ExperimentStatusTransition() {
        // for JPA
    }

    ExperimentStatusTransition(Experiment experiment, ExperimentStatus fromStatus,
            ExperimentStatus toStatus, String reason, Instant occurredAt) {
        this.experiment = experiment;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.reason = reason;
        this.occurredAt = occurredAt;
    }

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

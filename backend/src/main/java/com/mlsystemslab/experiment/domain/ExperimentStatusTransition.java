/*
 * It maps experiment_status_transitions, the audit trail. Every time an
 * experiment's status changes, one row is saved: from, to, when, and why.
 */
package com.mlsystemslab.experiment.domain;


import java.time.*;
import jakarta.persistence.*;
import com.mlsystemslab.experiment.domain.Experiment;

/** One audit row per status change 
 * (table experiment_status_transitions). Created only by Experiment. */
@Entity
@Table(name = "experiment_status_transitions")
public class ExperimentStatusTransition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "experiment_id", nullable = false)
    private Experiment experiment;
}
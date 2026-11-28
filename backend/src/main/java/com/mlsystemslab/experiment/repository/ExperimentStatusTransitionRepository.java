/* Transitions are saved automatically through Experiment (cascade), so this repository only reads.
On the frontend: the status timeline on the experiment detail page. */
/*
 * WHAT THIS FILE IS FOR
 * Reads one experiment's status history directly from experiment_status_transitions.
 * It never writes: new rows are saved through Experiment.transitions (cascade = PERSIST).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Mainly tests: "did cancelling record exactly one QUEUED -> CANCELLED row?"
 *   (The detail page reads history via Experiment.getTransitions(), loaded by the entity graph.)
 *   The query uses the (experiment_id, occurred_at) index from V1.
 *
 * ON THE FRONTEND (Milestone 4)
 *   Same data as the status timeline on the experiment detail page.
 */
package com.mlsystemslab.experiment.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.experiment.domain.ExperimentStatusTransition;

// Id type is Long: the transition's id is a bigint identity column.
public interface ExperimentStatusTransitionRepository extends JpaRepository<ExperimentStatusTransition, Long> {

    // "ExperimentId" walks a property path: field `experiment` -> its `id`.
    // SQL: SELECT ... WHERE experiment_id = ? ORDER BY occurred_at ASC, id ASC
    // (same order as @OrderBy on Experiment.transitions; id breaks timestamp ties)
    List<ExperimentStatusTransition> findByExperimentIdOrderByOccurredAtAscIdAsc(UUID experimentId);
}

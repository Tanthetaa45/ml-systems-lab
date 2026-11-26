/* Transitions are saved automatically through Experiment (cascade), so this repository only reads.
On the frontend: the status timeline on the experiment detail page. */
package com.mlsystemslab.experiment.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.experiment.domain.ExperimentStatusTransition;

public interface ExperimentStatusTransitionRepository extends JpaRepository<ExperimentStatusTransition, Long> {

    List<ExperimentStatusTransition> findByExperimentIdOrderByOccurredAtAscIdAsc(UUID experimentId);
}

/* The busiest repository: the experiments list (filtered + paged) and the detail page. */
package com.mlsystemslab.experiment.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import com.mlsystemslab.experiment.domain.Experiment;

public interface ExperimentRepository
        extends JpaRepository<Experiment, UUID>, JpaSpecificationExecutor<Experiment> {

    /** Detail page: experiment + implementation + paper + transitions in one query. */
    @EntityGraph(attributePaths = {"implementation", "implementation.paper", "transitions"})
    Optional<Experiment> findWithDetailsById(UUID id);

    /** List page: one page of experiments with their implementation and paper (no N+1). */
    @Override
    @EntityGraph(attributePaths = {"implementation", "implementation.paper"})
    Page<Experiment> findAll(Specification<Experiment> spec, Pageable pageable);
}

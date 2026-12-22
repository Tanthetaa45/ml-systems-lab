/* The busiest repository: the experiments list (filtered + paged) and the detail page. */
/*
 * WHAT THIS FILE IS FOR
 * Database access for experiments, tuned so each page costs as few SQL queries as possible.
 * Interface only; Spring Data generates the implementation.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/experiments?status=RUNNING&paperSlug=zero&page=0&size=20
 *     -> ExperimentService builds a Specification (one condition per filter that is present)
 *     -> findAll(spec, pageable) below -> one page of rows + a total count
 *     -> service maps them to {items, page, size, totalItems, totalPages}
 *   GET /api/experiments/{id}
 *     -> findWithDetailsById -> experiment + implementation + paper + transitions in ONE query
 *   Also inherited: save (create), findById (submit/cancel/rerun).
 *
 * ON THE FRONTEND (Milestone 4)
 *   The Experiments table with status/paper filter dropdowns and "Page 1 of 7" controls,
 *   and the experiment detail page (loaded in a single request).
 */
package com.mlsystemslab.experiment.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.domain.ExperimentStatus;

import jakarta.persistence.LockModeType;

// JpaSpecificationExecutor adds findAll(Specification, Pageable): needed because the list filters
// are OPTIONAL (status / paper / module may each be present or not = 8 combinations), which method
// names cannot express. The service combines only the conditions that were actually given.
public interface ExperimentRepository
        extends JpaRepository<Experiment, UUID>, JpaSpecificationExecutor<Experiment> {

    /** Detail page: experiment + implementation + paper + transitions in one query. */
    // Spring ignores "WithDetails" in the name (it only documents intent): this is findById.
    // @EntityGraph = JOIN and load these LAZY relations now, instead of one extra query each later.
    @EntityGraph(attributePaths = {"implementation", "implementation.paper", "transitions"})
    Optional<Experiment> findWithDetailsById(UUID id);

    /** List page: one page of experiments with their implementation and paper (no N+1). */
    // Re-declares the inherited method only to attach an entity graph. Without it, 20 rows would
    // cost 1 + 20 + 20 queries (the "N+1 problem"); with it: 1 query for the page + 1 for the count.
    // Transitions are NOT loaded here: the list doesn't show them.
    @Override
    @EntityGraph(attributePaths = {"implementation", "implementation.paper"})
    Page<Experiment> findAll(Specification<Experiment> spec, Pageable pageable);

    /** Comparison: several runs with their implementation, in one query. Order is not guaranteed. */
    @EntityGraph(attributePaths = {"implementation"})
    List<Experiment> findByIdIn(Collection<UUID> ids);

    /** Event ingestion: SELECT ... FOR UPDATE, so two batches for one run apply one after another. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Experiment e where e.id = :id")
    Optional<Experiment> findForUpdate(UUID id);

    // --- Step 5 queries, derived from the method names by Spring Data (no SQL written) ---

    // Scheduler: the 10 oldest runs waiting to be sent to the worker (first in, first out).
    List<Experiment> findTop10ByStatusAndDispatchedAtIsNullOrderByQueuedAtAsc(ExperimentStatus status);

    // Watchdog: sent before the cutoff but never started -> DISPATCH_TIMEOUT candidates.
    List<Experiment> findByStatusAndDispatchedAtBefore(ExperimentStatus status, Instant cutoff);

    // Watchdog: running but silent since before the cutoff -> HEARTBEAT_TIMEOUT candidates.
    List<Experiment> findByStatusAndLastHeartbeatAtBefore(ExperimentStatus status, Instant cutoff);

    // Scheduler: cancels the user asked for that still have to reach the worker.
    List<Experiment> findByCancelRequestedAtIsNotNullAndDispatchedAtIsNotNullAndStatusIn(
            Collection<ExperimentStatus> statuses);
}

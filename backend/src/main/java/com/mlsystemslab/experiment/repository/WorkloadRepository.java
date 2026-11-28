/* Loading a workload template by id when an experiment is created from one. */
/*
 * WHAT THIS FILE IS FOR
 * Database access for workload templates (`workloads` table). The body is intentionally empty:
 * the inherited findById / findAll / save are all that is needed.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   POST /api/experiments with "workload": {"workloadId": "..."}
 *   -> ExperimentService -> findById(workloadId) -> 404 if missing,
 *      otherwise its generator + parameters are copied into the experiment's workload_snapshot.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The "Workload template" dropdown in the New experiment form.
 */
package com.mlsystemslab.experiment.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.experiment.domain.Workload;

public interface WorkloadRepository extends JpaRepository<Workload, UUID> {
}

/* Loading a workload template by id when an experiment is created from one. */
package com.mlsystemslab.experiment.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.experiment.domain.Workload;

public interface WorkloadRepository extends JpaRepository<Workload, UUID> {
}

/*
 * WHAT THIS FILE IS FOR
 * Database access for experiment_logs, built for TAILING: "give me the next N lines after line X".
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LogService.tail() -> the finder below -> one batch of lines in seq order.
 *   Also inherited: save / saveAll (used by the 2b ingestion service).
 *
 * ON THE FRONTEND
 *   Nothing directly; it feeds GET /api/experiments/{id}/logs (the live log panel).
 */
package com.mlsystemslab.telemetry.repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.telemetry.domain.ExperimentLog;
import com.mlsystemslab.telemetry.domain.LogLevel;

public interface ExperimentLogRepository extends JpaRepository<ExperimentLog, Long> {

    // WHERE experiment_id = ? AND seq > ? AND level IN (...) ORDER BY seq LIMIT ?
    // Cursor pagination: page numbers would shift as new lines keep arriving; "after seq X" never does.
    // Limit = Spring Data's row cap without a full Pageable. The UNIQUE (experiment_id, seq) index
    // makes this fast.
    List<ExperimentLog> findByExperimentIdAndSeqGreaterThanAndLevelInOrderBySeqAsc(UUID experimentId,
            long afterSeq, Collection<LogLevel> levels, Limit limit);
}

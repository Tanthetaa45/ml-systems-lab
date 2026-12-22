/*
 * WHAT THIS FILE IS FOR
 * Database access for experiment_metrics. Spring Data writes the SQL from the method names.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   MetricService.getMetrics() -> one of the two finders below -> rows already ordered by
 *   name, then step -> grouped into summary values and chart series.
 *   Also inherited: save / saveAll (used by the 2b ingestion service).
 *
 * ON THE FRONTEND
 *   Nothing directly; it feeds GET /api/experiments/{id}/metrics (charts + summary cards).
 */
package com.mlsystemslab.telemetry.repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.telemetry.domain.ExperimentMetric;

public interface ExperimentMetricRepository extends JpaRepository<ExperimentMetric, Long> {

    // WHERE experiment_id = ? ORDER BY name, step, id. Ordering by step delivers each series' points
    // in order; id breaks ties. Served by the idx_metrics_series (experiment_id, name, step) index.
    List<ExperimentMetric> findByExperimentIdOrderByNameAscStepAscIdAsc(UUID experimentId);

    // Same, plus AND name IN (...): the repeatable ?name= filter.
    List<ExperimentMetric> findByExperimentIdAndNameInOrderByNameAscStepAscIdAsc(UUID experimentId,
            Collection<String> names);

    // Comparison: only the summary values (step IS NULL) of several runs, in one query.
    List<ExperimentMetric> findByExperimentIdInAndStepIsNullOrderByIdAsc(Collection<UUID> experimentIds);
}

/*
 * WHAT THIS FILE IS FOR
 * Reads an experiment's metrics and shapes them for the UI: summary scalars (step = null) are
 * listed as-is; time-series points are GROUPED into one series per chart line.
 * (Milestone 2b will add the write side used by event ingestion.)
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   TelemetryController GET /metrics -> getMetrics() -> ExperimentMetricRepository -> Postgres
 *   -> MetricResponse {summary, series}. Unknown experiment -> 404 via GlobalExceptionHandler.
 *
 * ON THE FRONTEND
 *   Milestone 4: the summary cards and the metric charts on the experiment page.
 */
package com.mlsystemslab.telemetry.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.shared.web.ResourceNotFoundException;
import com.mlsystemslab.telemetry.domain.EvidenceClass;
import com.mlsystemslab.telemetry.domain.ExperimentMetric;
import com.mlsystemslab.telemetry.repository.ExperimentMetricRepository;
import com.mlsystemslab.telemetry.web.dto.MetricResponse;

// readOnly for the whole class: it only reads, so Hibernate can skip dirty checking.
@Service
@Transactional(readOnly = true)
public class MetricService {

    private final ExperimentMetricRepository metricRepository;
    private final ExperimentRepository experimentRepository;

    public MetricService(ExperimentMetricRepository metricRepository, ExperimentRepository experimentRepository) {
        this.metricRepository = metricRepository;
        this.experimentRepository = experimentRepository;
    }

    // names: the repeatable ?name= filter (null/empty = all). summaryOnly: skip the series.
    public MetricResponse getMetrics(UUID experimentId, List<String> names, boolean summaryOnly) {
        // 404 first: otherwise a mistyped id would return empty lists, and "no metrics yet" would look
        // the same as "no such experiment".
        if (!experimentRepository.existsById(experimentId)) {
            throw new ResourceNotFoundException("Experiment", experimentId);
        }

        // Rows arrive ordered by name, then step, so each series' points are already in order.
        List<ExperimentMetric> rows = (names == null || names.isEmpty())
                ? metricRepository.findByExperimentIdOrderByNameAscStepAscIdAsc(experimentId)
                : metricRepository.findByExperimentIdAndNameInOrderByNameAscStepAscIdAsc(experimentId, names);

        List<MetricResponse.Summary> summary = new ArrayList<>();
        // LinkedHashMap keeps the order in which each series first appears, so the output is stable.
        Map<SeriesKey, List<MetricResponse.Point>> series = new LinkedHashMap<>();
        for (ExperimentMetric m : rows) {
            if (m.getStep() == null) {
                summary.add(new MetricResponse.Summary(m.getName(), m.getValue(), m.getUnit(),
                        m.getEvidenceClass(), m.getTags()));
            } else if (!summaryOnly) {
                // computeIfAbsent = "get this series' list, creating it the first time".
                SeriesKey key = new SeriesKey(m.getName(), m.getUnit(), m.getEvidenceClass(), m.getTags());
                series.computeIfAbsent(key, k -> new ArrayList<>())
                        .add(new MetricResponse.Point(m.getStep(), m.getValue()));
            }
        }

        List<MetricResponse.Series> seriesList = series.entrySet().stream()
                .map(e -> new MetricResponse.Series(e.getKey().name(), e.getKey().unit(),
                        e.getKey().evidenceClass(), e.getKey().tags(), e.getValue()))
                .toList();
        return new MetricResponse(summary, seriesList);
    }

    // What identifies one chart line. Records compare by content (equals/hashCode generated), so this
    // works as a map key: kv.utilization {block_size:16} and {block_size:32} are two different lines.
    private record SeriesKey(String name, String unit, EvidenceClass evidenceClass, Map<String, Object> tags) {
    }
}

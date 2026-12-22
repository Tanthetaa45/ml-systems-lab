/*
 * WHAT THIS FILE IS FOR
 * Checks the requested ids, loads the runs with their summary metrics, and hands them to
 * ExperimentComparison.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ComparisonController -> here -> ExperimentRepository + ExperimentMetricRepository -> comparison.
 *
 * ON THE FRONTEND
 * Its 400 and 404 messages are what the Compare page shows for a bad selection.
 */
package com.mlsystemslab.comparison.service;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.comparison.domain.ExperimentComparison;
import com.mlsystemslab.comparison.web.dto.ComparisonResponse;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.shared.web.InvalidRequestException;
import com.mlsystemslab.shared.web.ResourceNotFoundException;
import com.mlsystemslab.telemetry.domain.ExperimentMetric;
import com.mlsystemslab.telemetry.repository.ExperimentMetricRepository;

@Service
@Transactional(readOnly = true)
public class ComparisonService {

    private static final int MIN_RUNS = 2;
    private static final int MAX_RUNS = 5;

    private final ExperimentRepository experiments;
    private final ExperimentMetricRepository metrics;

    public ComparisonService(ExperimentRepository experiments, ExperimentMetricRepository metrics) {
        this.experiments = experiments;
        this.metrics = metrics;
    }

    public ComparisonResponse compare(List<UUID> requestedIds) {
        List<UUID> ids = requestedIds.stream().distinct().toList(); // the same run twice is not a comparison
        if (ids.size() < MIN_RUNS || ids.size() > MAX_RUNS) {
            throw new InvalidRequestException("ids",
                    "choose between " + MIN_RUNS + " and " + MAX_RUNS + " different experiments");
        }

        // Two queries in total, however many runs are compared.
        Map<UUID, Experiment> byId = experiments.findByIdIn(ids).stream()
                .collect(Collectors.toMap(Experiment::getId, Function.identity()));
        Map<UUID, List<ExperimentMetric>> summaries = metrics.findByExperimentIdInAndStepIsNullOrderByIdAsc(ids)
                .stream().collect(Collectors.groupingBy(ExperimentMetric::getExperimentId));

        // The database returns rows in any order; walking ids restores the order of the request.
        List<ExperimentComparison.Run> runs = ids.stream()
                .map(id -> new ExperimentComparison.Run(require(byId, id), summaries.getOrDefault(id, List.of())))
                .toList();
        ExperimentComparison comparison = new ExperimentComparison(runs);
        return new ComparisonResponse(runs.stream().map(run -> toColumn(run.experiment())).toList(),
                comparison.inputRows(), comparison.metricRows());
    }

    private static Experiment require(Map<UUID, Experiment> found, UUID id) {
        Experiment experiment = found.get(id);
        if (experiment == null) {
            throw new ResourceNotFoundException("Experiment", id);
        }
        return experiment;
    }

    private static ComparisonResponse.Run toColumn(Experiment e) {
        return new ComparisonResponse.Run(e.getId(), e.getName(), e.getStatus());
    }
}

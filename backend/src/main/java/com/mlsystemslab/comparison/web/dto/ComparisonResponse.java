/*
 * WHAT THIS FILE IS FOR
 * JSON of GET /api/experiments/compare. Every "values" list has one entry per run, in the same order as
 * "experiments"; null means that run doesn't have this input or metric.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ExperimentComparison builds the rows -> ComparisonService wraps them in this record -> JSON.
 *
 * ON THE FRONTEND
 * The Compare page: "experiments" are the columns, "inputs" and "metrics" the rows of its two tables.
 */
package com.mlsystemslab.comparison.web.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.telemetry.domain.EvidenceClass;

public record ComparisonResponse(List<Run> experiments, List<InputRow> inputs, List<MetricRow> metrics) {

    // One column.
    public record Run(UUID id, String name, ExperimentStatus status) {
    }

    // One thing that went INTO the runs, e.g. config.block_size = [16, 32], differs = true.
    public record InputRow(String key, List<Object> values, boolean differs) {
    }

    // One summary result that came OUT, e.g. kv.blocks.peak_used = [3012, 1604].
    public record MetricRow(String name, Map<String, Object> tags, String unit, EvidenceClass evidenceClass,
            List<Double> values) {
    }
}

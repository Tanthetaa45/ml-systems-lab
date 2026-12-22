/*
 * WHAT THIS FILE IS FOR
 * The comparison rules, with no database or HTTP: lines up the inputs and the summary metrics of
 * several runs, one row per input or metric and one value per run.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ComparisonService loads the runs -> new ExperimentComparison(...) -> inputRows() + metricRows().
 *
 * ON THE FRONTEND
 * The rows of the Compare page's two tables, and which input rows are highlighted as different.
 */
package com.mlsystemslab.comparison.domain;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.mlsystemslab.comparison.web.dto.ComparisonResponse.InputRow;
import com.mlsystemslab.comparison.web.dto.ComparisonResponse.MetricRow;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.telemetry.domain.EvidenceClass;
import com.mlsystemslab.telemetry.domain.ExperimentMetric;

public class ExperimentComparison {

    // One run with its summary metrics.
    public record Run(Experiment experiment, List<ExperimentMetric> metrics) {
    }

    // What makes two metrics the same row. The evidence class is part of it, so a measured value is
    // never lined up with a simulated one (docs/architecture/measurement-taxonomy.md).
    private record MetricKey(String name, Map<String, Object> tags, String unit, EvidenceClass evidenceClass) {
    }

    private final List<Run> runs;

    public ExperimentComparison(List<Run> runs) {
        this.runs = List.copyOf(runs);
    }

    // Every input that can change a result, one row per key found in ANY of the runs.
    public List<InputRow> inputRows() {
        List<Map<String, Object>> inputs = runs.stream().map(run -> inputsOf(run.experiment())).toList();
        Set<String> keys = new LinkedHashSet<>(); // keeps the order in which keys first appear
        inputs.forEach(input -> keys.addAll(input.keySet()));
        return keys.stream().map(key -> inputRow(key, inputs)).toList();
    }

    // Grouped by evidence class (enum order), then by name.
    public List<MetricRow> metricRows() {
        Map<MetricKey, Double[]> rows = new LinkedHashMap<>();
        for (int column = 0; column < runs.size(); column++) {
            for (ExperimentMetric m : runs.get(column).metrics()) {
                MetricKey key = new MetricKey(m.getName(), m.getTags(), m.getUnit(), m.getEvidenceClass());
                // A new row starts with null for every run; each run then fills in its own column.
                rows.computeIfAbsent(key, k -> new Double[runs.size()])[column] = m.getValue();
            }
        }
        return rows.entrySet().stream()
                .map(row -> new MetricRow(row.getKey().name(), row.getKey().tags(), row.getKey().unit(),
                        row.getKey().evidenceClass(), Arrays.asList(row.getValue())))
                .sorted(Comparator.comparing(MetricRow::evidenceClass).thenComparing(MetricRow::name))
                .toList();
    }

    private static InputRow inputRow(String key, List<Map<String, Object>> inputs) {
        List<Object> values = new ArrayList<>(); // not toList()/List.of: values may be null
        inputs.forEach(input -> values.add(input.get(key)));
        // "Missing" and "set to null" both show as null, but they are different settings.
        boolean missingInSome = inputs.stream().anyMatch(input -> !input.containsKey(key));
        return new InputRow(key, values, missingInSome || new HashSet<>(values).size() > 1);
    }

    private static Map<String, Object> inputsOf(Experiment e) {
        Map<String, Object> inputs = new LinkedHashMap<>();
        inputs.put("module", e.getImplementation().getModuleKey() + "@" + e.getImplementation().getVersion());
        inputs.put("gitCommit", e.getGitCommit()); // null until the run has started
        inputs.put("device", e.getDeviceRequested());
        inputs.put("seed", e.getSeed());
        flatten("config", e.getConfig(), inputs);
        flatten("workload", e.getWorkloadSnapshot(), inputs);
        return inputs;
    }

    // {"params": {"rate": 4}} -> "workload.params.rate" = 4, so a difference points at one setting
    // and not at a whole block. Calls itself for each nested object.
    private static void flatten(String prefix, Map<?, ?> values, Map<String, Object> target) {
        values.forEach((name, value) -> {
            String key = prefix + "." + name;
            if (value instanceof Map<?, ?> nested && !nested.isEmpty()) {
                flatten(key, nested, target);
            } else {
                target.put(key, value);
            }
        });
    }
}

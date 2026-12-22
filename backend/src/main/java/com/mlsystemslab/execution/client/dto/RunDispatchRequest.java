/*
 * WHAT THIS FILE IS FOR
 * Body of POST /v1/runs: field for field the worker's RunRequest. from() builds it from an Experiment,
 * copying into LinkedHashMap because configs may hold null values (Map.copyOf would throw).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ExperimentScheduler.claim -> RunDispatchRequest.from(experiment) -> WorkerClient.dispatch.
 *
 * ON THE FRONTEND
 * Nothing directly; it carries exactly what the New experiment form saved.
 */
package com.mlsystemslab.execution.client.dto;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import com.mlsystemslab.experiment.domain.Experiment;

public record RunDispatchRequest(
        UUID experimentId,
        String moduleKey,
        String moduleVersion,
        Map<String, Object> config,
        Map<String, Object> workload,
        long seed,
        String device) {

    public static RunDispatchRequest from(Experiment experiment) {
        return new RunDispatchRequest(
                experiment.getId(),
                experiment.getImplementation().getModuleKey(),
                experiment.getImplementation().getVersion(),
                new LinkedHashMap<>(experiment.getConfig()),
                new LinkedHashMap<>(experiment.getWorkloadSnapshot()),
                experiment.getSeed(),
                experiment.getDeviceRequested());
    }
}
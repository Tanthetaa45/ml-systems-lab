/*
 * WHAT THIS FILE IS FOR
 * The backend's only way to talk to the Python worker: typed Java methods instead of URLs and
 * JSON. Any HTTP failure becomes a WorkerUnavailableException.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ImplementationSyncService -> listModules() -> GET /v1/modules.
 *   (Step 3) ExperimentScheduler -> health(), dispatch() -> POST /v1/runs; cancel; status.
 *
 * ON THE FRONTEND
 *   Nothing directly; what it fetches becomes the module list and, later, running experiments.
 */
package com.mlsystemslab.execution.client;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.mlsystemslab.execution.client.dto.RunDispatchRequest;
import com.mlsystemslab.execution.client.dto.RunStatusResponse;
import com.mlsystemslab.execution.client.dto.WorkerHealthResponse;
import com.mlsystemslab.execution.client.dto.WorkerModuleDescriptor;

@Component
public class WorkerClient {

    // Tells Jackson the body is a List OF WorkerModuleDescriptor; plain List.class would lose the
    // element type to erasure and produce a list of maps.
    private static final ParameterizedTypeReference<List<WorkerModuleDescriptor>> MODULE_LIST =
            new ParameterizedTypeReference<>() { };

    private final RestClient restClient;

    // Injected from WorkerClientConfig.workerRestClient (base URL, timeouts and token already set).
    public WorkerClient(RestClient workerRestClient) {
        this.restClient = workerRestClient;
    }

    public WorkerHealthResponse health() {
        return call("GET /v1/health",
                () -> restClient.get().uri("/v1/health").retrieve().body(WorkerHealthResponse.class));
    }

    // Never null, always unmodifiable.
    public List<WorkerModuleDescriptor> listModules() {
        List<WorkerModuleDescriptor> modules = call("GET /v1/modules",
                () -> restClient.get().uri("/v1/modules").retrieve().body(MODULE_LIST));
        return modules == null ? List.of() : List.copyOf(modules);
    }

    // POST /v1/runs. exchange() hands back the raw status instead of throwing on 4xx/5xx: here
    // 400/404/409/503 are normal answers with meanings, mapped by DispatchOutcome.
    public DispatchOutcome dispatch(RunDispatchRequest request) {
        int status = call("POST /v1/runs", () -> restClient.post().uri("/v1/runs").body(request)
                .exchange((req, res) -> res.getStatusCode().value()));
        return DispatchOutcome.fromStatus(status);
    }

    // POST /v1/runs/{id}/cancel. false = the worker has never heard of this run (404).
    public boolean cancelRun(UUID experimentId) {
        int status = call("POST /v1/runs/{id}/cancel", () -> restClient.post()
                .uri("/v1/runs/{id}/cancel", experimentId)
                .exchange((req, res) -> res.getStatusCode().value()));
        return status != 404;
    }

    // GET /v1/runs/{id}. Empty when the worker does not know the run; used by the watchdog.
    public Optional<RunStatusResponse> runStatus(UUID experimentId) {
        return call("GET /v1/runs/{id}", () -> restClient.get().uri("/v1/runs/{id}", experimentId)
                .exchange((req, res) -> res.getStatusCode().value() == 404
                        ? Optional.<RunStatusResponse>empty()
                        : Optional.ofNullable(res.bodyTo(RunStatusResponse.class))));
    }

    // The one place that translates transport errors (refused, timeout) and 4xx/5xx replies
    // (retrieve() throws for those) into WorkerUnavailableException.
    private <T> T call(String operation, Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientException e) {
            throw new WorkerUnavailableException(operation, e);
        }
    }
}

/*
 * WHAT THIS FILE IS FOR
 * Builds the one HTTP client the backend uses to call the Python worker, pre-configured with the
 * worker's base URL, connect/read timeouts and the shared-secret header.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   application.yml (mlsl.worker.*) -> WorkerProperties -> workerRestClient() -> WorkerClient.
 *
 * ON THE FRONTEND
 *   Nothing directly.
 */
package com.mlsystemslab.shared.config;

import java.net.http.HttpClient;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import com.mlsystemslab.execution.client.WorkerProperties;

@Configuration
public class WorkerClientConfig {

    // Header carrying the shared secret in both directions (worker-protocol.md, Authentication).
    public static final String TOKEN_HEADER = "X-Worker-Token";

    // public so WorkerClientTest can build a client without starting Spring.
    // RestClient.Builder is Spring Boot's builder, so this client shares the app's Jackson setup.
    @Bean
    public RestClient workerRestClient(RestClient.Builder builder, WorkerProperties properties) {
        // JDK HttpClient enforces the connect timeout (time to open the TCP connection)...
        // HTTP/1.1 only: the default also offers an HTTP/2 upgrade, and the worker's server (uvicorn)
        // then loses the body of POST /v1/runs and rejects every dispatch.
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(properties.connectTimeout())
                .build();
        // ...and the request factory enforces the read timeout (time to wait for the response).
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.readTimeout());

        return builder
                .baseUrl(properties.baseUrl().toString())                  // calls use relative paths: "/v1/health"
                .requestFactory(requestFactory)
                .defaultHeader(TOKEN_HEADER, properties.sharedSecret())    // sent on every request
                .build();
    }
}

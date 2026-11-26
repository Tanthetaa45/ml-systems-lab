package com.mlsystemslab;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Entry point. Sits in the root package so component scanning covers every module
 * (catalog, experiment, execution, telemetry, artifact, shared).
 */
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class MlSystemsLabApplication {

    public static void main(String[] args) {
        SpringApplication.run(MlSystemsLabApplication.class, args);
    }
}

/*
 * WHAT THIS FILE IS FOR
 * The request body of POST /api/experiments (docs/api/rest-api.md). Jackson turns the incoming JSON
 * into this record; the annotations are the simple rules Bean Validation checks before any code runs.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   JSON -> this record -> @Valid in ExperimentController runs the rules
 *   -> fail: GlobalExceptionHandler.handleMethodArgumentNotValid -> 400 listing every bad field
 *   -> pass: ExperimentService.create() checks the rules annotations can't (device, workload).
 *
 * ON THE FRONTEND
 *   Milestone 4: the New-experiment form; each field below is one input. "Save draft" sends
 *   draft: true, "Run" sends draft: false (or leaves it out).
 */
package com.mlsystemslab.experiment.web.dto;

import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record CreateExperimentRequest(
        // Not null, not "", not only spaces; max 200 matches the varchar(200) column.
        @NotBlank @Size(max = 200) String name,
        // Which module version to run; a malformed UUID already fails JSON parsing (400).
        @NotNull UUID implementationId,
        // Free-form: every module has different settings.
        @NotNull Map<String, Object> config,
        // @Valid = also validate INSIDE the nested record.
        @NotNull @Valid WorkloadSpec workload,
        // 0 <= seed < 2^63 (rest-api.md); Long's max is 2^63 - 1 anyway.
        @NotNull @PositiveOrZero Long seed,
        // Must also be in the module's supported devices: checked in the service.
        @NotBlank String device,
        // Boolean, NOT boolean: Jackson 3 rejects a request that omits a primitive field, and draft
        // is optional. Missing -> null -> the service treats it as false.
        Boolean draft) {

    // "workload": {...}. Exactly one of workloadId (a saved template) or generator (+ params) must be
    // given; plain annotations can't express "exactly one of", so ExperimentService checks it.
    public record WorkloadSpec(UUID workloadId, String generator, Map<String, Object> params) {
    }
}

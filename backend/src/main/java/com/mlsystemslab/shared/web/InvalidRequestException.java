/*
 * WHAT THIS FILE IS FOR
 * A request that is well-formed JSON but breaks a business rule that annotations can't express,
 * e.g. "device must be one of THIS module's supported devices" or "give exactly one of workloadId
 * or generator". It remembers WHICH field was wrong. -> 400.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService.create() -> rule broken -> throw new InvalidRequestException("device", "...")
 *   -> GlobalExceptionHandler.handleInvalidRequest -> 400 with errors: [{field, message}]
 *   (the same shape as annotation failures, so the frontend handles both with one piece of code).
 *
 * ON THE FRONTEND
 *   Milestone 4: a red message under the matching form input, e.g. under "Device".
 */
package com.mlsystemslab.shared.web;

// RuntimeException (unchecked): services can throw it without every caller declaring "throws".
public class InvalidRequestException extends RuntimeException {

    // The request-JSON field name the problem belongs to ("device", "workload", ...).
    private final String field;

    public InvalidRequestException(String field, String message) {
        super(message); // becomes getMessage(): the human-readable "detail"
        this.field = field;
    }

    public String getField() {
        return field;
    }
}

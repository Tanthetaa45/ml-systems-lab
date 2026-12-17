/*
 * WHAT THIS FILE IS FOR
 * One field-level problem inside a 400 response's "errors" array, so a single response can report
 * EVERY invalid field instead of only the first: {"field": "seed", "message": "must be ... >= 0"}.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Invalid request -> GlobalExceptionHandler (handleMethodArgumentNotValid / handleInvalidRequest)
 *   -> builds a List<ApiError> -> "errors": [...] in the application/problem+json body.
 *
 * ON THE FRONTEND
 *   Milestone 4: the New-experiment form shows each message in red under the input named by "field".
 */
package com.mlsystemslab.shared.web;

// "field" uses the request-JSON name (e.g. "device", "workload"), so the form knows which input to mark.
public record ApiError(String field, String message) {
}

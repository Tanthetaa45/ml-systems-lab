/*
 * WHAT THIS FILE IS FOR
 * The request is valid, but the CURRENT STATE of a resource forbids it, e.g. creating or rerunning
 * an experiment on a module version the worker no longer offers (you can't reproduce code you no
 * longer have). -> 409 Conflict.
 * (Status-machine violations have their own, more specific IllegalStateTransitionException.)
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService.create()/rerun() -> implementation inactive -> throw
 *   -> GlobalExceptionHandler.handleConflict -> 409 {"type": ".../conflict", "detail": "..."}.
 *
 * ON THE FRONTEND
 *   Milestone 4: an error toast, e.g. "Implementation pa.bm 0.1.0 is no longer offered by the worker".
 */
package com.mlsystemslab.shared.web;

public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}

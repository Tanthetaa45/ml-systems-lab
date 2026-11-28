/* File is for one exception for anything that does not exist */
/*
 * WHAT THIS FILE IS FOR
 * One exception type for "the thing you asked for does not exist": a paper, an experiment, an
 * artifact, a workload. It lives in `shared` because every module uses it.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   CatalogService.findPaper("nope") -> throw new ResourceNotFoundException("Paper", "nope")
 *   -> passes up through PaperController untouched
 *   -> GlobalExceptionHandler.handleNotFound -> HTTP 404, application/problem+json:
 *      {"title":"Resource not found","detail":"Paper 'nope' not found",
 *       "resourceType":"Paper","resourceId":"nope", ...}
 *
 * ON THE FRONTEND (Milestone 4)
 *   A "Paper not found" / "Experiment not found" page with a link back. The frontend's ApiError
 *   (http-client.ts, Milestone 1) already parses this response.
 */
package com.mlsystemslab.shared.web;

/**
 * Thrown when a requested resource does not exist. Mapped to HTTP 404 by
 * GlobalExceptionHandler.
 */
// RuntimeException = unchecked: services can throw it without declaring "throws".
public class ResourceNotFoundException extends RuntimeException {
    // Kept as data so the 404 body can include them as separate JSON fields.
    private final String resourceType; // e.g. "Paper"
    private final String resourceId;   // e.g. "nope"

    // resourceId is Object so the same class works for a slug (String) or an id (UUID);
    // String.valueOf turns either into text. Message: "Paper 'nope' not found".
    public ResourceNotFoundException(String resourceType, Object resourceId) {
        super("%s '%s' not found".formatted(resourceType, resourceId));
        this.resourceType = resourceType;
        this.resourceId = String.valueOf(resourceId);
    }

    // Read by GlobalExceptionHandler to fill the response body.
    public String getResourceType() {
        return resourceType;
    }

    public String getResourceId() {
        return resourceId;
    }
}

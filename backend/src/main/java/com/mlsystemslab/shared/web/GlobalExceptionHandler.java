/*
 * WHAT THIS FILE IS FOR
 * One place that turns every exception into a consistent JSON error in the Problem Details
 * standard (RFC 9457), with content type application/problem+json. Without it, an unknown paper
 * would return a generic 500 Internal Server Error, which is wrong and unhelpful.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Any controller method -> service throws -> the exception escapes the controller
 *   -> Spring looks here for a matching @ExceptionHandler -> calls it
 *   -> the returned ProblemDetail becomes the HTTP response:
 *        ResourceNotFoundException              -> 404 not-found
 *        IllegalStateTransitionException        -> 409 illegal-state-transition
 *        ObjectOptimisticLockingFailureException -> 409 concurrent-update (two writers, @Version)
 *        MethodArgumentNotValidException        -> 400 validation-error (+ "errors" list)
 *        InvalidRequestException                -> 400 validation-error (business rule, one field)
 *        PropertyReferenceException             -> 400 validation-error (unknown ?sort= field)
 *        ConflictException                      -> 409 conflict
 *        Spring's own errors (bad JSON, wrong method, ...) -> handled by the parent class, same format
 *
 * ON THE FRONTEND
 *   Every error the user sees comes from here: http-client.ts (Milestone 1) parses
 *   application/problem+json into ApiError {status, title, detail}. In Milestone 4: a not-found
 *   page for 404, and toasts such as "Can't cancel: experiment already COMPLETED" for 409.
 */
package com.mlsystemslab.shared.web;

import java.net.URI;
import java.util.List;

import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import com.mlsystemslab.experiment.domain.IllegalStateTransitionException;

/**
 * Turns exceptions into RFC 9457 Problem Details (application/problem+json).
 * Extending ResponseEntityExceptionHandler gives Problem Details for Spring's
 * own errors too
 * (malformed JSON, unknown route, wrong HTTP method, ...).
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {
    // Each error kind gets a stable "type" URI, e.g. https://mlsl.dev/problems/not-found.
    // It is an identifier clients can switch on; it does not need to be a real web page.
    private static final String TYPE_PREFIX = "https://mlsl.dev/problems/";

    /*
     * @RestControllerAdvice tells Spring
     * "apply this class's @ExceptionHandler methods to every controller", so that
     * we write
     * error handling once instead of in each controller
     */
    // 404: @ExceptionHandler(X.class) = "call this method whenever X is thrown".
    // forStatusAndDetail sets "status" and "detail"; Spring adds "instance" (the requested URL).
    // setProperty adds custom fields to the JSON body.
    @ExceptionHandler(ResourceNotFoundException.class)
    ProblemDetail handleNotFound(ResourceNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setType(URI.create(TYPE_PREFIX + "not-found"));
        problem.setTitle("Resource not found");
        problem.setProperty("resourceType", ex.getResourceType());
        problem.setProperty("resourceId", ex.getResourceId());
        return problem;
    }

    /*
     * 409 Conflict means
     * "your request conflicts with the resource's current state". That's exactly
     * the situation when you try to cancel a COMPLETED experiment.
     */
    // from/to come from the fields IllegalStateTransitionException keeps, e.g.
    // "from":"COMPLETED","to":"CANCELLED".
    @ExceptionHandler(IllegalStateTransitionException.class)
    ProblemDetail handleIllegalStateTransition(IllegalStateTransitionException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setType(URI.create(TYPE_PREFIX + "illegal-state-transition"));
        problem.setTitle("Illegal state transition");
        problem.setProperty("from", ex.getFrom());
        problem.setProperty("to", ex.getTo());
        return problem;
    }

    // 409 when @Version detected two concurrent writers (e.g. user clicks Cancel while the scheduler
    // dispatches the same experiment). A fixed message: the internal one contains Hibernate details.
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ProblemDetail handleConcurrentUpdate(ObjectOptimisticLockingFailureException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "The resource was changed by another request. Reload and try again.");
        problem.setType(URI.create(TYPE_PREFIX + "concurrent-update"));
        problem.setTitle("Concurrent update");
        return problem;
    }

    // 400: Bean Validation failed on a @Valid @RequestBody (e.g. blank name, negative seed).
    // The parent class already handles this exception; @Override replaces its version with one that
    // lists EVERY invalid field in "errors": [{"field": "...", "message": "..."}].
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<ApiError> errors = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> new ApiError(error.getField(), error.getDefaultMessage()))
                .toList();
        // detail reads as a sentence: "seed must be greater than or equal to 0" or "6 fields are invalid".
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                errors.size() == 1 ? errors.getFirst().field() + " " + errors.getFirst().message()
                        : errors.size() + " fields are invalid");
        problem.setType(URI.create(TYPE_PREFIX + "validation-error"));
        problem.setTitle("Request validation failed");
        problem.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(problem);
    }

    // 400: valid JSON that breaks a business rule (unsupported device, workload given twice, ...).
    // Same type/title/"errors" shape as above, so the frontend handles both kinds of 400 the same way.
    @ExceptionHandler(InvalidRequestException.class)
    ProblemDetail handleInvalidRequest(InvalidRequestException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setType(URI.create(TYPE_PREFIX + "validation-error"));
        problem.setTitle("Request validation failed");
        problem.setProperty("errors", List.of(new ApiError(ex.getField(), ex.getMessage())));
        return problem;
    }

    // 400: ?sort=someUnknownField on a list endpoint. Without this, Spring Data's exception would
    // surface as a 500, wrongly blaming the server for a bad client parameter.
    @ExceptionHandler(PropertyReferenceException.class)
    ProblemDetail handleBadSort(PropertyReferenceException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "Cannot sort by '" + ex.getPropertyName() + "'");
        problem.setType(URI.create(TYPE_PREFIX + "validation-error"));
        problem.setTitle("Request validation failed");
        return problem;
    }

    // 409: valid request, but the resource's state forbids it (e.g. rerun of a retired module version).
    @ExceptionHandler(ConflictException.class)
    ProblemDetail handleConflict(ConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setType(URI.create(TYPE_PREFIX + "conflict"));
        problem.setTitle("Conflict");
        return problem;
    }
}

/*
 * WHAT THIS FILE IS FOR
 * The REST endpoints under /api/experiments (docs/api/rest-api.md). Thin, like PaperController: it
 * validates the body, calls ExperimentService, and picks the status code. No business logic here.
 *
 *   POST /api/experiments               -> 201 + Location   (create; QUEUED, or DRAFT if draft:true)
 *   GET  /api/experiments?...           -> 200 page          (list with filters + pagination)
 *   GET  /api/experiments/{id}          -> 200 / 404
 *   POST /api/experiments/{id}/submit   -> 200 / 409         (DRAFT -> QUEUED)
 *   POST /api/experiments/{id}/cancel   -> 202 / 409
 *   POST /api/experiments/{id}/rerun    -> 201 / 404 / 409
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Browser / curl -> this controller -> ExperimentService -> JSON response.
 *   Errors are thrown by the service and turned into problem+json by GlobalExceptionHandler.
 *
 * ON THE FRONTEND
 *   Milestone 4: services/api/experiments.ts calls exactly these URLs from the experiment pages.
 */
package com.mlsystemslab.experiment.web;

import java.net.URI;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mlsystemslab.experiment.domain.ExperimentStatus;
import com.mlsystemslab.experiment.service.ExperimentService;
import com.mlsystemslab.experiment.web.dto.CreateExperimentRequest;
import com.mlsystemslab.experiment.web.dto.ExperimentResponse;
import com.mlsystemslab.experiment.web.dto.ExperimentSummaryResponse;
import com.mlsystemslab.experiment.web.dto.RerunExperimentRequest;
import com.mlsystemslab.shared.web.PageResponse;

// @RestController: return values become JSON. @RequestMapping: the prefix shared by every URL below.
@RestController
@RequestMapping("/api/experiments")
public class ExperimentController {

    private final ExperimentService experimentService;

    public ExperimentController(ExperimentService experimentService) {
        this.experimentService = experimentService;
    }

    // @Valid @RequestBody: parse JSON into the record, then run its annotations (failure -> 400 with
    // every bad field). 201 Created + "Location: /api/experiments/<id>" is the REST convention for
    // "here's where the new thing lives".
    @PostMapping
    ResponseEntity<ExperimentResponse> create(@Valid @RequestBody CreateExperimentRequest request) {
        ExperimentResponse created = experimentService.create(request);
        return ResponseEntity.created(URI.create("/api/experiments/" + created.id())).body(created);
    }

    // All filters optional. ?status=RUNNING is converted to the enum (?status=BOGUS -> automatic 400).
    // @PageableDefault: no page/size/sort in the URL -> page 0, 20 rows, newest first.
    // ?sort=name,asc overrides it; ?sort=bogus -> GlobalExceptionHandler.handleBadSort -> 400.
    @GetMapping
    PageResponse<ExperimentSummaryResponse> list(
            @RequestParam(required = false) ExperimentStatus status,
            @RequestParam(required = false) String paperSlug,
            @RequestParam(required = false) UUID implementationId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return experimentService.list(status, paperSlug, implementationId, pageable);
    }

    // @PathVariable UUID id: the {id} segment converted to a UUID (malformed -> automatic 400).
    @GetMapping("/{id}")
    ExperimentResponse get(@PathVariable UUID id) {
        return experimentService.get(id);
    }

    // 200: the change happened immediately.
    @PostMapping("/{id}/submit")
    ExperimentResponse submit(@PathVariable UUID id) {
        return experimentService.submit(id);
    }

    // 202 Accepted: "request received, it will finish shortly" (a running experiment is stopped by
    // the worker in Milestone 2b).
    @PostMapping("/{id}/cancel")
    ResponseEntity<ExperimentResponse> cancel(@PathVariable UUID id) {
        return ResponseEntity.accepted().body(experimentService.cancel(id));
    }

    // required = false: the body may be omitted entirely -> request is null -> default name.
    // 201: a NEW experiment was created.
    @PostMapping("/{id}/rerun")
    ResponseEntity<ExperimentResponse> rerun(@PathVariable UUID id,
            @Valid @RequestBody(required = false) RerunExperimentRequest request) {
        ExperimentResponse created = experimentService.rerun(id, request != null ? request.name() : null);
        return ResponseEntity.created(URI.create("/api/experiments/" + created.id())).body(created);
    }
}

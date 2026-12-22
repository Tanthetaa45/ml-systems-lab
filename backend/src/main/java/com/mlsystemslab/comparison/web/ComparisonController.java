/*
 * WHAT THIS FILE IS FOR
 * GET /api/experiments/compare?ids=a,b,c -> the runs side by side (docs/api/rest-api.md).
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Browser -> this controller -> ComparisonService.
 *
 * ON THE FRONTEND
 * Made for the Compare page (/compare?ids=...).
 */
package com.mlsystemslab.comparison.web;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mlsystemslab.comparison.service.ComparisonService;
import com.mlsystemslab.comparison.web.dto.ComparisonResponse;

@RestController
public class ComparisonController {

    private final ComparisonService service;

    public ComparisonController(ComparisonService service) {
        this.service = service;
    }

    // Spring splits "a,b,c" into the list. The fixed path "compare" wins over "/{id}" in
    // ExperimentController, because an exact match is more specific than a variable.
    @GetMapping("/api/experiments/compare")
    ComparisonResponse compare(@RequestParam List<UUID> ids) {
        return service.compare(ids);
    }
}

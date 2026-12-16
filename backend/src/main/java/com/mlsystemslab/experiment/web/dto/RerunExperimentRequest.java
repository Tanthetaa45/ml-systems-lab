/*
 * WHAT THIS FILE IS FOR
 * The OPTIONAL body of POST /api/experiments/{id}/rerun: a name for the rerun. If the body or the
 * name is missing/blank, the service uses "<original name> (rerun)".
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentController.rerun (@RequestBody(required = false)) -> ExperimentService.rerun(id, name).
 *
 * ON THE FRONTEND
 *   Milestone 4: the "Rerun" button on an experiment, optionally with a small "Name this rerun" prompt.
 */
package com.mlsystemslab.experiment.web.dto;

import jakarta.validation.constraints.Size;

// Same 200-character limit as the experiments.name column.
public record RerunExperimentRequest(@Size(max = 200) String name) {
}

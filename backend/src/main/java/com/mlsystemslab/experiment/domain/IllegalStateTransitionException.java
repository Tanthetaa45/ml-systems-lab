package com.mlsystemslab.experiment.domain;
import java.util.UUID;
public class IllegalStateTransitionException extends RuntimeException{
    private final UUID experimentId;
    private final ExperimentStatus from;
    private final ExperimentStatus to;
    public IllegalStateTransitionException(UUID experimentId, ExperimentStatus from, ExperimentStatus to){
        super("Experiment %s cannot go from %s to %s".formatted(experimentId,from, to));
        this.experimentId=experimentId;
        this.from=from;
        this.to=to;
    }
    public UUID getExperimentId() {
        return experimentId;
    }
    public ExperimentStatus getFrom() {
        return from;
    }
    public ExperimentStatus getTo() {
        return to;
    }
    
}

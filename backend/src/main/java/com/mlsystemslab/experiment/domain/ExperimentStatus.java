package com.mlsystemslab.experiment.domain;
import java.util.EnumSet;
import java.util.Set;

public enum ExperimentStatus {
    CREATED, QUEUED, RUNNING, COMPLETED, FAILED, CANCELLED;

    public boolean isTerminal() {
        return this == COMPLETED || this == FAILED || this == CANCELLED;
    }
    public Set<ExperimentStatus> allowedTargets(){
        return switch (this){
            case CREATED -> EnumSet.of(QUEUED,CANCELLED);
            case QUEUED -> EnumSet.of(RUNNING,CANCELLED,FAILED);
            case RUNNING -> EnumSet.of(COMPLETED,FAILED,CANCELLED);
            case COMPLETED, FAILED, CANCELLED -> EnumSet.noneOf(ExperimentStatus.class);
        };
    }
    public boolean canTransitionTo(ExperimentStatus target){
        return allowedTargets().contains(target);
    }
}

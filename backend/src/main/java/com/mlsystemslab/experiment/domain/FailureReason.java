package com.mlsystemslab.experiment.domain;
public enum FailureReason{
    MODULE_ERROR,        // research code raised an exception
    INVALID_CONFIG,      // worker rejected the config (HTTP 400)
    WORKER_UNAVAILABLE,  // worker could not be reached
    DISPATCH_REJECTED,   // worker said unknown module/version (HTTP 404)
    DISPATCH_TIMEOUT,    // dispatched but never started
    HEARTBEAT_TIMEOUT,   // started, then went silent
    CHILD_CRASHED,       // child process died (e.g. kill -9)
    OUT_OF_MEMORY,       // child exceeded memory
    INTERNAL_ERROR       // bug on our side
}

package com.mlsystemslab.telemetry.domain;

/** How a metric value was obtained. See docs/architecture/measurement-taxonomy.md. */
public enum EvidenceClass {
    MEASURED_CPU,    // timed on this machine's CPU
    MEASURED_MPS,    // timed on the Apple GPU via PyTorch MPS
    SIMULATED,       // produced by our simulator (deterministic given the seed)
    ANALYTICAL,      // computed from a formula / cost model
    PAPER_REPORTED   // copied from the paper, for reference only
}

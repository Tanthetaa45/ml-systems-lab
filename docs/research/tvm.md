# TVM

## 1. Paper
Chen, Moreau, Jiang, Zheng, Yan, Shen, Cowan, Wang, Hu, Ceze, Guestrin, Krishnamurthy.
*TVM: An Automated End-to-End Optimizing Compiler for Deep Learning.* **OSDI 2018.**

## 2. Core problem
Frameworks rely on vendor libraries (cuDNN, MKL) hand-tuned per operator per device. Supporting new
hardware or new operators, and optimizing *across* operators, requires enormous manual effort.

## 3. Main contribution
An end-to-end compiler stack:
1. **Graph-level IR and optimizations**: operator fusion, constant folding, static memory planning,
   data-layout transformation.
2. **Tensor expression language** separating *what* to compute from *how* (schedule primitives: split,
   reorder, tile, vectorize, parallelize, cache), inherited from Halide, extended with tensorization and
   latency hiding for accelerators.
3. **Automated optimization**: an ML cost model guides search over the schedule space (AutoTVM), instead of
   hand-tuning.

## 4. Mathematical / theoretical foundations
- Computation graph = DAG; topological order; dataflow analysis.
- Operator categories for fusion: *injective* (elementwise), *reduction*, *complex-out-fusable* (e.g. conv2d,
  can fuse elementwise ops on its output), *opaque* (not fusable). Fusion rules are defined over these.
- Loop transformations & the memory hierarchy: tiling for cache reuse; arithmetic intensity
  (FLOPs / bytes moved); the roofline model to reason about compute- vs memory-bound kernels.
- Memory planning: liveness intervals → interval-graph colouring / greedy buffer reuse.

## 5. Algorithmic explanation
Frontend model → graph IR → passes (constant folding: evaluate subgraphs whose inputs are all constants;
dead-code elimination; fusion: group nodes per the category rules into fused kernels) → for each fused
group, generate a loop nest → apply a schedule → codegen → runtime executes the compiled graph.

## 6. Our implementation architecture (`papers/tvm/`, Milestone 7): "tiny-tvm"
- `ir/graph.py`: `Node`, `Graph`, op registry with categories, shape inference, verifier.
- `frontend.py`: build graphs via a small Python DSL (and optionally from a `torch.fx` trace of a tiny model).
- `passes/`: `constant_folding.py`, `dead_code_elimination.py`, `operator_fusion.py`, `memory_planning.py`;
  each a pure function `Graph -> Graph` with a pass manager.
- `backend/interpreter.py`: reference executor using NumPy per op (ground truth).
- `backend/fused_numpy.py`: executes fused groups. Optionally generate Python/NumPy source per fused group;
  stretch goal: emit C, compile with `cc`, call via `ctypes` for real loop-level codegen.
- `tuning/` (stretch): search over tile sizes for matmul with a simple cost model vs. measured time.

## 7. Workload design
Small graphs: MLP, conv-bn-relu blocks, a transformer block, with randomly initialized constant weights; seeded inputs.

## 8. Evaluation methodology
Correctness: every pass preserves semantics: optimized output == interpreter output within tolerance,
property-tested on random graphs (hypothesis). Performance: measured CPU time optimized vs. unoptimized,
number of kernels launched, intermediate bytes materialized, peak planned memory vs. naïve allocation.

## 9. Expected metrics
`compiler.kernels.count`, `compiler.intermediate_bytes` (SIMULATED/exact) · `compiler.exec_time.{p50,iqr}`
(MEASURED_CPU) · `compiler.memory.planned_peak` (exact) · paper speedups (PAPER_REPORTED, cite figure).

## 10. Limitations
NumPy-backed execution means each "kernel" still calls NumPy; fusion benefits on CPU will mostly show up as
fewer intermediate allocations, not the same speedups as fused GPU kernels. No hardware-specific codegen,
no tensorization, no accelerator latency hiding; ML-based tuning is a stretch goal.

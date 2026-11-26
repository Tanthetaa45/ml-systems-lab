# FlexGen

## 1. Paper
Sheng, Zheng, Yuan, Li, Ryabinin, Fu, Xie, Chen, Barrett, Gonzalez, Liang, Ré, Stoica, Zhang.
*FlexGen: High-Throughput Generative Inference of Large Language Models with a Single GPU.* **ICML 2023.**

## 2. Core problem
Running a model whose weights + KV cache far exceed GPU memory, on one commodity GPU, for
**throughput-oriented, latency-insensitive** batch workloads (benchmarking, data processing). Prior
offloading systems (inherited from training) move weights per request with poor I/O efficiency.

## 3. Main contribution
1. A **search space of offloading strategies**: where each tensor class (weights, activations, KV cache)
   lives across GPU / CPU / disk (as percentages), plus computation order.
2. A **zig-zag block schedule**: traverse the (layer × batch) grid so that loaded weights are reused across
   many micro-batches before eviction, amortizing I/O; overlap loads, stores and compute.
3. A **cost model + linear program** to pick the placement that maximizes throughput under memory limits.
4. **4-bit group-wise compression** of weights and KV cache with small accuracy loss.

## 4. Mathematical foundations
Per-layer time with full overlap: `T_layer = max(T_compute, T_cpu→gpu, T_gpu→cpu, T_disk→cpu, T_cpu→disk)`,
each transfer `T = bytes / bandwidth`. Throughput = generated tokens / total time.
The policy search is a (mixed-integer) LP: variables = placement fractions `w_g, w_c, w_d` (sum to 1) etc.;
constraints = per-device memory capacity; objective = minimize per-token time from the cost model.
Group-wise quantization: per group of g values, store min and scale; `q = round((x − min)/scale)`, 4 bits.

## 5. Algorithmic explanation
For each layer: while computing micro-batch k, prefetch the next weights/KV from CPU/disk and write back
the previous KV. Block size = GPU batch size × number of GPU batches; larger blocks = more weight reuse
but more KV/activation memory: the core trade-off the LP navigates.

## 6. Our implementation architecture (`papers/flexgen/`, Milestone 8)
- `hardware.py`: device tiers with capacity and bandwidth (configurable profiles, e.g. "T4 + 200 GB RAM + NVMe"
  from the paper's setup, and a *measured* "M1 Air" profile: RAM↔disk bandwidth measured with `dd`-style
  reads, which is MEASURED_CPU).
- `model_spec.py`: byte sizes of weights/KV/activations per layer for OPT-like configs (analytical).
- `cost_model.py`: per-layer and per-token time under a placement and schedule.
- `policy_search.py`: LP/MILP via `scipy.optimize.milp`/`linprog`; plus brute-force grid search to validate the optimizer on small instances.
- `schedule_sim.py`: simulate row-by-row vs zig-zag traversal, counting bytes moved per tier.
- `quantization.py`: real 4-bit group-wise quantize/dequantize in NumPy; measure reconstruction error.

## 7. Workload design
Model specs OPT-1.3B … OPT-175B (sizes only, no weights downloaded); prompt length 512/1024, generation length
32 (paper-like); batch sizes swept. For quantization: real tensors (random and from a small real model).

## 8. Evaluation methodology
Validate optimizer vs. brute force; bytes-moved comparisons of schedules; throughput vs. block size curves
under hardware profiles; quantization error (MSE, max abs error) vs. group size.

## 9. Expected metrics
`flexgen.throughput.tokens_per_s` (ANALYTICAL/SIMULATED, per hardware profile) · `flexgen.bytes_moved.{tier}` (SIMULATED)
· `flexgen.quant.mse` (MEASURED_CPU, exact) · paper's throughput for OPT-175B on one T4 (PAPER_REPORTED, verify §6).

## 10. Limitations
No GPU and no real offloaded execution of a large model. Throughput numbers are cost-model outputs whose
fidelity depends on bandwidth/compute parameters. Disk bandwidth on the Air's SSD may be measured, but
unified memory means "CPU↔GPU" transfers on Apple Silicon don't exist in the same sense, so we model a
discrete-GPU machine explicitly.

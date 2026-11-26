# ZeRO

## 1. Paper
Rajbhandari, Rasley, Ruwase, He. *ZeRO: Memory Optimizations Toward Training Trillion Parameter Models.*
**SC20** (International Conference for High Performance Computing, Networking, Storage and Analysis), 2020.
arXiv:1910.02054. System: DeepSpeed.

## 2. Core problem
In standard **data parallelism (DP)** every one of N_d devices holds a full replica of parameters, gradients
and optimizer states. That is redundant: memory per device doesn't shrink as you add devices, so model size is
capped by a single device's memory. Model parallelism reduces memory but has poor compute/communication
efficiency across nodes and is hard to use.

## 3. Main contribution
**ZeRO-DP**: partition the model states across data-parallel ranks instead of replicating them, while
keeping DP's compute pattern, in three cumulative stages:
- **P_os** (stage 1): partition optimizer states;
- **P_os+g** (stage 2): + partition gradients (reduce-scatter instead of all-reduce);
- **P_os+g+p** (stage 3): + partition parameters (all-gather each layer's params just-in-time in forward and backward).

Plus **ZeRO-R** for residual memory: partitioned activation checkpoints, constant-size fused buffers,
and memory defragmentation.

## 4. Mathematical foundations
Mixed-precision Adam with Ψ parameters:
fp16 params `2Ψ` + fp16 grads `2Ψ` + optimizer states `KΨ` with K = 12 (fp32 master params 4Ψ,
momentum 4Ψ, variance 4Ψ). Total **16Ψ bytes** per device in plain DP.

| Stage | Bytes per device |
|---|---|
| DP baseline | (2 + 2 + K)·Ψ |
| P_os | 2Ψ + 2Ψ + KΨ/N_d |
| P_os+g | 2Ψ + (2 + K)Ψ/N_d |
| P_os+g+p | (2 + 2 + K)Ψ/N_d |

Paper example (Ψ = 7.5B, N_d = 64): 120 GB → 31.4 GB → 16.6 GB → 1.9 GB.

**Communication** (per step, per rank, in units of Ψ elements, using the bandwidth term of ring collectives):
all-reduce = reduce-scatter + all-gather ≈ 2Ψ. DP: 2Ψ. P_os and P_os+g: 2Ψ (reduce-scatter grads, all-gather
updated params), i.e. **no extra communication**. P_os+g+p: 3Ψ (params all-gathered in forward *and*
backward, plus grad reduce-scatter), i.e. 1.5×.
Ring collective time model (α-β): `T = 2(N−1)·α + 2·(N−1)/N · M/β` for all-reduce of M bytes.

## 5. Algorithmic explanation
Each rank r owns shard r of the flattened parameter vector (size Ψ/N_d).
Stage 2 step: forward/backward with full params → reduce-scatter gradients (rank r receives the sum of shard r)
→ rank r runs Adam on its shard only → all-gather updated fp16 params.
Stage 3: params themselves are sharded; before each layer's forward/backward, all-gather that layer's params,
compute, then discard non-owned parts.

## 6. Our implementation architecture (`papers/zero/`, Milestone 5)
- `memory_model.py`: analytical per-stage memory (ANALYTICAL).
- `partitioner.py`: flatten a real (small) PyTorch model's params; compute shard boundaries with padding.
- `collectives.py`: simulated reduce-scatter / all-gather / all-reduce over `multiprocessing` ranks using
  shared memory, counting bytes moved; α-β time model for communication cost.
- `trainer.py`: tiny model (MLP/transformer block) trained with DP baseline and stages 1–3 across N
  processes on CPU; verify **numerical equivalence** of weights after k steps vs. single-process Adam.
- `accounting.py`: actual bytes held per rank (tensor `nbytes` sums), compared to the analytical model.

## 7. Workload design
Synthetic regression/classification data, seeded; model sizes from 10K to ~50M params (fits in 8 GB RAM);
N_d ∈ {1, 2, 4, 8} processes (M1 has 8 cores; beyond 4 performance cores timings degrade, which is fine since memory is the point).

## 8. Evaluation methodology
- Correctness: stage k produces weights equal (within fp tolerance) to the baseline after k steps.
- Memory: measured per-rank state bytes vs. formula, for each stage and N_d.
- Communication: bytes moved per step vs. 2Ψ / 3Ψ prediction.
- Extrapolation: plug paper-scale Ψ and N_d into the validated model.

## 9. Expected metrics
`zero.state_bytes.per_rank` (MEASURED_CPU for our tensors, ANALYTICAL for extrapolations) ·
`zero.comm.bytes_per_step` (SIMULATED) · `zero.comm.time_est` (ANALYTICAL, α-β) ·
`zero.weights.max_abs_diff` (MEASURED_CPU) · paper table values (PAPER_REPORTED).

## 10. Limitations
CPU processes over shared memory are not NCCL over NVLink/InfiniBand; communication *times* are modelled, not measured.
We use fp32 on CPU (fp16 arithmetic on CPU is slow/unsupported in places), so we account bytes as if mixed precision,
and say so. No ZeRO-Offload/Infinity, no activation partitioning (ZeRO-R) beyond analytical treatment.

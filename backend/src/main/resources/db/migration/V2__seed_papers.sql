-- V2: the curated paper catalog. Papers are content, not user input, so they ship as a migration.
-- Implementations are NOT seeded here: they are synced from the worker's GET /v1/modules (M2b).

INSERT INTO papers (slug, short_name, title, authors, venue, year, url, summary, doc_path) VALUES
(
    'paged-attention',
    'PagedAttention',
    'Efficient Memory Management for Large Language Model Serving with PagedAttention',
    ARRAY['Woosuk Kwon', 'Zhuohan Li', 'Siyuan Zhuang', 'Ying Sheng', 'Lianmin Zheng',
          'Cody Hao Yu', 'Joseph E. Gonzalez', 'Hao Zhang', 'Ion Stoica'],
    'SOSP', 2023,
    'https://arxiv.org/abs/2309.06180',
    'LLM serving systems stored each request''s KV cache in one contiguous buffer sized for the '
    'maximum length, wasting memory on reservation and fragmentation and preventing sharing. '
    'PagedAttention splits the KV cache into fixed-size blocks mapped through per-request block '
    'tables, like virtual-memory paging, enabling near-zero waste, copy-on-write sharing across '
    'sequences, and prefix caching. Implemented in vLLM.',
    'docs/research/paged-attention.md'
),
(
    'zero',
    'ZeRO',
    'ZeRO: Memory Optimizations Toward Training Trillion Parameter Models',
    ARRAY['Samyam Rajbhandari', 'Jeff Rasley', 'Olatunji Ruwase', 'Yuxiong He'],
    'SC', 2020,
    'https://arxiv.org/abs/1910.02054',
    'Data parallelism replicates parameters, gradients and optimizer states on every device, so '
    'per-device memory does not shrink as devices are added. ZeRO partitions these model states '
    'across data-parallel ranks in three stages (optimizer states, gradients, parameters), '
    'cutting memory roughly linearly with the number of devices while keeping data-parallel '
    'communication efficiency. Implemented in DeepSpeed.',
    'docs/research/zero.md'
),
(
    'orca',
    'Orca',
    'Orca: A Distributed Serving System for Transformer-Based Generative Models',
    ARRAY['Gyeong-In Yu', 'Joo Seong Jeong', 'Geon-Woo Kim', 'Soojeong Kim', 'Byung-Gon Chun'],
    'OSDI', 2022,
    'https://www.usenix.org/conference/osdi22/presentation/yu',
    'Request-level batching makes finished requests wait for the longest one in their batch and '
    'new arrivals wait for the whole batch to drain. Orca schedules at iteration level: the batch '
    'is re-formed for every decoding step, so requests leave as soon as they finish and new ones '
    'join at the next iteration, with selective batching for operations that cannot be batched '
    'across different sequence lengths.',
    'docs/research/orca.md'
),
(
    'tvm',
    'TVM',
    'TVM: An Automated End-to-End Optimizing Compiler for Deep Learning',
    ARRAY['Tianqi Chen', 'Thierry Moreau', 'Ziheng Jiang', 'Lianmin Zheng', 'Eddie Yan',
          'Haichen Shen', 'Meghan Cowan', 'Leyuan Wang', 'Yuwei Hu', 'Luis Ceze',
          'Carlos Guestrin', 'Arvind Krishnamurthy'],
    'OSDI', 2018,
    'https://arxiv.org/abs/1802.04799',
    'Deep-learning frameworks depend on hand-tuned vendor kernels per operator and device. TVM is '
    'an end-to-end compiler: a graph-level IR with operator fusion, constant folding and memory '
    'planning, a tensor expression language separating what to compute from how to schedule it, '
    'and a learned cost model that searches for fast schedules on each hardware target.',
    'docs/research/tvm.md'
),
(
    'flexgen',
    'FlexGen',
    'FlexGen: High-Throughput Generative Inference of Large Language Models with a Single GPU',
    ARRAY['Ying Sheng', 'Lianmin Zheng', 'Binhang Yuan', 'Zhuohan Li', 'Max Ryabinin',
          'Daniel Y. Fu', 'Zhiqiang Xie', 'Beidi Chen', 'Clark Barrett', 'Joseph E. Gonzalez',
          'Percy Liang', 'Christopher Ré', 'Ion Stoica', 'Ce Zhang'],
    'ICML', 2023,
    'https://arxiv.org/abs/2303.06865',
    'For throughput-oriented batch inference of models far larger than GPU memory, FlexGen '
    'searches a space of offloading policies (how much of the weights, activations and KV cache '
    'live on GPU, CPU or disk) with a cost model and linear program, executes a zig-zag block '
    'schedule that reuses loaded weights across batches, and compresses weights and KV cache to '
    '4 bits.',
    'docs/research/flexgen.md'
);

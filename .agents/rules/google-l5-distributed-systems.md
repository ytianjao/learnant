---
trigger: model_decision
description: Load this rule when teaching, generating dossiers, or conducting Socratic blind tests on Google L5 Distributed Systems modules (G-01 through G-06: Spanner TrueTime, Monarch TSDB, Colossus/GFS, Borg Scheduler, Global Distributed Cache, and Global Denylist/Rate Limiter).
---

# Google L5 Distributed Systems Curriculum & Formulas (`google-l5-distributed-systems.md`)

## 1. Google L5 Assessment Rubric & Anti-Downlevelling Rules
- **First 5-Minute Scoping**: Proactively bound scale (users, QPS, read/write ratio, payload size, retention), consistency vs. availability trade-offs, and latency SLOs (P50/P99/P99.9) before drawing boxes.
- **Avoid Over-Engineering**: Justify every distributed component quantitatively. Never introduce global Paxos/Spanner if regional eventual consistency or single-shard partitioning meets the stated SLO.
- **SRE Reliability Mindset**: Define SLIs, SLOs, Error Budgets, multi-window burn-rate alerts, circuit breakers, exponential backoff with full jitter, load shedding, and graceful degradation.

---

## 2. Module-by-Module Technical Core & Mathematical Invariants

### [G-01] Spanner, TrueTime Bounded Uncertainty ($2\epsilon$ Commit Wait) & Lock-Free Safe Time
- **TrueTime API**: Returns time interval $[t.\text{earliest}, t.\text{latest}]$ where $t.\text{latest} - t.\text{earliest} = 2\epsilon$ ($\epsilon \in [1\text{ ms}, 7\text{ ms}]$, bounded by GPS receivers + atomic rubidium clocks with drift rate $\approx 200\ \mu\text{s/sec}$ between syncs).
- **External Consistency (Linearizability of Transactions) Invariant**: If transaction $T_2$ starts after $T_1$ commits in real absolute time ($t_{\text{abs}}^{\text{start}}(T_2) > t_{\text{abs}}^{\text{commit}}(T_1)$), then Spanner's assigned commit timestamps must satisfy $s_2 > s_1$.
- **Two Rules Enforcing External Consistency**:
  1. **Start Rule**: Coordinator leader assigns commit timestamp $s_i \ge TT.\text{now}().\text{latest}$ after acquiring locks / receiving prepare votes.
  2. **Commit Wait**: Coordinator delays making $T_i$'s data visible (and releasing locks) until $TT.\text{now}().\text{earliest} > s_i$. Because $s_i \ge t_{\text{abs}} + \epsilon$ at assignment and wait ends when $t_{\text{abs}} - \epsilon > s_i$, total mandatory Commit Wait is at least $2\epsilon$ (e.g., $\epsilon = 3\text{ ms} \implies 6\text{ ms}$ wait, overlapped with Paxos replication).
- **Lock-Free Read-Only Transactions ($t_{\text{safe}}$)**:
  $$t_{\text{safe}} = \min\left(t_{\text{safe}}^{\text{Paxos}},\, t_{\text{safe}}^{\text{TM}}\right)$$
  where $t_{\text{safe}}^{\text{Paxos}}$ is the timestamp of the highest applied Paxos write, and $t_{\text{safe}}^{\text{TM}} = \min_i(s_{i,\text{prepare}}) - 1$ across all prepared-but-uncommitted two-phase commit transactions on that Paxos group. If no prepared transactions exist, $t_{\text{safe}}^{\text{TM}} = \infty$, allowing lock-free reads at $t_{\text{read}} \le t_{\text{safe}}$ without blocking writes.
- **Paxos Leader Disjointness**: Leader lease interval $[t_{\text{start}}, s_{\max}]$. A leader cannot abdicate or let a new leader take over until $TT.\text{now}().\text{earliest} > s_{\max}$, where $s_{\max}$ is the maximum timestamp assigned by that leader.

### [G-02] Monarch Planet-Scale In-Memory TSDB, Zonal Leaf Routing & Histogram Aggregation Math
- **Failure Isolation Principle**: Monitoring must never depend on the global network it monitors. Ingestion and storage are strictly **zonal and in-memory** (Zone Leaves + Zone Ingestion Routers), with asynchronous disk logging only for crash recovery.
- **Query Fanout & Pushdown Architecture**: Global Root Mixer $\to$ Zone Mixers $\to$ Range Assigners / Leaves. Queries push filtering, spatial/temporal alignment (interpolator/aligner), and partial aggregations down to Zone Leaves so only compact deltas/summaries cross WAN links.
- **Delta-Encoded Distribution Histograms**: Exponential bucket boundaries $b_k = \alpha \cdot \gamma^k$. Merging $N$ leaves adds bucket counts in $O(B)$ space ($B$ buckets) rather than streaming raw latency samples ($O(M)$ events), bounding WAN bandwidth while preserving P99.9 tail estimation within relative error $(\gamma - 1)$.
- **Graceful Degradation (Partial Results)**: When a zone is partitioned, Zone Mixers return partial evaluations tagged with `completeness_metadata` (missing zones/ranges) rather than failing or blocking the global alerting evaluation loop.

### [G-03] Colossus & GFS: Metadata Separation, Chunk Replication, Reed-Solomon & Checksum Integrity
- **Control/Data Plane Disaggregation**: Clients cache metadata layouts from Curators/Master and stream data directly to D-servers (Chunkservers). Zero data bytes traverse metadata nodes.
- **Evolution from GFS (64 MB chunks, 3x replication) to Colossus**:
  - Smaller chunk/stripe units (`1–8 MB` stripes) for low-latency tail reads + **Reed-Solomon Erasure Coding** (e.g., $\text{RS}(6, 3)$: 6 data shards + 3 parity shards), reducing storage overhead from $3.0\times$ to $1.5\times$ while tolerating 3 simultaneous disk/node failures.
  - **Custodians**: Background storage tier managers handling RAID-like cross-D-server reconstruction, rebalancing, and hot-spot mitigation.
- **End-to-End Checksum Invariant**: Every 64 KB block stores a 32-bit CRC checksum verified in memory before disk write, on every read, and by background scrubbers to detect silent bit-rot (LSEs) on commodity drives.

### [G-04] Borg & Distributed Task Scheduler: Lease Heartbeats, Preemption & Exactly-Once Execution
- **Borgmaster Architecture**: Logically centralized per-cell state (replicated via 5-way Paxos) split into the main controller (handles Borglet heartbeats/leases) and an asynchronous scheduler process operating on a cached snapshot with optimistic concurrency control.
- ** Feasibility & Scoring**: Equivalence classes cache feasibility results across identical task shapes (`(CPU, RAM, disk, constraints)`), reducing scheduling complexity from $O(\text{Tasks} \times \text{Machines})$ to $O(\text{Classes} \times \text{Machines})$. Scoring balances **Worst-Fit** (spreading load for burst headroom) vs. **Best-Fit** (bin-packing to leave whole machines empty for large tasks), hybridized via ** E-PVM / non-linear bucketing**.
- **Preemption Cascades & Priority Bands**: `monitoring > production > batch > best-effort`. Preempting a chain of small tasks to free contiguous resources without completing before the high-priority task lands elsewhere causes **preemption storms**; mitigated via atomic reservation gang-scheduling and graceful termination grace periods (`SIGTERM` $\to$ checkpoint $\to$ `SIGKILL`).
- **Idempotency & Fencing Tokens**: Every task lease assignment increments a monotonic `fencing_token` (epoch). Downstream storage systems reject writes carrying `token < max_seen_token`, preventing zombie split-brain tasks from corrupting state during network partitions.

### [G-05] Global Distributed Cache: Consistent Hashing, Bounded Loads & Stampede Prevention
- **Consistent Hashing with Bounded Loads**: Virtual nodes ($K \approx 100\text{–}200$ per physical shard) ensure key distribution variance $\sigma \approx 1/\sqrt{K}$. To survive hot-key skew, enforce a load cap $(1 + \varepsilon) \cdot \frac{\text{Total Load}}{N}$ per node (typically $\varepsilon = 0.25$), forwarding overflow requests along the ring or salting hot keys across $M$ read replicas (`key#0` .. `key#(M-1)`).
- **Cache Stampede (Thundering Herd) Defense**:
  1. **Request Coalescing (Singleflight / Lease Token)**: On a cache miss, the cache returns a unique `lease_id` to the first reader and tells concurrent readers to wait/backoff (`10–20 ms`) or serve slightly stale data (`stale-while-revalidate`).
  2. **Probabilistic Early Expiration (XFetch)**: Recompute before hard TTL expiry when $\text{now}() - \delta \cdot \beta \cdot \ln(\text{rand}(0,1)) \ge \text{expiry}$, where $\delta$ is recompute latency.
- **Cross-Region Cache Invalidation (McLease / Delete-vs-Update)**: Never blindly overwrite cache on DB update (vulnerable to out-of-order concurrent write races). Use **Invalidation with Lease Tokens** or **CDC log-ordered versioned writes** (`version_id` monotonic compare-and-set).

### [G-06] Global Low-Latency Denylist & Multi-Tier Rate Limiter Architecture
- **Latency Invariant**: Every edge request must be checked in $< 1\text{ ms}$ (P99) with zero synchronous cross-region RPCs on the critical path.
- **Two-Tier Rate Limiting**:
  - **Tier 1 (Edge Local)**: In-memory Token Bucket / Sliding Window Counter per Envoy/edge worker, absorbing burst traffic immediately.
  - **Tier 2 (Regional Quota Coordinator)**: Edge nodes batch consumption deltas every $\Delta t \in [50\text{ ms}, 200\text{ ms}]$ via asynchronous gRPC streams to a sharded regional Redis/in-memory ring, which dynamically adjusts per-edge token allocations (Distributed Deficit Round Robin / Cloud Load Balancing quota allocation).
- **Global Denylist Propagation**: Compact **XOR Filter / Cuckoo Filter** (bits per entry $\approx 9.84\text{–}12\text{ bits}$ at $\text{FPR} \le 0.1\%$) for fast negative lookups at the edge + streaming delta pub/sub push (sub-second global revocation) + exact local LRU cache for verified blocks.
- **Fail-Open vs. Fail-Closed Governance**: Rate limiters default to **fail-open** (using local fallback limits) when the regional quota service degrades to prevent global self-inflicted outages; security denylists use **cryptographically signed local snapshots** with bounded staleness SLOs.

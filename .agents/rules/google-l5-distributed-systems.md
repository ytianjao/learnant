---
trigger: model_decision
description: Load this rule when teaching, generating dossiers, or conducting Socratic blind tests on Google L5 Distributed Systems and Algorithm Mental Blueprints (G-01 through G-06, C-02).
---

# Google L5 Distributed Systems & Algorithm Mental Blueprints (`google-l5-distributed-systems.md`)

## 1. Google L5 Assessment Rubric & Anti-Downlevelling Rules
- **First 5-Minute Scoping**: Proactively bound scale (users, QPS, read/write ratio, payload size, retention), consistency vs. availability trade-offs, and latency SLOs (P50/P99/P99.9) before drawing boxes.
- **Avoid Over-Engineering ("Over-engineering gets you down-levelled")**: Justify every distributed component quantitatively. Never introduce global Paxos/Spanner if regional eventual consistency or single-shard partitioning meets the stated SLO.
- **SRE Reliability Mindset**: Define SLIs, SLOs, Error Budgets, multi-window burn-rate alerts, circuit breakers, exponential backoff with full jitter, load shedding, and graceful degradation.

---

## 2. Module-by-Module Technical Core & Mathematical Invariants

### [G-01] Spanner, TrueTime Bounded Uncertainty ($2\epsilon$ Commit Wait) & Lock-Free Safe Time
- **TrueTime API**: Returns time interval $[t.\text{earliest}, t.\text{latest}]$ where $t.\text{latest} - t.\text{earliest} = 2\epsilon$ ($\epsilon \in [1\text{ ms}, 7\text{ ms}]$, bounded by GPS receivers + atomic rubidium clocks with drift rate $\approx 200\ \mu\text{s/sec}$ between syncs).
- **Spanner Hierarchy & `Movedir`**: `Zone -> Zonemaster -> Location Proxy -> Spanserver`. Data is sharded into **Directories** (contiguous key ranges sharing a prefix, the unit of data locality and placement). `Movedir` moves directories between Paxos groups online using background non-blocking copy + a short atomic two-phase commit metadata swap.
- **External Consistency (Linearizability of Transactions) Invariant**: If transaction $T_2$ starts after $T_1$ commits in real absolute time ($t_{\text{abs}}^{\text{start}}(T_2) > t_{\text{abs}}^{\text{commit}}(T_1)$), then Spanner's assigned commit timestamps must satisfy $s_2 > s_1$.
- **Three Rules Enforcing External Consistency**:
  1. **Start Rule**: Coordinator leader assigns commit timestamp $s_i \ge TT.\text{now}().\text{latest}$.
  2. **Commit Wait ($2\epsilon$)**: Coordinator delays making $T_i$'s data visible (and releasing locks) until $TT.\text{now}().\text{earliest} > s_i$.
  3. **Paxos Leader Disjointness ($s_{\max}$)**: Each Paxos leader tracks the maximum timestamp $s_{\max}$ it has assigned; before abdicating or releasing its lease, it must wait until $TT.\text{now}().\text{earliest} > s_{\max}$ so subsequent leaders strictly assign higher timestamps.
- **Lock-Free Read-Only Transactions ($t_{\text{safe}}$)**:
  $$t_{\text{safe}} = \min\left(t_{\text{safe}}^{\text{Paxos}},\, t_{\text{safe}}^{\text{TM}}\right), \quad t_{\text{safe}}^{\text{TM}} = \min_i(s_{i,\text{prepare}}) - 1$$

### [G-02] Monarch Planet-Scale In-Memory TSDB (Evolution from Borgmon)
- **Why Borgmon Failed at Planet Scale**: Untyped text rules, lack of native `Distribution` histogram quantile types, and manual per-team sharding cascades.
- **Monarch Three-Tier Architecture**:
  - **Zone-Local In-Memory Leaves + Global Spanner Schema/Config**: Monitoring never depends on global WAN availability; ingestion routers route metrics by `Target Location` directly to local Zone Leaves with ingestion-path pre-aggregation.
  - **Query Pushdown & Bucketing Math**: Root/Zone Mixers push filtering, temporal alignment, and spatial aggregation down to Leaves; `Distribution` histograms use exponential buckets $b_k = \alpha \cdot \gamma^k$ merged in $O(B)$ space to compute accurate global P99 latencies without raw sample transport.

### [G-03] Colossus & GFS: Metadata Separation, Reed-Solomon Erasure Coding & Checksums
- **GFS to Colossus Evolution**: Control/data separation (`Curators` + `Custodians` + `D-Servers`), shrinking chunk/stripe sizes for interactive latency, replacing $3\times$ replication with **Reed-Solomon Erasure Coding** (e.g., $\text{RS}(6,3) \implies 1.5\times$ storage overhead), Master namespace sharding in Spanner/Bigtable, and 32-bit CRC checksums per 64 KB block with background scrubbing.

### [G-04] Borg & Distributed Task Scheduler: Lease Heartbeats, Preemption & Fencing Tokens
- **Equivalence-Class Feasibility Caching**: Reduces scheduling from $O(\text{Tasks} \times \text{Machines})$ to $O(\text{Classes} \times \text{Machines})$.
- **Score Hybridization (E-PVM)**: Balances Worst-Fit (burst headroom) and Best-Fit (fragmentation avoidance).
- **Preemption Cascades & Fencing Tokens**: Priority bands (`monitoring > production > batch > best-effort`), atomic gang-reservation to prevent preemption storms, and monotonic epoch `fencing_token` validation at storage layers to block zombie tasks.

### [G-05] Global Distributed Cache: Consistent Hashing, Bounded Loads & Stampede Prevention
- **Consistent Hashing with Bounded Loads**: Virtual nodes ($K=200$) + per-shard load cap $(1+\varepsilon)\frac{L}{N}$ + hot-key salting (`key#0..M-1`).
- **Stampede Defense**: Lease tokens (`McLease` / Singleflight request coalescing) + Probabilistic Early Expiration (`XFetch`) + versioned CDC cache invalidation.

### [G-06] Global Low-Latency Denylist & Multi-Tier Rate Limiter Architecture
- **Two-Tier Quota Allocation**: Edge-local Token Bucket ($< 1\text{ ms}$ P99) + asynchronous regional quota delta synchronization every `50–200 ms` + compact **XOR / Cuckoo Filters** (`~10–12 bits/key`) for negative edge lookups.

### [C-02] Google L5 High-Frequency Algorithm & Concurrency Mental Blueprints
- **Meeting Rooms III / Resource Allocation with Delayed Queueing**:
  - **Dual Min-Heap Invariant**: Maintain `available_rooms` (min-heap ordered by `room_id`) and `busy_rooms` (min-heap ordered by `(free_time, room_id)`).
  - For each interval $[s, e)$ sorted by start time: pop all rooms from `busy_rooms` with `free_time <= s` into `available_rooms`. If `available_rooms` is non-empty, pop lowest `room_id` and push `(e, room_id)` to `busy_rooms`; otherwise pop `(earliest_free, room_id)` from `busy_rooms` and push `(earliest_free + (e - s), room_id)` to `busy_rooms`. Complexity: $O(N \log K)$.
- **Car Rental / Capacity Sweep-Line Invariant**:
  - Convert intervals $[s_i, e_i, w_i]$ into event deltas $(s_i, +w_i)$ and $(e_i, -w_i)$ (processing $-w_i$ before $+w_i$ on tie for half-open intervals $[s, e)$), sort in $O(N \log N)$, and verify prefix sum $\sum \Delta w \le C_{\max}$.
- **Number of Closed Islands (Boundary Flood-Fill Elimination)**:
  - Flood-fill all land cells connected to the 4 grid borders first (marking them visited/water) so boundary-touching components are eliminated without per-component boolean flag propagation bugs; then count remaining connected components in a single pass.

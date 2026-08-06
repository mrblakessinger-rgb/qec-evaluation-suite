# QEC Claims & Non-Claims

Living honesty document for the QEC Evaluation Suite. Numbers must match frozen
telemetry under `public/data/`. Do not invent rates.

## Phase C — Matched greedy vs GF(2) GE (depth-1 HaPPY)

Framing: Matched erasure ablation on identical masks. Combinatorial greedy isometric push vs Gaussian elimination over GF(2). Finite depth-1 only. Not a hardware decoder. Pure-pentagon HaPPY has no asymptotic erasure threshold under greedy; shallow depths reflect boundary dominance and [[5,1,3]] patch combinatorics, not a thermodynamic threshold.

Table (from `public/data/happy_ge_ablation_metrics.json`; full sweep in that file):

| p_erase | greedy central / full | GE central / full |
|--------:|----------------------:|------------------:|
| 0.0     | 1.0 / 1.0             | 1.0 / 1.0         |
| 0.3     | 0.664 / 0.664         | 0.304 / 0.241     |

- trials = 1000
- seed = 42

**Non-dominance:** On this model GE is not a superset of greedy. At p=0.3 greedy exceeds GE; greedy_only_wins is substantial. Local ≥3-of-6 push and global GF(2) recovery are different decision rules, not a nested hierarchy.

**Non-claims:** no asymptotic threshold for pure max-rate pentagon under greedy; no GE-dominates-greedy claim; no hardware decoder; no entanglement-wedge volume metric.

## Phase C2 — Matched greedy vs GF(2) GE (depth-2 HaPPY)

Framing: Same matched-ablation discipline as depth-1 on the depth-2 pure {5,4} combinatorial network (n=20, k=16, faces=16 graph-computed). Characterizes how the greedy–GE gap moves with depth. Not a hardware decoder; no asymptotic threshold claim.

Table (from `public/data/happy_ge_ablation_metrics_depth2.json`; full sweep in that file):

| p_erase | greedy central / full | GE central / full | mean faces |
|--------:|----------------------:|------------------:|-----------:|
| 0.0     | 1.0 / 1.0             | 1.0 / 1.0         | 16         |
| 0.3     | 0.59 / 0.5875         | 0.0575 / 0.0325   | 16         |

- trials = 400 (cap)
- seed = 42
- Gate C2-0 @ p=0: both decoders 1.0/1.0 (PASS)

**Non-dominance:** Persists at depth-2. At p=0.3 greedy exceeds GE; greedy_only_wins remains substantial. Do not force GE ≥ greedy.

**Non-claims:** same as Phase C; depth-2 is a finite outer-ring patch, not a closed manifold or thermodynamic threshold.

## Phase C3 — Uniform vs clustered k-matched × greedy vs GE (depth-1)

Framing: Same matched-decoder discipline as Phase C, with k-matched pattern stress (uniform random k-subsets vs contiguous clustered arcs on the n=10 boundary). Finite depth-1 only. Not a threshold study.

Table (from `public/data/happy_ge_pattern_stress.json`; trials=400, seed=42):

| mode      | k | greedy central | GE central | greedy_only (central) |
|-----------|--:|---------------:|-----------:|----------------------:|
| uniform   | 2 | 1.000          | 0.502      | 0.497                 |
| clustered | 2 | 1.000          | 0.505      | 0.495                 |
| uniform   | 4 | 0.273          | 0.020      | 0.270                 |
| clustered | 4 | 1.000          | 0.000      | 1.000                 |
| uniform   | 6 | 0.000          | 0.000      | 0.000                 |
| clustered | 6 | 0.000          | 0.000      | 0.000                 |

- Gate C3-0 @ k=0: both decoders 1.0/1.0 (PASS)

**k=4 highlight:** Under greedy, clustered arcs recover far better than uniform (1.0 vs ~0.27). Under GE both modes are near floor (~0–0.02). Pattern gap is large for greedy and near-zero for GE — k=4 remains special for the combinatorial push, not for this linear GE model.

**Non-claims:** no threshold; no GE-dominates-greedy; not a hardware decoder.

## Phase D — Depth-3 capped scale (matched greedy vs GE)

Optional pure {5,4} depth-3 outer-ring patch under hard caps (faces ≤ 60, n ≤ 100, trials ≤ 200, wall ≤ 45s). **Default depth remains 1.** Graph-computed n=40, k=36, faces=36.

Table (from `public/data/happy_ge_ablation_metrics_depth3.json`; trials=80 ≤ 200, seed=42; full p-grid completed under wall):

| p_erase | greedy central / full | GE central / full |
|--------:|----------------------:|------------------:|
| 0.0     | 1.0 / 1.0             | 1.0 / 1.0         |
| 0.3     | 0.55 / 0.5375         | 0.0 / 0.0         |

Gate D0 @ p=0: PASS. Wall-clock: not tripped for full grid at 80 trials (trials below hard max 200).

**Honest degradation:** At p=0.3 greedy central (0.55) is **lower** than depth-1 (0.664) and depth-2 (0.59). GE is at floor. More qubits ≠ better code — reported, not tuned.

**Non-claims:** no threshold; no GE≥greedy; not hardware; no “scale-up improves recovery” claim.


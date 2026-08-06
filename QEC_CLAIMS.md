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

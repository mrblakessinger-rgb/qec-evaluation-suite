# QEC Evaluation Suite — One Pager

**What:** Finite-size digital evaluation / telemetry for circuit-level and holographic-style QEC.  
**Not:** Hardware, production decoder, or asymptotic threshold paper.

**Claims of record:** [`QEC_CLAIMS.md`](QEC_CLAIMS.md) · Prefer `public/data/*.json` if docs disagree.

## Layers (one line each)

| Layer | Role | Artifacts |
|---|---|---|
| **A Surface** | Stim rotated surface; graphlike DEM; MWPM smoke | `layer_a_surface_smoke.json` |
| **A Floquet** | Period-3 honeycomb; schedule-valid; not graphlike MWPM peer of surface | `layer_a_floquet_smoke.json` |
| **B Geometry** | Educational graph invariants — not circuit-level QEC | `geometry_lab_metrics.json` |
| **C HaPPY** | Depth-1 (n=10, k=6) & capped depth-2 (n=20, k=16); greedy + matched GE | `happy_*.json` |

Layer C framing: *tensor-network model of bulk-boundary encoding with greedy recovery (HaPPY)*; optional matched-sample GF(2) GE ablation.

## Headlines (from frozen JSON, seed=42)

**Matched greedy vs GE** (same masks) — sources `happy_ge_ablation_metrics.json`, `happy_ge_ablation_metrics_depth2.json`:

| Depth | p_erase | Greedy central | GE central |
|------:|--------:|---------------:|-----------:|
| 1 | 0.3 | 0.664 | 0.304 |
| 2 | 0.3 | 0.59 | 0.0575 |

GE is **not** a recovery superset of greedy here; gap **widens** at depth-2 under the linear face-parameter model.

**Pattern stress × GE** (depth-1, k-matched) — source `happy_ge_pattern_stress.json` (400 trials/cell):

| mode | k | Greedy central | GE central |
|---|--:|---------------:|-----------:|
| uniform | 4 | ~0.27 | ~0.02 |
| clustered | 4 | **1.0** | **0.0** |

k=4 special **for greedy** (clustered holds, uniform drops); under GE both near floor. Decoder × pattern, not a universal geometry claim.

## Non-claims (always)

- No asymptotic erasure / QEC threshold for pure-pentagon HaPPY under greedy  
- No “GE ≥ greedy” hierarchy  
- No hardware decoder / AdS–CFT hardware simulation  

## Quickstart

```cmd
git clone https://github.com/mrblakessinger-rgb/qec-evaluation-suite.git
cd qec-evaluation-suite
python -m qec_engine.layer_a_smoke
python -m qec_engine.repo_rollup
```

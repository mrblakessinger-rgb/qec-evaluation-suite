# QEC Evaluation Suite

Finite-size diagnostic tooling for circuit-level and holographic-style quantum error correction.

Digital evaluation / telemetry suite only — not hardware, not a production decoder, not an asymptotic threshold paper.

Layer C framing: tensor-network bulk-boundary encoding with greedy recovery (HaPPY); optional matched-sample GE ablation.

## Layers

- A Surface: Stim rotated surface; dem_graphlike true; clean MWPM baseline smoke. public/data/layer_a_surface_smoke.json
- A Floquet: period-3 honeycomb; schedule-valid; dem_graphlike false; hyperedges ~57%; max degree 10; matcher abort ~7% at p=1e-3; diagnostic_smoke_only. public/data/layer_a_floquet_smoke.json
- C HaPPY: depth-1 n=10 k=6 greedy; depth-2 capped n=20 k=16; GE ablation matched samples (GE below greedy for p>0 on this instance). public/data/happy_*.json

Aggregate: public/data/repository_telemetry_index.json (diagnostic_aggregate_only; asymptotic_threshold_eligible false)

## Quickstart

python -m qec_engine.layer_a_smoke
python -m qec_engine.repo_rollup

## Non-claims

No asymptotic erasure threshold for pure max-rate-style pentagon HaPPY.
No claim Floquet smoke is a graphlike MWPM peer of surface.
No hardware decoder / AdS-CFT simulator.
All rates finite-size under stated parameters. Prefer JSON over this README if they disagree.

## License

Research / portfolio evaluation software. Diagnostic only.

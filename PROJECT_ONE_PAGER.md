# Project: QEC Evaluation Suite — Surface, Floquet & HaPPY Tensor Networks
## Overview
Interactive, client-side suite for circuit-level quantum error correction evaluation and holographic tensor-network recovery experiments. Combines Stim/PyMatching-style memory benchmarking, a geometry exploration lab, and a finite-size HaPPY greedy decoder under boundary erasures — with strict honesty constraints for interview and portfolio use.
## Architecture
| Layer | Component | Function |
|---|---|---|
| **A** | Surface + Floquet memory | Circuit-level baselines: rotated surface code and Floquet honeycomb (XX,YY,ZZ) with telemetry (p_L, latency, Wilson CIs) |
| **B** | Geometry Lab | Educational sandbox: composite unit-cell graphs, invariants, curvature — **not** circuit-level QEC |
| **C** | HaPPY depth-1 network | Combinatorial greedy recovery on a Poincaré depth-1 graph (n=10, k=6), MC telemetry + interactive erase + stress tests |
## Empirical finding (depth-1 greedy, matched k)
| k | Uniform central recovery | Clustered central recovery |
|---|---|---|
| 2 | 1.000 | 1.000 |
| 4 | **0.305** | **1.000** |
| 6 | 0.000 | 0.000 |
Common expectation is that contiguous damage is always worse. On **this** depth-1 pure-pentagon HaPPY graph under the Phase 1/2b greedy rule, matched-count **uniform** holes at k=4 hurt central recovery more than a **single contiguous arc** of length 4.
## Mechanism (decoder-level)
- **Uniform k=4:** Scattered erasures break local support in multiple places; bootstrap (“both endpoints need ≥2 other known legs”) and ≥3-known-leg resolve fail more often → ~30% central recovery.
- **Clustered k=4:** One arc of 4 erased leaves a long intact boundary run; bootstrap can still cascade → 100% central recovery in this trial budget.
- **k=6:** Both modes collapse — too little boundary remains.
## Honesty bound
All HaPPY metrics are finite-size empirical rates under a client-side greedy solver. Pure-pentagon HaPPY has **no asymptotic erasure threshold**. UI copy forbids threshold and AdS/CFT-hardware overclaims. Framing: "Tensor-network model of bulk-boundary encoding with greedy recovery (HaPPY)."
## Interview arc (30 seconds)
"I built a multi-layer QEC evaluation suite: surface/Floquet baselines, a geometry lab, and a HaPPY tensor-network greedy decoder with Monte Carlo telemetry. The interesting result was a matched-count stress test: at four boundary erasures, uniform random holes dropped central recovery to about 30%, while a contiguous four-leg arc stayed at 100%. We didn’t force the intuition — we traced it to the bootstrap rule on the ring. Scattered holes starve neighborhoods globally; one gap leaves an intact anchor. The tool is built so the math engine and UI stay honest about finite-size behavior, not thresholds."
## Resume line
Built a circuit-level QEC evaluation suite (surface + Floquet telemetry) with a HaPPY depth-1 greedy recovery explorer, JSON-driven UI, and matched-count uniform vs clustered erasure stress tests under explicit no-threshold constraints.

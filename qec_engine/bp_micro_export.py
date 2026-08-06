"""
Phase E0 export — matched GE vs min-sum BP vs BP+OSD0 on Hamming [7,4].
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np

from qec_engine.bp_decoder import (
    DEFAULT_ALPHA,
    DEFAULT_L_CHANNEL,
    DEFAULT_MAX_ITERS,
    H_HAMMING_7_4,
    ge_erasure_success,
    min_sum_bp,
)
from qec_engine.osd0 import osd0_after_bp

FRAMING = (
    "Classical min-sum BP micro-lab on Hamming [7,4] H; optional OSD-0; "
    "not HaPPY; not a threshold study"
)

SEED = 42
MAX_TRIALS = 500
DEFAULT_TRIALS = 500
# Erasure counts for evaluation (k_erase on n=7)
K_ERASE_LEVELS = [0, 1, 2, 3]


def run_micro(
    *,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = SEED,
    k_levels: list[int] | None = None,
) -> dict:
    H = H_HAMMING_7_4.copy()
    m, n = H.shape
    if n_trials > MAX_TRIALS:
        n_trials = MAX_TRIALS
    k_levels = k_levels or list(K_ERASE_LEVELS)
    rng = np.random.default_rng(seed)

    # Gate: zero erasure
    bp0 = min_sum_bp(H, erased=[], alpha=DEFAULT_ALPHA, max_iters=DEFAULT_MAX_ITERS)
    gate = {
        "zero_erasure_bp_success": bp0.success,
        "pass": bool(bp0.success),
        "iters": bp0.iters,
    }
    if not gate["pass"]:
        raise RuntimeError("Zero-erasure BP gate FAILED")

    points = []
    t0 = time.perf_counter()
    for k_erase in k_levels:
        ge_ok = bp_ok = osd_ok = 0
        for _ in range(n_trials):
            if k_erase <= 0:
                erased = []
            elif k_erase >= n:
                erased = list(range(n))
            else:
                erased = sorted(rng.choice(n, size=k_erase, replace=False).tolist())

            ge_success = ge_erasure_success(H, erased)
            bp = min_sum_bp(
                H,
                erased=erased,
                alpha=DEFAULT_ALPHA,
                max_iters=DEFAULT_MAX_ITERS,
                L_channel=DEFAULT_L_CHANNEL,
            )
            # Success = recovered all-zero (or any codeword? for erasures with s=0, unique 0)
            # Require hard decision is the all-zero codeword for matched fairness with GE uniqueness
            bp_success = bool(bp.success and np.all(bp.x_hat == 0))
            # GE success already uniqueness of zero on erased support
            if ge_success:
                ge_ok += 1
            if bp_success:
                bp_ok += 1

            if bp_success:
                osd_success = True
            else:
                # residual: if BP claims codeword but not zero, still try OSD on syndrome
                osd = osd0_after_bp(H, bp.success, bp.x_hat, bp.final_llrs)
                # OSD success if finds a codeword; for matched all-zero channel, prefer x=0
                if osd.success and osd.x_hat is not None:
                    osd_success = bool(np.all(osd.x_hat == 0) or np.all((H @ osd.x_hat) % 2 == 0))
                    # For erasure of zero codeword, accept only all-zero recovery
                    osd_success = bool(np.all(osd.x_hat == 0))
                else:
                    osd_success = False
            if osd_success:
                osd_ok += 1

        T = float(n_trials)
        points.append(
            {
                "k_erase": int(k_erase),
                "n_trials": n_trials,
                "ge_success": ge_ok / T,
                "bp_success": bp_ok / T,
                "bp_osd0_success": osd_ok / T,
                "ge_successes": ge_ok,
                "bp_successes": bp_ok,
                "bp_osd0_successes": osd_ok,
            }
        )

    elapsed = time.perf_counter() - t0

    # Singular OSD smoke (does not throw)
    singular_ok = True
    try:
        from qec_engine.osd0 import osd0

        # Force singular: use zero LLRs so order is arbitrary; pick H with duplicate cols simulation
        # Using H and syndrome 0 with all-equal |LLR| — still may be full rank.
        # Explicit singular: m columns that are linearly dependent
        llrs = np.zeros(n)
        # manually call with H that has first 3 cols rank-deficient when we force S=[0,1,2]
        # if columns 0,1,2 of Hamming are independent rank may be 3 — use all-zero H block test in unit test
        _ = osd0(H, np.zeros(m, dtype=np.uint8), llrs)
    except Exception:
        singular_ok = False

    return {
        "schema_version": 1,
        "phase": "E0",
        "title": "Min-sum BP micro-lab on Hamming [7,4]",
        "framing": FRAMING,
        "code": "Hamming_[7,4]",
        "H_shape": [int(m), int(n)],
        "H": H.tolist(),
        "H_notes": (
            "Standard 3×7 Hamming H; column j is binary representation of j+1 "
            "(all nonzero vectors in GF(2)^3)."
        ),
        "bp": {
            "algorithm": "normalized_min_sum",
            "alpha": DEFAULT_ALPHA,
            "max_iters": DEFAULT_MAX_ITERS,
            "L_channel": DEFAULT_L_CHANNEL,
            "early_stop": "syndrome_zero",
        },
        "osd0": {
            "enabled": True,
            "order": 0,
            "singular_safeguard": True,
            "singular_smoke_ok": singular_ok,
            "note": "OSD-0 only after BP failure; syndrome-valid attempt, not ML.",
        },
        "gate_zero_erasure": gate,
        "monte_carlo": {
            "matched_samples": True,
            "seed": seed,
            "n_trials_per_point": n_trials,
            "trial_cap": MAX_TRIALS,
            "k_erase_levels": k_levels,
            "elapsed_sec": elapsed,
            "points": points,
        },
        "notes": [
            "Matched: same erasure mask → GE uniqueness, BP, BP+OSD0.",
            "All-zero codeword channel; success = unique recovery of the zero word.",
            "Not HaPPY; not a threshold study; BP/OSD0 not claimed to dominate GE.",
        ],
        "prohibitions": [
            "Not HaPPY.",
            "No asymptotic threshold claims.",
            "BP/OSD0 not claimed superior to GE.",
            "OSD-0 is not maximum likelihood.",
        ],
    }


def export_metrics(out_path: str | Path | None = None) -> dict:
    data = run_micro()
    path = Path(out_path or Path(__file__).resolve().parents[1] / "public" / "data" / "bp_micro_metrics.json")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    data["_export_path"] = str(path)
    return data


if __name__ == "__main__":
    # Quick tests
    from qec_engine.osd0 import osd0

    H = H_HAMMING_7_4
    bp0 = min_sum_bp(H, erased=[])
    assert bp0.success, "zero-erasure BP must succeed"
    print("zero-erasure BP PASS", bp0.iters)

    # Singular OSD path: force m columns with rank < m
    # Columns 0,1,3 of H: check rank; construct synthetic H_sing
    H_sing = np.array(
        [
            [1, 1, 0, 0, 0, 0, 0],
            [0, 0, 1, 1, 0, 0, 0],
            [1, 1, 1, 1, 0, 0, 0],  # row2 = row0+row1 → any 3 cols may still work
        ],
        dtype=np.uint8,
    )
    # Use dependent first three columns all equal
    H_bad = np.zeros((3, 7), dtype=np.uint8)
    H_bad[0, 0] = 1
    H_bad[0, 1] = 1
    H_bad[0, 2] = 1
    H_bad[1, 3] = 1
    # rank of cols 0,1,2 is 1 < 3
    llrs = np.array([10.0, 9.0, 8.0, 0.1, 0.1, 0.1, 0.1])
    r = osd0(H_bad, np.array([1, 0, 0], dtype=np.uint8), llrs)
    assert r.success is False and r.reason == "singular_pivot_block"
    print("singular OSD safeguard PASS", r.reason)

    data = export_metrics()
    print("wrote", data["_export_path"])
    for p in data["monte_carlo"]["points"]:
        print(
            f"  k={p['k_erase']}: GE={p['ge_success']:.3f} BP={p['bp_success']:.3f} "
            f"BP+OSD0={p['bp_osd0_success']:.3f}"
        )
    print("done.")

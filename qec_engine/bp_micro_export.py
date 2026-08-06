"""
Phase E0.1 / E1 export — matched GE vs BP vs OSD-0/OSD-1 on Hamming [7,4].

Metric meanings (not interchangeable):
  - ge_unique_recoverability: rank(H_E) == |E| (unique solution on erasures)
  - bp_codeword_match: BP hard decision equals true all-zero codeword and H x = 0
  - bp_osd0_syndrome_valid: OSD-0 found any syndrome-valid vector (or BP already ok)
  - bp_osd1_syndrome_valid: OSD-1 list completion found syndrome-valid vector
  - bp_osd1_codeword_match: OSD-1 best candidate equals all-zero true word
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
from qec_engine.osd0 import osd0, osd0_after_bp
from qec_engine.osd1 import osd1_after_bp

FRAMING = (
    "Classical min-sum BP micro-lab on Hamming [7,4] H; OSD-0/OSD-1 list completion; "
    "not HaPPY; not a threshold study. "
    "GE = unique recoverability via rank(H_E); BP = codeword match under this channel; "
    "OSD = syndrome-valid completion (optionally codeword match). Metrics are not interchangeable."
)

SEED = 42
MAX_TRIALS = 500
DEFAULT_TRIALS = 500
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

    bp0 = min_sum_bp(H, erased=[], alpha=DEFAULT_ALPHA, max_iters=DEFAULT_MAX_ITERS)
    gate = {
        "zero_erasure_bp_success": bp0.success,
        "zero_erasure_bp_codeword_match": bool(bp0.success and np.all(bp0.x_hat == 0)),
        "pass": bool(bp0.success and np.all(bp0.x_hat == 0)),
        "iters": bp0.iters,
    }
    if not gate["pass"]:
        raise RuntimeError("Zero-erasure BP gate FAILED")

    # Singular OSD smoke
    singular_ok = True
    try:
        H_bad = np.zeros((3, 7), dtype=np.uint8)
        H_bad[0, 0] = H_bad[0, 1] = H_bad[0, 2] = 1
        H_bad[1, 3] = 1
        r = osd0(H_bad, np.array([1, 0, 0], dtype=np.uint8), np.array([10.0, 9, 8, 0.1, 0.1, 0.1, 0.1]))
        if r.success or r.reason != "singular_pivot_block":
            singular_ok = False
    except Exception:
        singular_ok = False

    points = []
    t0 = time.perf_counter()
    for k_erase in k_levels:
        ge_u = bp_cm = osd0_sv = osd1_sv = osd1_cm = 0
        for _ in range(n_trials):
            if k_erase <= 0:
                erased: list[int] = []
            elif k_erase >= n:
                erased = list(range(n))
            else:
                erased = sorted(rng.choice(n, size=k_erase, replace=False).tolist())

            ge_unique = ge_erasure_success(H, erased)
            bp = min_sum_bp(
                H,
                erased=erased,
                alpha=DEFAULT_ALPHA,
                max_iters=DEFAULT_MAX_ITERS,
                L_channel=DEFAULT_L_CHANNEL,
            )
            bp_codeword_match = bool(bp.success and np.all(bp.x_hat == 0))

            # OSD-0: syndrome-valid (use s=0 pure erasure of zero word)
            if bp_codeword_match:
                o0_sv = True
            else:
                o0 = osd0_after_bp(H, bp.success, bp.x_hat, bp.final_llrs)
                # For pure erasures s should be 0; also try s=0 explicitly
                if not o0.success:
                    o0 = osd0(H, np.zeros(m, dtype=np.uint8), bp.final_llrs)
                o0_sv = bool(o0.success and o0.x_hat is not None)

            o1 = osd1_after_bp(H, bp.success, bp.x_hat, bp.final_llrs)
            o1_sv = bool(o1.success)
            o1_cm = bool(o1.codeword_match_zero)

            if ge_unique:
                ge_u += 1
            if bp_codeword_match:
                bp_cm += 1
            if o0_sv:
                osd0_sv += 1
            if o1_sv:
                osd1_sv += 1
            if o1_cm:
                osd1_cm += 1

        T = float(n_trials)
        points.append(
            {
                "k_erase": int(k_erase),
                "n_trials": n_trials,
                "ge_unique_recoverability": ge_u / T,
                "bp_codeword_match": bp_cm / T,
                "bp_osd0_syndrome_valid": osd0_sv / T,
                "bp_osd1_syndrome_valid": osd1_sv / T,
                "bp_osd1_codeword_match": osd1_cm / T,
                "ge_unique_recoverability_successes": ge_u,
                "bp_codeword_match_successes": bp_cm,
                "bp_osd0_syndrome_valid_successes": osd0_sv,
                "bp_osd1_syndrome_valid_successes": osd1_sv,
                "bp_osd1_codeword_match_successes": osd1_cm,
            }
        )

    elapsed = time.perf_counter() - t0

    return {
        "schema_version": 2,
        "phase": "E0.1+E1",
        "title": "Min-sum BP micro-lab on Hamming [7,4] with OSD-0/OSD-1",
        "framing": FRAMING,
        "metric_definitions": {
            "ge_unique_recoverability": "rank(H_E) == |E| over GF(2); unique erasure solution",
            "bp_codeword_match": "BP hard decision equals true all-zero codeword and syndrome zero",
            "bp_osd0_syndrome_valid": "OSD-0 produced a syndrome-valid vector (list completion)",
            "bp_osd1_syndrome_valid": "OSD-1 produced a syndrome-valid vector",
            "bp_osd1_codeword_match": "OSD-1 best candidate equals all-zero true word",
        },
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
            "note": "OSD-0 syndrome-valid attempt; not ML.",
        },
        "osd1": {
            "enabled": True,
            "order": 1,
            "free_bit_order": "increasing_|LLR|_least_reliable_first",
            "score": "dot(x, llrs) lower better under zero-biased channel",
            "note": "Order-1 list completion; not ML; not a threshold decoder.",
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
            "Matched: same erasure mask → GE uniqueness, BP, OSD-0, OSD-1.",
            "All-zero codeword channel.",
            "Not HaPPY; not a threshold study; metrics not interchangeable.",
        ],
        "prohibitions": [
            "Not maximum-likelihood.",
            "Not HaPPY depth-3.",
            "No asymptotic threshold claims.",
            "OSD-1 is list completion, not a threshold decoder.",
        ],
    }


def export_metrics(out_path: str | Path | None = None) -> dict:
    data = run_micro()
    path = Path(
        out_path
        or Path(__file__).resolve().parents[1]
        / "public"
        / "data"
        / "bp_micro_metrics.json"
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    data["_export_path"] = str(path)
    return data


if __name__ == "__main__":
    from qec_engine.osd0 import osd0

    H = H_HAMMING_7_4
    bp0 = min_sum_bp(H, erased=[])
    assert bp0.success and np.all(bp0.x_hat == 0)
    print("zero-erasure BP PASS")

    H_bad = np.zeros((3, 7), dtype=np.uint8)
    H_bad[0, 0] = H_bad[0, 1] = H_bad[0, 2] = 1
    H_bad[1, 3] = 1
    r = osd0(H_bad, np.array([1, 0, 0], dtype=np.uint8), np.array([10.0, 9, 8, 0.1, 0.1, 0.1, 0.1]))
    assert not r.success and r.reason == "singular_pivot_block"
    print("singular OSD-0 PASS")

    data = export_metrics()
    print("wrote", data["_export_path"])
    keys = list(data["monte_carlo"]["points"][0].keys())
    print("point keys:", keys)
    for p in data["monte_carlo"]["points"]:
        print(
            f"  k={p['k_erase']}: GE_u={p['ge_unique_recoverability']:.3f} "
            f"BP_cm={p['bp_codeword_match']:.3f} "
            f"OSD0_sv={p['bp_osd0_syndrome_valid']:.3f} "
            f"OSD1_sv={p['bp_osd1_syndrome_valid']:.3f} "
            f"OSD1_cm={p['bp_osd1_codeword_match']:.3f}"
        )
    print("done.")

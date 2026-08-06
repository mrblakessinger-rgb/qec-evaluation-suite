"""
Phase C3 — Uniform vs clustered k-matched erasure stress × matched greedy vs GE.
Depth-1 HaPPY only (n=10, k_bulk=6).

Same mask → both decoders. Do not force GE ≥ greedy. No threshold claims.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np

from qec_engine.ge_erasure import build_depth1_linear_model, ge_recover, run_gate_c0
from qec_engine.happy_network import HappyDepth1Network, greedy_recover

K_VALUES = [0, 2, 4, 6, 8, 10]
MODES = ("uniform", "clustered")
DEFAULT_TRIALS = 400
DEFAULT_SEED = 42
FRAMING = (
    "k-matched boundary erasures: uniform random subsets vs contiguous clustered arcs. "
    "Matched greedy vs GF(2) GE on identical masks. Finite depth-1 HaPPY only. "
    "Not a hardware decoder; no asymptotic threshold claim."
)


def sample_uniform_k(n: int, k: int, rng: np.random.Generator) -> list[int]:
    if k <= 0:
        return []
    if k >= n:
        return list(range(n))
    return sorted(rng.choice(n, size=k, replace=False).tolist())


def sample_clustered_k(n: int, k: int, rng: np.random.Generator) -> list[int]:
    if k <= 0:
        return []
    if k >= n:
        return list(range(n))
    start = int(rng.integers(0, n))
    return sorted((start + i) % n for i in range(k))


def sample_mask(mode: str, n: int, k: int, rng: np.random.Generator) -> list[int]:
    if mode == "uniform":
        return sample_uniform_k(n, k, rng)
    if mode == "clustered":
        return sample_clustered_k(n, k, rng)
    raise ValueError(mode)


def run_gate_c3_0(model: dict | None = None) -> dict:
    model = model or build_depth1_linear_model()
    g = run_gate_c0(model, gate_name="C3-0")
    # alias fields for C3 naming
    return {
        "gate": "C3-0",
        "p_erase": 0.0,
        "k": 0,
        "pass": g["pass"],
        "greedy_central": g["greedy_central"],
        "greedy_full": g["greedy_full"],
        "ge_central": g["ge_central"],
        "ge_full": g["ge_full"],
        "n": g["n"],
        "k_bulk": g["k"],
    }


def run_pattern_stress(
    *,
    k_values: list[int] | None = None,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = DEFAULT_SEED,
) -> dict:
    model = build_depth1_linear_model()
    net: HappyDepth1Network = model["net"]
    assert net.n_physical == 10 and net.k_bulk == 6
    n = net.n_physical
    k_values = k_values or list(K_VALUES)
    if n_trials > DEFAULT_TRIALS:
        n_trials = DEFAULT_TRIALS

    gate = run_gate_c3_0(model)
    if not gate["pass"]:
        raise RuntimeError(
            f"Gate C3-0 FAILED: greedy=({gate['greedy_central']},{gate['greedy_full']}) "
            f"GE=({gate['ge_central']},{gate['ge_full']}). Halting."
        )

    rng = np.random.default_rng(seed)
    points = []
    t0 = time.perf_counter()

    for k_erase in k_values:
        for mode in MODES:
            g_c = g_f = e_c = e_f = 0
            both_ok_c = both_ok_f = 0
            greedy_only_c = greedy_only_f = 0
            ge_only_c = ge_only_f = 0
            both_fail_c = both_fail_f = 0

            for _ in range(n_trials):
                erased = sample_mask(mode, n, k_erase, rng)
                gr = greedy_recover(net, erased)
                er = ge_recover(model, erased)
                gc = gr["central_bulk_recovered"]
                gf = gr["full_multibulk_recovered"]
                ec = er["central_bulk_recovered"]
                ef = er["full_multibulk_recovered"]

                if gc:
                    g_c += 1
                if gf:
                    g_f += 1
                if ec:
                    e_c += 1
                if ef:
                    e_f += 1

                # central disagreement
                if gc and ec:
                    both_ok_c += 1
                elif gc and not ec:
                    greedy_only_c += 1
                elif ec and not gc:
                    ge_only_c += 1
                else:
                    both_fail_c += 1
                # full
                if gf and ef:
                    both_ok_f += 1
                elif gf and not ef:
                    greedy_only_f += 1
                elif ef and not gf:
                    ge_only_f += 1
                else:
                    both_fail_f += 1

            T = float(n_trials)
            points.append(
                {
                    "mode": mode,
                    "k": int(k_erase),
                    "n_trials": n_trials,
                    "greedy_central": g_c / T,
                    "greedy_full": g_f / T,
                    "ge_central": e_c / T,
                    "ge_full": e_f / T,
                    "both_ok_central": both_ok_c / T,
                    "greedy_only_central": greedy_only_c / T,
                    "ge_only_central": ge_only_c / T,
                    "both_fail_central": both_fail_c / T,
                    "both_ok_full": both_ok_f / T,
                    "greedy_only_full": greedy_only_f / T,
                    "ge_only_full": ge_only_f / T,
                    "both_fail_full": both_fail_f / T,
                    "n": n,
                    "network_depth": 1,
                    "trials": n_trials,
                    "seed": seed,
                }
            )

    elapsed = time.perf_counter() - t0

    # k=4 highlight: compare uniform/clustered and greedy/GE gaps (empirical only)
    k4 = [p for p in points if p["k"] == 4]
    k4_note = None
    if k4:
        u = next(p for p in k4 if p["mode"] == "uniform")
        c = next(p for p in k4 if p["mode"] == "clustered")
        # "special" if pattern gap large or GE drops hard vs greedy
        gap_u = u["greedy_central"] - u["ge_central"]
        gap_c = c["greedy_central"] - c["ge_central"]
        pattern_gap_g = abs(u["greedy_central"] - c["greedy_central"])
        pattern_gap_e = abs(u["ge_central"] - c["ge_central"])
        k4_note = {
            "k": 4,
            "uniform_greedy_central": u["greedy_central"],
            "uniform_ge_central": u["ge_central"],
            "clustered_greedy_central": c["greedy_central"],
            "clustered_ge_central": c["ge_central"],
            "greedy_minus_ge_uniform": gap_u,
            "greedy_minus_ge_clustered": gap_c,
            "pattern_gap_greedy_central": pattern_gap_g,
            "pattern_gap_ge_central": pattern_gap_e,
            "greedy_only_uniform": u["greedy_only_central"],
            "greedy_only_clustered": c["greedy_only_central"],
            "note": (
                "k=4 is highlighted as a mid-erasure cell on n=10; "
                "rates are empirical — not a threshold."
            ),
        }

    any_greedy_only = any(
        p["greedy_only_central"] > 0 or p["greedy_only_full"] > 0 for p in points
    )

    return {
        "schema_version": 1,
        "phase": "C3",
        "title": "Depth-1 HaPPY uniform vs clustered k-matched stress × greedy vs GE",
        "framing": FRAMING,
        "network_depth": 1,
        "n": n,
        "k_bulk": net.k_bulk,
        "k_values": list(k_values),
        "modes": list(MODES),
        "gate_c3_0": gate,
        "monte_carlo": {
            "matched_samples": True,
            "n_trials_per_cell": n_trials,
            "trial_cap": DEFAULT_TRIALS,
            "seed": seed,
            "elapsed_sec": elapsed,
            "points": points,
        },
        "k4_highlight": k4_note,
        "dominance": {
            "greedy_only_wins_observed": any_greedy_only,
            "note": (
                "Local ≥3-of-6 push and global GF(2) recovery are different decision "
                "rules — not a nested hierarchy. Do not force GE ≥ greedy."
                if any_greedy_only
                else "No greedy-only wins observed across pattern cells."
            ),
        },
        "notes": [
            "Each trial: one mask (uniform k-subset or contiguous arc) evaluated by both decoders.",
            "Rates are finite-size empirical success probabilities, not thresholds.",
            "Depth-1 only; prior depth-1/2 rate and ablation JSONs are not modified.",
        ],
        "prohibitions": [
            "No asymptotic erasure threshold claims.",
            "Not a hardware decoder.",
            "Do not force GE ≥ greedy.",
            "Do not claim AdS/CFT hardware simulation.",
        ],
    }


def export_pattern_stress(
    out_path: str | Path | None = None,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = DEFAULT_SEED,
) -> dict:
    out = out_path or (
        Path(__file__).resolve().parents[1]
        / "public"
        / "data"
        / "happy_ge_pattern_stress.json"
    )
    data = run_pattern_stress(n_trials=n_trials, seed=seed)
    path = Path(out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    data["_export_path"] = str(path)
    return data


if __name__ == "__main__":
    print("Gate C3-0…", flush=True)
    g = run_gate_c3_0()
    print(json.dumps(g, indent=2), flush=True)
    if not g["pass"]:
        raise SystemExit(2)
    data = export_pattern_stress()
    print("wrote", data["_export_path"], flush=True)
    for p in data["monte_carlo"]["points"]:
        if p["k"] in (2, 4, 6):
            print(
                f"  {p['mode']:10s} k={p['k']}  "
                f"g={p['greedy_central']:.3f}/{p['greedy_full']:.3f}  "
                f"e={p['ge_central']:.3f}/{p['ge_full']:.3f}  "
                f"g_only={p['greedy_only_central']:.3f} ge_only={p['ge_only_central']:.3f}",
                flush=True,
            )
    print("k4_highlight:", json.dumps(data["k4_highlight"], indent=2), flush=True)
    print("done.", flush=True)

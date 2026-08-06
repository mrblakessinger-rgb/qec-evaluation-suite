"""
Phase C — Matched greedy vs GF(2) Gaussian-elimination erasure ablation.
Depth-1 pure {5,4} HaPPY only. Exact arithmetic mod 2.

Model: each perfect-tensor face has 3 free GF(2) parameters; each of its 6 legs
is a fixed linear form of those parameters. Wire identification equates forms on
contracted legs. Non-erased boundary fixes linear observations.

Bulk logical (bulk leg of face f) is recovered iff that linear form is uniquely
determined by the observations (rank / rowspan test on the global parameter system).

Framing: matched erasure ablation only — not a hardware decoder; no asymptotic
threshold claim. Does not modify happy_code_metrics.json.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Iterable

import numpy as np

from qec_engine.happy_network import HappyDepth1Network, greedy_recover

# 6 legs × 3 params (leg = G @ params). Chosen so first 3 legs are free basis.
# Not MDS over GF(2) for every triple (impossible); still a consistent isometry model.
G_LEGS = np.array(
    [
        [1, 0, 0],  # bulk
        [0, 1, 0],  # s0
        [0, 0, 1],  # s1
        [1, 1, 0],  # s2
        [1, 0, 1],  # s3
        [0, 1, 1],  # s4
    ],
    dtype=np.uint8,
)

P_ERASE_SWEEP = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5]
DEFAULT_TRIALS = 1000
DEFAULT_SEED = 42

FRAMING = (
    "Matched erasure ablation: combinatorial greedy vs GF(2) Gaussian elimination "
    "(finite depth-1 HaPPY). Not a hardware decoder; no asymptotic threshold claim."
)


def _ordered_face_legs(net: HappyDepth1Network, f: int) -> list[str]:
    legs = net.face_legs[f]
    bulk = next(L for L in legs if L.endswith("_bulk"))
    spatial = sorted(
        [L for L in legs if not L.endswith("_bulk")],
        key=lambda s: int(s.split("_s")[1]),
    )
    ordered = [bulk, *spatial]
    assert len(ordered) == 6
    return ordered


def build_depth1_linear_model(net: HappyDepth1Network | None = None) -> dict:
    net = net or HappyDepth1Network()
    net.assert_topology()

    face_ids = list(net.face_ids)
    # Global parameter vector: 3 params per face
    n_params = 3 * len(face_ids)
    face_param0 = {f: 3 * i for i, f in enumerate(face_ids)}

    # Map each leg key -> (coeff vector length n_params)
    def leg_coeff(face: int, local_idx: int) -> np.ndarray:
        v = np.zeros(n_params, dtype=np.uint8)
        base = face_param0[face]
        v[base : base + 3] = G_LEGS[local_idx]
        return v

    leg_to_local: dict[str, tuple[int, int]] = {}
    for f in face_ids:
        for li, leg in enumerate(_ordered_face_legs(net, f)):
            leg_to_local[leg] = (f, li)

    # Equality constraints from wire ID: coeff(la) + coeff(lb) = 0
    eq_rows: list[np.ndarray] = []
    for la, lb in net.internal_edges.values():
        fa, ia = leg_to_local[la]
        fb, ib = leg_to_local[lb]
        row = (leg_coeff(fa, ia) + leg_coeff(fb, ib)) % 2
        eq_rows.append(row)

    # Bulk logical rows: bulk leg linear form for each face
    L = np.zeros((len(face_ids), n_params), dtype=np.uint8)
    for i, f in enumerate(face_ids):
        L[i] = leg_coeff(f, 0)  # bulk = local 0

    # Boundary observation map: leg_key -> coeff row
    boundary_coeff = []
    for bk in net.boundary_leg_keys:
        f, li = leg_to_local[bk]
        boundary_coeff.append(leg_coeff(f, li))

    H_eq = (
        np.stack(eq_rows, axis=0)
        if eq_rows
        else np.zeros((0, n_params), dtype=np.uint8)
    )

    return {
        "net": net,
        "face_ids": face_ids,
        "n_params": n_params,
        "face_param0": face_param0,
        "H_eq": H_eq,  # wire equalities
        "L": L,
        "boundary_coeff": boundary_coeff,  # list of rows
        "boundary_leg_keys": list(net.boundary_leg_keys),
        "central_bulk_index": face_ids.index(net.central_face),
        "n_physical": net.n_physical,
        "k_bulk": net.k_bulk,
        "leg_to_local": leg_to_local,
    }


def gf2_rank(A: np.ndarray) -> int:
    if A.size == 0:
        return 0
    M = A.copy().astype(np.uint8) % 2
    rows, cols = M.shape
    rank = 0
    r = 0
    for c in range(cols):
        piv = None
        for i in range(r, rows):
            if M[i, c]:
                piv = i
                break
        if piv is None:
            continue
        if piv != r:
            M[[r, piv]] = M[[piv, r]]
        for i in range(rows):
            if i != r and M[i, c]:
                M[i] ^= M[r]
        r += 1
        rank += 1
        if r >= rows:
            break
    return rank


def in_rowspan(H: np.ndarray, v: np.ndarray) -> bool:
    if int(v.sum()) == 0:
        return True
    if H.size == 0:
        return False
    stacked = np.vstack([H, v.reshape(1, -1)])
    return gf2_rank(stacked) == gf2_rank(H)


def ge_recover(
    model: dict,
    erased_boundary: Iterable[int] | Iterable[str],
) -> dict:
    """
    Known (non-erased) boundary: observation rows added to H (value 0 wlog for
    recoverability). Wire equalities always present.
    Bulk i recovered iff L[i] ∈ rowspan(H_known).
    """
    net: HappyDepth1Network = model["net"]
    erased_keys: set[str] = set()
    for e in erased_boundary:
        if isinstance(e, int):
            erased_keys.add(net.boundary_leg_keys[e])
        else:
            erased_keys.add(str(e))

    rows = [model["H_eq"]]
    obs = []
    for i, bk in enumerate(net.boundary_leg_keys):
        if bk not in erased_keys:
            obs.append(model["boundary_coeff"][i])
    if obs:
        rows.append(np.stack(obs, axis=0))
    H = np.vstack(rows) if rows else np.zeros((0, model["n_params"]), dtype=np.uint8)

    L: np.ndarray = model["L"]
    bulk_ok = [in_rowspan(H, L[i]) for i in range(L.shape[0])]
    central_i = model["central_bulk_index"]

    return {
        "central_bulk_recovered": bool(bulk_ok[central_i]),
        "full_multibulk_recovered": all(bulk_ok),
        "bulk_recovered": bulk_ok,
        "n_known_boundary": len(obs),
        "n_erased": len(erased_keys),
        "H_rank": int(gf2_rank(H)),
    }


def run_gate_c0(model: dict | None = None) -> dict:
    model = model or build_depth1_linear_model()
    g = greedy_recover(model["net"], erased_boundary=[])
    e = ge_recover(model, erased_boundary=[])
    gc = 1.0 if g["central_bulk_recovered"] else 0.0
    gf = 1.0 if g["full_multibulk_recovered"] else 0.0
    ec = 1.0 if e["central_bulk_recovered"] else 0.0
    ef = 1.0 if e["full_multibulk_recovered"] else 0.0
    passed = gc == 1.0 and gf == 1.0 and ec == 1.0 and ef == 1.0
    return {
        "gate": "C0",
        "p_erase": 0.0,
        "pass": passed,
        "greedy_central": gc,
        "greedy_full": gf,
        "ge_central": ec,
        "ge_full": ef,
        "n": model["n_physical"],
        "k": model["k_bulk"],
        "n_params": model["n_params"],
        "H_rank_p0": e.get("H_rank"),
    }


def run_matched_ablation(
    p_values: list[float] | None = None,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = DEFAULT_SEED,
) -> dict:
    model = build_depth1_linear_model()
    net = model["net"]
    p_values = p_values or list(P_ERASE_SWEEP)
    rng = np.random.default_rng(seed)

    gate = run_gate_c0(model)
    if not gate["pass"]:
        raise RuntimeError(
            f"Gate C0 FAILED: greedy=({gate['greedy_central']},{gate['greedy_full']}) "
            f"GE=({gate['ge_central']},{gate['ge_full']}). Halting — no sweep JSON."
        )

    points = []
    t0 = time.perf_counter()
    for p in p_values:
        g_c = g_f = e_c = e_f = 0
        ge_only_c = ge_only_f = 0
        greedy_only_c = greedy_only_f = 0
        for _ in range(n_trials):
            mask = rng.random(net.n_physical) < p
            erased_idx = [i for i, bit in enumerate(mask) if bit]
            gr = greedy_recover(net, erased_idx)
            er = ge_recover(model, erased_idx)
            gc_ok = gr["central_bulk_recovered"]
            gf_ok = gr["full_multibulk_recovered"]
            ec_ok = er["central_bulk_recovered"]
            ef_ok = er["full_multibulk_recovered"]
            if gc_ok:
                g_c += 1
            if gf_ok:
                g_f += 1
            if ec_ok:
                e_c += 1
            if ef_ok:
                e_f += 1
            if ec_ok and not gc_ok:
                ge_only_c += 1
            if ef_ok and not gf_ok:
                ge_only_f += 1
            if gc_ok and not ec_ok:
                greedy_only_c += 1
            if gf_ok and not ef_ok:
                greedy_only_f += 1

        points.append(
            {
                "p_erase": float(p),
                "n_trials": n_trials,
                "greedy_central": g_c / n_trials,
                "greedy_full": g_f / n_trials,
                "ge_central": e_c / n_trials,
                "ge_full": e_f / n_trials,
                "ge_only_wins": ge_only_c / n_trials,
                "ge_only_wins_full": ge_only_f / n_trials,
                "greedy_only_wins_central": greedy_only_c / n_trials,
                "greedy_only_wins_full": greedy_only_f / n_trials,
                "greedy_central_successes": g_c,
                "greedy_full_successes": g_f,
                "ge_central_successes": e_c,
                "ge_full_successes": e_f,
            }
        )
    elapsed = time.perf_counter() - t0

    any_greedy_only = any(
        pt["greedy_only_wins_central"] > 0 or pt["greedy_only_wins_full"] > 0
        for pt in points
    )
    ge_dom_all = all(
        pt["ge_central"] + 1e-15 >= pt["greedy_central"]
        and pt["ge_full"] + 1e-15 >= pt["greedy_full"]
        for pt in points
    )

    return {
        "schema_version": 1,
        "phase": "C",
        "title": "Depth-1 HaPPY matched-sample greedy vs GE erasure recovery",
        "framing": FRAMING,
        "network_depth": 1,
        "n": net.n_physical,
        "k": net.k_bulk,
        "boundary_leg_keys": list(net.boundary_leg_keys),
        "decoders": {
            "greedy": {
                "name": "greedy_isometric_push",
                "rule": "bootstrap + >=3 of 6 legs resolve (Phase 1/2b SSoT)",
            },
            "ge": {
                "name": "gf2_gaussian_elimination",
                "rule": (
                    "face params in GF(2)^3; legs linear forms; wire equalities; "
                    "bulk recovered iff L ∈ rowspan(H_eq ∪ boundary_obs)"
                ),
            },
        },
        "linear_model": {
            "n_params": model["n_params"],
            "params_per_face": 3,
            "H_eq_shape": list(model["H_eq"].shape),
            "L_shape": list(model["L"].shape),
            "G_legs": G_LEGS.tolist(),
            "method": (
                "Isometry face parameters + GF(2) wire identification + "
                "boundary observation rowspan test for bulk logicals"
            ),
        },
        "gate_c0": gate,
        "monte_carlo": {
            "matched_samples": True,
            "p_erase_values": [float(p) for p in p_values],
            "n_trials_per_point": n_trials,
            "seed": seed,
            "elapsed_sec": elapsed,
            "points": points,
        },
        "dominance": {
            "ge_rates_dominate_or_tie_greedy": ge_dom_all,
            "greedy_only_wins_observed": any_greedy_only,
            "note": (
                "If greedy_only_wins_* > 0: combinatorial ≥3 rule is not nested in "
                "this linear isometry model — honest exception."
                if any_greedy_only
                else "No greedy-only wins: GE ties or beats greedy on every rate point."
            ),
        },
        "notes": [
            "Each trial draws one erasure mask; both decoders evaluate that mask.",
            "Rates are finite-size empirical success probabilities, not thresholds.",
            "No asymptotic erasure threshold claims for pure-pentagon HaPPY.",
            "Depth-1 only; erasure channel only (no Pauli noise).",
        ],
        "prohibitions": [
            "No asymptotic erasure threshold claims.",
            "Not a hardware decoder.",
            "Do not claim AdS/CFT hardware simulation.",
        ],
    }


def export_metrics(
    out_path: str | Path,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = DEFAULT_SEED,
) -> dict:
    data = run_matched_ablation(n_trials=n_trials, seed=seed)
    path = Path(out_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return data


if __name__ == "__main__":
    import sys

    out = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parents[1]
        / "public"
        / "data"
        / "happy_ge_ablation_metrics.json"
    )
    print("Gate C0…", flush=True)
    g = run_gate_c0()
    print(json.dumps(g, indent=2), flush=True)
    if not g["pass"]:
        sys.exit(2)
    print(f"Matched MC → {out}", flush=True)
    data = export_metrics(out)
    p03 = next(
        p for p in data["monte_carlo"]["points"] if abs(p["p_erase"] - 0.3) < 1e-9
    )
    print("p=0.3 row:", json.dumps(p03, indent=2), flush=True)
    print("dominance:", json.dumps(data["dominance"], indent=2), flush=True)
    print("done.", flush=True)

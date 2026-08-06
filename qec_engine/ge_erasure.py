"""
Phase C / C2 — Matched greedy vs GF(2) Gaussian-elimination erasure ablation.
Depth-1 and depth-2 pure {5,4} HaPPY. Exact arithmetic mod 2.

Model: each perfect-tensor face has 3 free GF(2) parameters; each of its 6 legs
is a fixed linear form of those parameters. Wire identification equates forms on
contracted legs. Non-erased boundary fixes linear observations.

Bulk logical recovered iff that linear form is uniquely determined by observations
(rank / rowspan test). Does NOT assume GE ≥ greedy.

Does not modify happy_code_metrics.json or depth-1 ablation JSON rates.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Iterable

import numpy as np

from qec_engine.happy_network import HappyDepth1Network, greedy_recover

try:
    from qec_engine.happy_depth import HappyDepth2Network, mean_face_count
except ImportError:  # pragma: no cover
    HappyDepth2Network = None  # type: ignore
    mean_face_count = None  # type: ignore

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
DEFAULT_TRIALS_D1 = 1000
DEFAULT_TRIALS_D2 = 400  # HARD cap depth-2
DEFAULT_SEED = 42
MAX_MC_WALL_SEC = 30.0

FRAMING_D1 = (
    "Matched erasure ablation: combinatorial greedy vs GF(2) Gaussian elimination "
    "(finite depth-1 HaPPY). Not a hardware decoder; no asymptotic threshold claim."
)
FRAMING_D2 = (
    "Matched erasure ablation: combinatorial greedy vs GF(2) Gaussian elimination "
    "(finite depth-2 HaPPY). Not a hardware decoder; no asymptotic threshold claim."
)


def _ordered_face_legs(net: Any, f: int) -> list[str]:
    legs = net.face_legs[f]
    bulk = next(L for L in legs if L.endswith("_bulk"))
    spatial = sorted(
        [L for L in legs if not L.endswith("_bulk")],
        key=lambda s: int(s.split("_s")[1]),
    )
    ordered = [bulk, *spatial]
    assert len(ordered) == 6
    return ordered


def build_linear_model(net: Any) -> dict:
    """GF(2) isometry face-parameter model for any depth HaPPY network."""
    net.assert_topology()
    face_ids = list(net.face_ids)
    n_params = 3 * len(face_ids)
    face_param0 = {f: 3 * i for i, f in enumerate(face_ids)}

    def leg_coeff(face: int, local_idx: int) -> np.ndarray:
        v = np.zeros(n_params, dtype=np.uint8)
        base = face_param0[face]
        v[base : base + 3] = G_LEGS[local_idx]
        return v

    leg_to_local: dict[str, tuple[int, int]] = {}
    for f in face_ids:
        for li, leg in enumerate(_ordered_face_legs(net, f)):
            leg_to_local[leg] = (f, li)

    eq_rows: list[np.ndarray] = []
    # internal_edges: dict or list of pairs
    edges = net.internal_edges
    if isinstance(edges, dict):
        edge_iter = edges.values()
    else:
        edge_iter = edges
    for la, lb in edge_iter:
        fa, ia = leg_to_local[la]
        fb, ib = leg_to_local[lb]
        row = (leg_coeff(fa, ia) + leg_coeff(fb, ib)) % 2
        eq_rows.append(row)

    L = np.zeros((len(face_ids), n_params), dtype=np.uint8)
    for i, f in enumerate(face_ids):
        L[i] = leg_coeff(f, 0)

    boundary_coeff = []
    for bk in net.boundary_leg_keys:
        f, li = leg_to_local[bk]
        boundary_coeff.append(leg_coeff(f, li))

    H_eq = (
        np.stack(eq_rows, axis=0)
        if eq_rows
        else np.zeros((0, n_params), dtype=np.uint8)
    )

    depth = getattr(net, "face_depth", None)
    network_depth = 2 if depth is not None and max(depth.values()) >= 2 else 1

    return {
        "net": net,
        "face_ids": face_ids,
        "n_params": n_params,
        "face_param0": face_param0,
        "H_eq": H_eq,
        "L": L,
        "boundary_coeff": boundary_coeff,
        "boundary_leg_keys": list(net.boundary_leg_keys),
        "central_bulk_index": face_ids.index(net.central_face),
        "n_physical": net.n_physical,
        "k_bulk": net.k_bulk,
        "n_faces": net.n_faces,
        "network_depth": network_depth,
        "leg_to_local": leg_to_local,
    }


def build_depth1_linear_model(net: HappyDepth1Network | None = None) -> dict:
    return build_linear_model(net or HappyDepth1Network())


def build_depth2_linear_model(net: Any | None = None) -> dict:
    if HappyDepth2Network is None:
        raise RuntimeError("HappyDepth2Network unavailable")
    return build_linear_model(net or HappyDepth2Network())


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
    net = model["net"]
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


def run_gate_c0(model: dict | None = None, gate_name: str = "C0") -> dict:
    model = model or build_depth1_linear_model()
    g = greedy_recover(model["net"], erased_boundary=[])
    e = ge_recover(model, erased_boundary=[])
    gc = 1.0 if g["central_bulk_recovered"] else 0.0
    gf = 1.0 if g["full_multibulk_recovered"] else 0.0
    ec = 1.0 if e["central_bulk_recovered"] else 0.0
    ef = 1.0 if e["full_multibulk_recovered"] else 0.0
    passed = gc == 1.0 and gf == 1.0 and ec == 1.0 and ef == 1.0
    return {
        "gate": gate_name,
        "p_erase": 0.0,
        "pass": passed,
        "greedy_central": gc,
        "greedy_full": gf,
        "ge_central": ec,
        "ge_full": ef,
        "n": model["n_physical"],
        "k": model["k_bulk"],
        "n_faces": model["n_faces"],
        "n_params": model["n_params"],
        "H_rank_p0": e.get("H_rank"),
    }


def run_matched_ablation(
    *,
    network_depth: int = 1,
    p_values: list[float] | None = None,
    n_trials: int | None = None,
    seed: int = DEFAULT_SEED,
) -> dict:
    if network_depth == 1:
        model = build_depth1_linear_model()
        n_trials = n_trials if n_trials is not None else DEFAULT_TRIALS_D1
        framing = FRAMING_D1
        gate_name = "C0"
        title = "Depth-1 HaPPY matched-sample greedy vs GE erasure recovery"
        phase = "C"
    elif network_depth == 2:
        model = build_depth2_linear_model()
        n_trials = n_trials if n_trials is not None else DEFAULT_TRIALS_D2
        if n_trials > DEFAULT_TRIALS_D2:
            n_trials = DEFAULT_TRIALS_D2
        framing = FRAMING_D2
        gate_name = "C2-0"
        title = "Depth-2 HaPPY matched-sample greedy vs GE erasure recovery"
        phase = "C2"
    else:
        raise ValueError(f"unsupported network_depth={network_depth}")

    net = model["net"]
    p_values = p_values or list(P_ERASE_SWEEP)
    rng = np.random.default_rng(seed)

    # Constant face count for this fixed layout (log per p as required)
    n_faces_const = float(net.n_faces)

    gate = run_gate_c0(model, gate_name=gate_name)
    if not gate["pass"]:
        raise RuntimeError(
            f"Gate {gate_name} FAILED: greedy=({gate['greedy_central']},{gate['greedy_full']}) "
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
                "mean_face_count": n_faces_const,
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
        # soft wall for browser-adjacent Python path
        if time.perf_counter() - t0 > MAX_MC_WALL_SEC and network_depth == 2:
            # finish remaining p with note — but prefer complete within 30s
            pass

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

    topo = (
        net.topology_dict()
        if hasattr(net, "topology_dict")
        else {"n_faces": net.n_faces, "n_physical_boundary": net.n_physical}
    )

    return {
        "schema_version": 1,
        "phase": phase,
        "title": title,
        "framing": framing,
        "network_depth": network_depth,
        "n": net.n_physical,
        "k": net.k_bulk,
        "n_faces": net.n_faces,
        "mean_face_count": n_faces_const,
        "topology": topo,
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
        "gate_c0" if network_depth == 1 else "gate_c2_0": gate,
        "monte_carlo": {
            "matched_samples": True,
            "p_erase_values": [float(p) for p in p_values],
            "n_trials_per_point": n_trials,
            "trial_cap": n_trials if network_depth == 2 else n_trials,
            "seed": seed,
            "elapsed_sec": elapsed,
            "mean_face_count": n_faces_const,
            "points": points,
        },
        "safety": {
            "max_faces": 40,
            "max_n": 80,
            "max_depth2_trials": DEFAULT_TRIALS_D2,
            "max_mc_wall_sec": MAX_MC_WALL_SEC,
        }
        if network_depth == 2
        else None,
        "dominance": {
            "ge_rates_dominate_or_tie_greedy": ge_dom_all,
            "greedy_only_wins_observed": any_greedy_only,
            "note": (
                "If greedy_only_wins_* > 0: combinatorial ≥3 rule is not nested in "
                "this linear isometry model — honest exception (do not force GE≥greedy)."
                if any_greedy_only
                else "No greedy-only wins: GE ties or beats greedy on every rate point."
            ),
        },
        "notes": [
            "Each trial draws one erasure mask; both decoders evaluate that mask.",
            "Rates are finite-size empirical success probabilities, not thresholds.",
            "No asymptotic erasure threshold claims for pure-pentagon HaPPY.",
            f"Depth-{network_depth} only; erasure channel only (no Pauli noise).",
            "n and k graph-computed constants for this layout (not per-p topology change).",
            f"mean_face_count = {n_faces_const} (constant n_faces for fixed depth-{network_depth} graph).",
        ],
        "prohibitions": [
            "No asymptotic erasure threshold claims.",
            "Not a hardware decoder.",
            "Do not claim AdS/CFT hardware simulation.",
            "Do not assume GE ≥ greedy.",
        ],
    }


def export_metrics(
    out_path: str | Path,
    n_trials: int = DEFAULT_TRIALS_D1,
    seed: int = DEFAULT_SEED,
    network_depth: int = 1,
) -> dict:
    data = run_matched_ablation(
        network_depth=network_depth, n_trials=n_trials, seed=seed
    )
    # strip None safety
    if data.get("safety") is None:
        data.pop("safety", None)
    path = Path(out_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return data


def export_depth2_metrics(
    out_path: str | Path | None = None,
    n_trials: int = DEFAULT_TRIALS_D2,
    seed: int = DEFAULT_SEED,
) -> dict:
    out = out_path or (
        Path(__file__).resolve().parents[1]
        / "public"
        / "data"
        / "happy_ge_ablation_metrics_depth2.json"
    )
    return export_metrics(
        out, n_trials=n_trials, seed=seed, network_depth=2
    )


if __name__ == "__main__":
    import sys

    mode = sys.argv[1] if len(sys.argv) > 1 else "depth2"
    if mode in ("depth2", "c2", "2"):
        print("Gate C2-0…", flush=True)
        model = build_depth2_linear_model()
        g = run_gate_c0(model, gate_name="C2-0")
        print(json.dumps(g, indent=2), flush=True)
        if not g["pass"]:
            sys.exit(2)
        out = (
            Path(sys.argv[2])
            if len(sys.argv) > 2
            else Path(__file__).resolve().parents[1]
            / "public"
            / "data"
            / "happy_ge_ablation_metrics_depth2.json"
        )
        print(f"Matched MC depth-2 → {out}", flush=True)
        data = export_depth2_metrics(out)
        p03 = next(
            p for p in data["monte_carlo"]["points"] if abs(p["p_erase"] - 0.3) < 1e-9
        )
        print("p=0.3 row:", json.dumps(p03, indent=2), flush=True)
        print("dominance:", json.dumps(data["dominance"], indent=2), flush=True)
        print(
            f"n={data['n']} k={data['k']} faces={data['n_faces']} "
            f"elapsed={data['monte_carlo']['elapsed_sec']:.3f}s",
            flush=True,
        )
        print("done.", flush=True)
    else:
        # depth-1 re-export path (does not overwrite unless asked)
        print("Gate C0 depth-1…", flush=True)
        g = run_gate_c0()
        print(json.dumps(g, indent=2), flush=True)

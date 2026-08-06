"""
Phase D — Depth-3 matched greedy vs GE ablation under hard resource caps.

Does not modify depth-1/2 published JSON. Depth-1 remains default in the index.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np

from qec_engine.ge_erasure import build_linear_model, gf2_rank, in_rowspan, run_gate_c0
from qec_engine.happy_depth import (
    MAX_FACES_D,
    MAX_N_D,
    HappyDepth3Network,
    ResourceCapError,
    project_depth3_size,
)
from qec_engine.happy_network import greedy_recover

P_GRID = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5]
MAX_TRIALS = 200
# Practical trial count to finish full p-grid under wall (still ≤ 200)
DEFAULT_TRIALS = 80
MAX_WALL_SEC = 45.0
SEED = 42

FRAMING = (
    "Phase D optional depth-3 pure {5,4} outer-ring patch: matched greedy vs GF(2) GE "
    "under hard resource caps. Finite-size only. Not a hardware decoder; "
    "no asymptotic threshold claim; do not claim more qubits ⇒ better code."
)


def _ge_recover_fast(model: dict, erased_idx: list[int]) -> dict:
    """
    Single H assembly + one RREF-style uniqueness test per bulk via rowspan,
    but batch: determine free set once; test each bulk unit vector.
    Faster path for large k without changing decision rule.
    """
    net = model["net"]
    erased = set(erased_idx)
    rows = [model["H_eq"]]
    obs = []
    for i, bk in enumerate(net.boundary_leg_keys):
        if i not in erased:
            obs.append(model["boundary_coeff"][i])
    if obs:
        rows.append(np.stack(obs, axis=0))
    H = np.vstack(rows)
    L = model["L"]
    # Precompute rank(H) once
    rH = gf2_rank(H)
    bulk_ok = []
    for i in range(L.shape[0]):
        # in_rowspan without re-ranking H each time if we pass rH
        v = L[i]
        if int(v.sum()) == 0:
            bulk_ok.append(True)
            continue
        stacked = np.vstack([H, v.reshape(1, -1)])
        bulk_ok.append(gf2_rank(stacked) == rH)
    ci = model["central_bulk_index"]
    return {
        "central_bulk_recovered": bool(bulk_ok[ci]),
        "full_multibulk_recovered": all(bulk_ok),
        "bulk_recovered": bulk_ok,
    }


def export_depth3_ablation(
    out_path: str | Path | None = None,
    n_trials: int = DEFAULT_TRIALS,
    seed: int = SEED,
) -> dict:
    proj = project_depth3_size()
    caps_hit = {
        "projected_faces": proj["caps_hit"]["faces"],
        "projected_n": proj["caps_hit"]["n"],
        "trials_capped": False,
        "wall_clock": False,
        "memory_refuse": not proj["ok"],
        "p_grid_truncated": False,
    }
    if not proj["ok"]:
        raise ResourceCapError(f"refuse start: {proj}")

    if n_trials > MAX_TRIALS:
        n_trials = MAX_TRIALS
        caps_hit["trials_capped"] = True
    # Always note trial budget ≤ hard max
    if n_trials < MAX_TRIALS:
        caps_hit["trials_below_max"] = True

    net = HappyDepth3Network()
    net.assert_topology()
    model = build_linear_model(net)

    # Gate D0 via fast path
    g0 = greedy_recover(net, [])
    e0 = _ge_recover_fast(model, [])
    gate = {
        "gate": "D0",
        "p_erase": 0.0,
        "pass": (
            g0["central_bulk_recovered"]
            and g0["full_multibulk_recovered"]
            and e0["central_bulk_recovered"]
            and e0["full_multibulk_recovered"]
        ),
        "greedy_central": 1.0 if g0["central_bulk_recovered"] else 0.0,
        "greedy_full": 1.0 if g0["full_multibulk_recovered"] else 0.0,
        "ge_central": 1.0 if e0["central_bulk_recovered"] else 0.0,
        "ge_full": 1.0 if e0["full_multibulk_recovered"] else 0.0,
        "n": net.n_physical,
        "k": net.k_bulk,
        "n_faces": net.n_faces,
    }
    # cross-check with library gate
    gate_lib = run_gate_c0(model, gate_name="D0")
    if not gate["pass"] or not gate_lib["pass"]:
        raise RuntimeError(f"Gate D0 FAILED: {gate} / {gate_lib}")

    rng = np.random.default_rng(seed)
    points = []
    actual_grid: list[float] = []
    t0 = time.perf_counter()

    for p in P_GRID:
        elapsed_so_far = time.perf_counter() - t0
        if elapsed_so_far > MAX_WALL_SEC * 0.92 and actual_grid:
            caps_hit["wall_clock"] = True
            caps_hit["p_grid_truncated"] = True
            break

        g_c = g_f = e_c = e_f = 0
        ge_only_c = greedy_only_c = 0
        trials_done = 0
        for _ in range(n_trials):
            if time.perf_counter() - t0 > MAX_WALL_SEC:
                caps_hit["wall_clock"] = True
                break
            mask = rng.random(net.n_physical) < p
            erased = [i for i, b in enumerate(mask) if b]
            gr = greedy_recover(net, erased)
            er = _ge_recover_fast(model, erased)
            if gr["central_bulk_recovered"]:
                g_c += 1
            if gr["full_multibulk_recovered"]:
                g_f += 1
            if er["central_bulk_recovered"]:
                e_c += 1
            if er["full_multibulk_recovered"]:
                e_f += 1
            if er["central_bulk_recovered"] and not gr["central_bulk_recovered"]:
                ge_only_c += 1
            if gr["central_bulk_recovered"] and not er["central_bulk_recovered"]:
                greedy_only_c += 1
            trials_done += 1

        if trials_done < n_trials:
            caps_hit["wall_clock"] = True
            caps_hit["p_grid_truncated"] = True
            if trials_done == 0:
                break
            # keep partial only if we got enough for a rate estimate
            T = float(trials_done)
        else:
            T = float(n_trials)

        points.append(
            {
                "p_erase": float(p),
                "n_trials": trials_done,
                "mean_face_count": float(net.n_faces),
                "greedy_central": g_c / T,
                "greedy_full": g_f / T,
                "ge_central": e_c / T,
                "ge_full": e_f / T,
                "ge_only_wins": ge_only_c / T,
                "greedy_only_wins_central": greedy_only_c / T,
                "greedy_central_successes": g_c,
                "ge_central_successes": e_c,
            }
        )
        actual_grid.append(float(p))
        if trials_done < n_trials:
            break

    elapsed = time.perf_counter() - t0
    if elapsed > MAX_WALL_SEC:
        caps_hit["wall_clock"] = True

    any_greedy_only = any(pt["greedy_only_wins_central"] > 0 for pt in points)
    p03 = next((pt for pt in points if abs(pt["p_erase"] - 0.3) < 1e-9), None)
    degradation = None
    if p03:
        degradation = {
            "p_erase": 0.3,
            "depth3_greedy_central": p03["greedy_central"],
            "depth3_ge_central": p03["ge_central"],
            "compare_depth1_greedy_central": 0.664,
            "compare_depth2_greedy_central": 0.59,
            "greedy_lower_than_depth1": p03["greedy_central"] < 0.664,
            "greedy_lower_than_depth2": p03["greedy_central"] < 0.59,
            "note": (
                "Depth-3 rates reported as-is. Lower recovery than depth-1/2 is "
                "honest finite-size / model behavior — not tuned away. "
                "More qubits ≠ better code."
            ),
        }

    data = {
        "schema_version": 1,
        "phase": "D",
        "title": "Depth-3 HaPPY matched-sample greedy vs GE (capped scale)",
        "framing": FRAMING,
        "network_depth": 3,
        "n": net.n_physical,
        "k": net.k_bulk,
        "n_faces": net.n_faces,
        "mean_face_count": float(net.n_faces),
        "topology": net.topology_dict(),
        "gate_d0": gate,
        "monte_carlo": {
            "matched_samples": True,
            "p_erase_values_requested": P_GRID,
            "p_erase_values": actual_grid,
            "n_trials_per_point": n_trials,
            "trial_cap": MAX_TRIALS,
            "seed": seed,
            "elapsed_sec": elapsed,
            "wall_cap_sec": MAX_WALL_SEC,
            "points": points,
        },
        "caps": {
            "max_faces": MAX_FACES_D,
            "max_n": MAX_N_D,
            "max_trials": MAX_TRIALS,
            "max_wall_sec": MAX_WALL_SEC,
            "projected": proj,
            "caps_hit": caps_hit,
            "any_cap_tripped": any(
                v for k, v in caps_hit.items() if k != "trials_below_max" and v
            ),
        },
        "degradation_vs_shallower": degradation,
        "dominance": {
            "greedy_only_wins_observed": any_greedy_only,
            "note": (
                "Do not force GE ≥ greedy. Local ≥3-of-6 and linear GE are different rules."
            ),
        },
        "notes": [
            "Optional Phase D scale — default UI depth remains 1.",
            "Graph-computed n,k only; not hardcoded.",
            "No asymptotic threshold; not a hardware decoder; more qubits ≠ better code claim.",
            f"Trial budget {n_trials} ≤ {MAX_TRIALS}; wall ≤ {MAX_WALL_SEC}s.",
        ],
        "prohibitions": [
            "No asymptotic threshold claims.",
            "No GE-dominates-greedy claim.",
            "Not a hardware decoder.",
            "Do not claim more qubits imply a better code.",
        ],
    }

    out = out_path or (
        Path(__file__).resolve().parents[1]
        / "public"
        / "data"
        / "happy_ge_ablation_metrics_depth3.json"
    )
    path = Path(out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    data["_export_path"] = str(path)
    return data


if __name__ == "__main__":
    print("Phase D projection:", json.dumps(project_depth3_size(), indent=2), flush=True)
    print("Gate D0 + MC…", flush=True)
    data = export_depth3_ablation()
    print("wrote", data["_export_path"], flush=True)
    print(
        f"n={data['n']} k={data['k']} faces={data['n_faces']} "
        f"elapsed={data['monte_carlo']['elapsed_sec']:.2f}s "
        f"grid={data['monte_carlo']['p_erase_values']} "
        f"caps_hit={data['caps']['caps_hit']}",
        flush=True,
    )
    print("gate", data["gate_d0"], flush=True)
    for pt in data["monte_carlo"]["points"]:
        if abs(pt["p_erase"] - 0.0) < 1e-9 or abs(pt["p_erase"] - 0.3) < 1e-9:
            print(
                f"  p={pt['p_erase']}: greedy={pt['greedy_central']:.4f}/{pt['greedy_full']:.4f} "
                f"GE={pt['ge_central']:.4f}/{pt['ge_full']:.4f} trials={pt['n_trials']}",
                flush=True,
            )
    print("degradation", data.get("degradation_vs_shallower"), flush=True)
    print("done.", flush=True)

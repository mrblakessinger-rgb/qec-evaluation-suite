"""
Phase 1 — Depth-1 pure {5,4} HaPPY network + greedy isometric push decoder.

Topology (computed, never hardcoded into metrics):
  - Faces: 1 central + 5 outer ring = 6 bulk logicals (k)
  - Spatial legs: 6 faces × 5 = 30 leg ends
  - Internal edges: 5 radial + 5 circumferential = 10 edges → 20 contracted ends
  - Boundary physical legs: n = 30 - 20 = 10

Decoder:
  - Perfect-tensor rule: a cell resolves when ≥3 of its 6 legs are known
    (5 spatial + 1 bulk). On resolve, all 6 legs become known (isometric push).
  - Contracted-wire identification: the two leg-ends of an internal edge are
    the same wire — knowing one end knows both.
  - Contraction bootstrap: an internal edge becomes known when BOTH endpoint
    cells already have ≥2 other known legs (not counting that edge).

Gate P1 HARD STOP: p_erase=0 → central and full multi-bulk recovery rates = 1.0.

Framing: "Tensor-network model of bulk-boundary encoding with greedy recovery
(HaPPY)". No asymptotic erasure threshold claims for pure-pentagon HaPPY.
"""

from __future__ import annotations

import json
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

import numpy as np


@dataclass
class HappyDepth1Network:
    """
    Pure {5,4} depth-1 HaPPY network assembled from perfect tensors.

    All n, k, edge counts are derived from the graph after construction.
    """

    n_faces: int = field(init=False)
    n_internal_edges: int = field(init=False)
    n_boundary_legs: int = field(init=False)
    n_physical: int = field(init=False)  # n
    k_bulk: int = field(init=False)  # k
    face_ids: list[int] = field(init=False)
    face_legs: dict[int, list[str]] = field(init=False)
    internal_edges: dict[int, tuple[str, str]] = field(init=False)
    boundary_leg_keys: list[str] = field(init=False)
    leg_partner: dict[str, str] = field(init=False)  # identification on wires
    central_face: int = 0

    def __post_init__(self) -> None:
        self._build()

    def _build(self) -> None:
        center = 0
        outer = [1, 2, 3, 4, 5]
        self.face_ids = [center, *outer]
        self.face_legs = {f: [] for f in self.face_ids}
        self.internal_edges = {}
        self.boundary_leg_keys = []
        self.leg_partner = {}

        edge_id = 0

        def add_spatial_leg(face: int, local: int) -> str:
            key = f"f{face}_s{local}"
            self.face_legs[face].append(key)
            return key

        def add_bulk_leg(face: int) -> str:
            key = f"f{face}_bulk"
            self.face_legs[face].append(key)
            return key

        def contract(la: str, lb: str) -> None:
            nonlocal edge_id
            self.internal_edges[edge_id] = (la, lb)
            self.leg_partner[la] = lb
            self.leg_partner[lb] = la
            edge_id += 1

        for f in self.face_ids:
            add_bulk_leg(f)

        # Radial: center local i <-> outer (i+1) local 0
        for i in range(5):
            of = outer[i]
            lc = add_spatial_leg(center, i)
            lo = add_spatial_leg(of, 0)
            contract(lc, lo)

        # Circumferential: outer j local 2 <-> outer j+1 local 1
        for i in range(5):
            fa = outer[i]
            fb = outer[(i + 1) % 5]
            la = add_spatial_leg(fa, 2)
            lb = add_spatial_leg(fb, 1)
            contract(la, lb)

        # Boundary: outer local 3,4
        for of in outer:
            for loc in (3, 4):
                self.boundary_leg_keys.append(add_spatial_leg(of, loc))

        for f in self.face_ids:
            if len(self.face_legs[f]) != 6:
                raise RuntimeError(
                    f"face {f} has {len(self.face_legs[f])} legs, expected 6"
                )

        self.n_faces = len(self.face_ids)
        self.n_internal_edges = len(self.internal_edges)
        self.n_boundary_legs = len(self.boundary_leg_keys)
        total_spatial_leg_ends = self.n_faces * 5
        contracted_ends = self.n_internal_edges * 2
        self.n_physical = total_spatial_leg_ends - contracted_ends
        self.k_bulk = self.n_faces

        if self.n_physical != self.n_boundary_legs:
            raise RuntimeError(
                f"n mismatch: formula {self.n_physical} vs boundary list "
                f"{self.n_boundary_legs}"
            )

    def assert_topology(self) -> None:
        assert self.n_faces == 6, self.n_faces
        assert self.n_internal_edges == 10, self.n_internal_edges
        assert self.n_physical == 10, self.n_physical
        assert self.k_bulk == 6, self.k_bulk
        assert self.n_boundary_legs == 10, self.n_boundary_legs
        assert self.n_faces * 5 - 2 * self.n_internal_edges == self.n_physical

    def topology_dict(self) -> dict:
        return {
            "network": "pure_{5,4}_depth1_HaPPY",
            "n_faces": self.n_faces,
            "n_internal_edges": self.n_internal_edges,
            "n_radial_edges": 5,
            "n_circumferential_edges": 5,
            "total_spatial_leg_ends": self.n_faces * 5,
            "contracted_leg_ends": self.n_internal_edges * 2,
            "n_physical_boundary": self.n_physical,
            "k_bulk_logicals": self.k_bulk,
            "central_face": self.central_face,
            "computed_not_hardcoded": True,
        }


def greedy_recover(
    net: HappyDepth1Network,
    erased_boundary: Iterable[str] | Iterable[int],
) -> dict:
    """
    Combinatorial greedy isometric push with contraction bootstrap + wire ID.
    """
    erased_keys: set[str] = set()
    for e in erased_boundary:
        if isinstance(e, int):
            erased_keys.add(net.boundary_leg_keys[e])
        else:
            erased_keys.add(str(e))

    known: set[str] = set()

    def mark_known(leg: str) -> bool:
        """Mark leg (and its contracted partner) known. Return True if new."""
        changed = False
        stack = [leg]
        while stack:
            cur = stack.pop()
            if cur in known:
                continue
            known.add(cur)
            changed = True
            partner = net.leg_partner.get(cur)
            if partner is not None and partner not in known:
                stack.append(partner)
        return changed

    for bk in net.boundary_leg_keys:
        if bk not in erased_keys:
            mark_known(bk)

    resolved: set[int] = set()
    leg_to_face: dict[str, int] = {}
    for f, legs in net.face_legs.items():
        for leg in legs:
            leg_to_face[leg] = f

    edge_legs = list(net.internal_edges.values())

    def face_known_count(f: int) -> int:
        return sum(1 for leg in net.face_legs[f] if leg in known)

    def other_known_on_face(f: int, exclude_leg: str) -> int:
        return sum(1 for leg in net.face_legs[f] if leg != exclude_leg and leg in known)

    max_iters = 64
    for _ in range(max_iters):
        progressed = False

        # Contraction bootstrap
        for la, lb in edge_legs:
            if la in known and lb in known:
                continue
            fa = leg_to_face[la]
            fb = leg_to_face[lb]
            if other_known_on_face(fa, la) >= 2 and other_known_on_face(fb, lb) >= 2:
                if mark_known(la) or mark_known(lb):
                    progressed = True

        # Cell resolve: ≥3 known of 6 → push all
        for f in net.face_ids:
            if f in resolved:
                continue
            if face_known_count(f) >= 3:
                for leg in net.face_legs[f]:
                    if mark_known(leg):
                        progressed = True
                resolved.add(f)
                progressed = True

        if not progressed:
            break

    central_ok = net.central_face in resolved
    # bulk recovered iff the bulk leg is known (equivalent to face resolved for perfect tensor)
    bulk_keys = {f: f"f{f}_bulk" for f in net.face_ids}
    central_bulk = bulk_keys[net.central_face] in known
    full_bulk = all(bulk_keys[f] in known for f in net.face_ids)

    return {
        "resolved_faces": sorted(resolved),
        "central_bulk_recovered": central_ok and central_bulk,
        "full_multibulk_recovered": full_bulk and len(resolved) == net.n_faces,
        "n_resolved": len(resolved),
        "n_known_legs": len(known),
    }


def run_gate_p1(net: HappyDepth1Network | None = None) -> dict:
    net = net or HappyDepth1Network()
    net.assert_topology()
    result = greedy_recover(net, erased_boundary=[])
    central = 1.0 if result["central_bulk_recovered"] else 0.0
    full = 1.0 if result["full_multibulk_recovered"] else 0.0
    passed = central == 1.0 and full == 1.0
    return {
        "gate": "P1",
        "p_erase": 0.0,
        "central_bulk_recovery_rate": central,
        "full_multibulk_recovery_rate": full,
        "pass": passed,
        "detail": result,
        "n": net.n_physical,
        "k": net.k_bulk,
    }


def run_monte_carlo(
    p_values: list[float] | None = None,
    n_trials: int = 1000,
    seed: int = 42,
    net: HappyDepth1Network | None = None,
) -> dict:
    net = net or HappyDepth1Network()
    net.assert_topology()
    p_values = p_values or [0.0, 0.1, 0.2, 0.3, 0.4, 0.5]
    rng = np.random.default_rng(seed)

    gate = run_gate_p1(net)
    if not gate["pass"]:
        raise RuntimeError(
            f"Gate P1 FAILED: central={gate['central_bulk_recovery_rate']}, "
            f"full={gate['full_multibulk_recovery_rate']}. Halting — no sweeps exported."
        )

    points = []
    t0 = time.perf_counter()
    for p in p_values:
        c_ok = 0
        f_ok = 0
        for _ in range(n_trials):
            mask = rng.random(net.n_physical) < p
            erased_idx = [i for i, e in enumerate(mask) if e]
            rec = greedy_recover(net, erased_idx)
            if rec["central_bulk_recovered"]:
                c_ok += 1
            if rec["full_multibulk_recovered"]:
                f_ok += 1
        points.append(
            {
                "p_erase": float(p),
                "n_trials": n_trials,
                "central_bulk_recovery_rate": c_ok / n_trials,
                "full_multibulk_recovery_rate": f_ok / n_trials,
                "central_successes": c_ok,
                "full_successes": f_ok,
            }
        )
    elapsed = time.perf_counter() - t0

    return {
        "schema_version": 1,
        "phase": 1,
        "title": "HaPPY depth-1 pure {5,4} greedy recovery",
        "framing": (
            "Tensor-network model of bulk-boundary encoding with greedy recovery (HaPPY)."
        ),
        "prohibitions": [
            "Do not claim simulation of physical AdS/CFT holographic spacetime in hardware.",
            "Do not claim a 50% asymptotic erasure threshold for pure-pentagon HaPPY "
            "(literature: pure pentagon networks have no asymptotic threshold; rates are empirical).",
        ],
        "decoder": {
            "name": "greedy_isometric_push",
            "cell_resolve_rule": ">=3 of 6 legs known => resolve and push all legs known",
            "contraction_bootstrap": (
                "internal edge known when both sides have >=2 other known legs"
            ),
            "wire_identification": "contracted leg ends share a wire; know one => know both",
        },
        "topology": net.topology_dict(),
        "n": net.n_physical,
        "k": net.k_bulk,
        "gate_p1": {
            "pass": True,
            "p_erase": 0.0,
            "central_bulk_recovery_rate": 1.0,
            "full_multibulk_recovery_rate": 1.0,
        },
        "monte_carlo": {
            "p_erase_values": [float(p) for p in p_values],
            "n_trials_per_point": n_trials,
            "seed": seed,
            "elapsed_sec": elapsed,
            "points": points,
        },
        "notes": [
            "n and k computed from graph: n = 6*5 - 2*10, k = n_faces.",
            "Phase 0 perfect tensor isometry assumed (combinatorial recovery rule).",
            "Rates are finite-size empirical greedy success probabilities, not thresholds.",
        ],
    }


def export_happy_metrics(
    out_path: str | Path = "/workspace/public/data/happy_code_metrics.json",
    **kwargs,
) -> dict:
    payload = run_monte_carlo(**kwargs)
    path = Path(out_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    # strip private
    out = {k: v for k, v in payload.items() if not k.startswith("_")}
    path.write_text(json.dumps(out, indent=2) + "\n")
    payload["_export_path"] = str(path)
    return payload


def main() -> None:
    net = HappyDepth1Network()
    net.assert_topology()
    print(f"topology: n={net.n_physical} k={net.k_bulk} edges={net.n_internal_edges}")
    gate = run_gate_p1(net)
    print(f"Gate P1: pass={gate['pass']} central={gate['central_bulk_recovery_rate']} full={gate['full_multibulk_recovery_rate']}")
    if not gate["pass"]:
        raise SystemExit(1)
    payload = export_happy_metrics()
    pts = payload["monte_carlo"]["points"]
    rates_c = [p["central_bulk_recovery_rate"] for p in pts]
    rates_f = [p["full_multibulk_recovery_rate"] for p in pts]
    print("central rates:", rates_c)
    print("full rates:   ", rates_f)
    print("wrote", payload["_export_path"])


if __name__ == "__main__":
    main()

"""
Depth-2 pure {5,4} HaPPY combinatorial network.

Topology (graph-computed, matches happy_code_metrics_depth2.json):
  - Faces: 1 center + 5 ring-1 + 10 ring-2 = 16 bulk logicals (k)
  - Spatial leg ends: 16 × 5 = 80
  - Internal edges: 30 → 60 contracted ends
  - Boundary physical legs: n = 80 − 60 = 20

Same greedy interface as HappyDepth1Network (face_legs, leg_partner, …).
Caps: max_faces=40, max_n=80 (safety from depth-2 export).
"""

from __future__ import annotations

from dataclasses import dataclass, field


MAX_FACES = 40
MAX_N = 80


@dataclass
class HappyDepth2Network:
    """Pure {5,4} depth-2 HaPPY disk — finite outer-ring patch."""

    n_faces: int = field(init=False)
    n_internal_edges: int = field(init=False)
    n_boundary_legs: int = field(init=False)
    n_physical: int = field(init=False)
    k_bulk: int = field(init=False)
    face_ids: list[int] = field(init=False)
    face_legs: dict[int, list[str]] = field(init=False)
    face_depth: dict[int, int] = field(init=False)
    internal_edges: dict[int, tuple[str, str]] = field(init=False)
    boundary_leg_keys: list[str] = field(init=False)
    leg_partner: dict[str, str] = field(init=False)
    central_face: int = 0

    def __post_init__(self) -> None:
        self._build()

    def _build(self) -> None:
        center = 0
        ring1 = [1, 2, 3, 4, 5]
        # ring2: two children per ring1 face → faces 6..15
        ring2_pairs: list[tuple[int, int]] = []
        next_id = 6
        for _ in ring1:
            ca, cb = next_id, next_id + 1
            ring2_pairs.append((ca, cb))
            next_id += 2

        self.face_ids = [center, *ring1]
        for ca, cb in ring2_pairs:
            self.face_ids.extend([ca, cb])

        self.face_depth = {center: 0}
        for f in ring1:
            self.face_depth[f] = 1
        for ca, cb in ring2_pairs:
            self.face_depth[ca] = 2
            self.face_depth[cb] = 2

        self.face_legs = {f: [] for f in self.face_ids}
        self.internal_edges = {}
        self.boundary_leg_keys = []
        self.leg_partner = {}
        edge_id = 0

        def add_spatial(face: int, local: int) -> str:
            key = f"f{face}_s{local}"
            self.face_legs[face].append(key)
            return key

        def add_bulk(face: int) -> str:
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
            add_bulk(f)

        # --- Depth-1 core: center ↔ ring1 radial + ring1 circumferential ---
        for i, of in enumerate(ring1):
            lc = add_spatial(center, i)
            lo = add_spatial(of, 0)
            contract(lc, lo)

        for i in range(5):
            fa = ring1[i]
            fb = ring1[(i + 1) % 5]
            la = add_spatial(fa, 2)
            lb = add_spatial(fb, 1)
            contract(la, lb)

        # --- Depth-2: each ring1 face grows two children on former boundary ---
        # ring1 face locals after s0,s1,s2: s3→child_a, s4→child_b
        for i, parent in enumerate(ring1):
            ca, cb = ring2_pairs[i]
            # parent → children (radial)
            lp3 = add_spatial(parent, 3)
            lp4 = add_spatial(parent, 4)
            ca0 = add_spatial(ca, 0)
            cb0 = add_spatial(cb, 0)
            contract(lp3, ca0)
            contract(lp4, cb0)
            # siblings ca ↔ cb
            ca2 = add_spatial(ca, 2)
            cb1 = add_spatial(cb, 1)
            contract(ca2, cb1)

        # Outer circumferential: cb of i ↔ ca of i+1
        for i in range(5):
            _ca_i, cb_i = ring2_pairs[i]
            ca_n, _cb_n = ring2_pairs[(i + 1) % 5]
            lb = add_spatial(cb_i, 2)
            la = add_spatial(ca_n, 1)
            contract(lb, la)

        # Boundary: each ring2 face free locals 3,4
        for ca, cb in ring2_pairs:
            for face in (ca, cb):
                for loc in (3, 4):
                    self.boundary_leg_keys.append(add_spatial(face, loc))

        for f in self.face_ids:
            if len(self.face_legs[f]) != 6:
                raise RuntimeError(
                    f"face {f} has {len(self.face_legs[f])} legs, expected 6"
                )

        self.n_faces = len(self.face_ids)
        self.n_internal_edges = len(self.internal_edges)
        self.n_boundary_legs = len(self.boundary_leg_keys)
        total_spatial = self.n_faces * 5
        contracted = self.n_internal_edges * 2
        self.n_physical = total_spatial - contracted
        self.k_bulk = self.n_faces

        if self.n_physical != self.n_boundary_legs:
            raise RuntimeError(
                f"n mismatch: formula {self.n_physical} vs boundary "
                f"{self.n_boundary_legs}"
            )
        if self.n_faces > MAX_FACES or self.n_physical > MAX_N:
            raise RuntimeError(
                f"depth-2 caps exceeded: faces={self.n_faces} n={self.n_physical}"
            )

    def assert_topology(self) -> None:
        assert self.n_faces == 16, self.n_faces
        assert self.n_internal_edges == 30, self.n_internal_edges
        assert self.n_physical == 20, self.n_physical
        assert self.k_bulk == 16, self.k_bulk
        assert self.n_boundary_legs == 20, self.n_boundary_legs
        hist = {0: 0, 1: 0, 2: 0}
        for f, d in self.face_depth.items():
            hist[d] = hist.get(d, 0) + 1
        assert hist == {0: 1, 1: 5, 2: 10}, hist

    def topology_dict(self) -> dict:
        hist: dict[str, int] = {}
        for d in self.face_depth.values():
            hist[str(d)] = hist.get(str(d), 0) + 1
        return {
            "network": "pure_{5,4}_depth2_HaPPY",
            "network_depth": 2,
            "n_faces": self.n_faces,
            "n_internal_edges": self.n_internal_edges,
            "total_spatial_leg_ends": self.n_faces * 5,
            "contracted_leg_ends": self.n_internal_edges * 2,
            "n_physical_boundary": self.n_physical,
            "k_bulk_logicals": self.k_bulk,
            "central_face": self.central_face,
            "computed_not_hardcoded": True,
            "face_depth_hist": hist,
        }


def mean_face_count(net: HappyDepth2Network) -> float:
    """Constant for fixed depth-2 layout (log per-p as required)."""
    return float(net.n_faces)

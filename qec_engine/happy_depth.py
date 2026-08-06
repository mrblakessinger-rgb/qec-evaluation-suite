"""
Depth-2 / depth-3 pure {5,4} HaPPY combinatorial networks.

Depth-2 (matches happy_code_metrics_depth2.json):
  faces=16, n=20, k=16, edges=30

Depth-3 (Phase D optional scale):
  faces=36, n=40, k=36 (graph-computed) — under Phase D caps
  faces ≤ 60, n ≤ 100

Same greedy interface as HappyDepth1Network.
"""

from __future__ import annotations

from dataclasses import dataclass, field


# Depth-2 historical safety (do not loosen for depth-2 class)
MAX_FACES_D2 = 40
MAX_N_D2 = 80

# Phase D caps
MAX_FACES_D = 60
MAX_N_D = 100
PROJECTED_D3_FACES = 36  # 1+5+10+20
PROJECTED_D3_N = 40


class ResourceCapError(RuntimeError):
    """Soft-fail refusal when projected or realized size exceeds caps."""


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

        for i, parent in enumerate(ring1):
            ca, cb = ring2_pairs[i]
            lp3 = add_spatial(parent, 3)
            lp4 = add_spatial(parent, 4)
            ca0 = add_spatial(ca, 0)
            cb0 = add_spatial(cb, 0)
            contract(lp3, ca0)
            contract(lp4, cb0)
            ca2 = add_spatial(ca, 2)
            cb1 = add_spatial(cb, 1)
            contract(ca2, cb1)

        for i in range(5):
            _ca_i, cb_i = ring2_pairs[i]
            ca_n, _cb_n = ring2_pairs[(i + 1) % 5]
            lb = add_spatial(cb_i, 2)
            la = add_spatial(ca_n, 1)
            contract(lb, la)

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
        if self.n_faces > MAX_FACES_D2 or self.n_physical > MAX_N_D2:
            raise RuntimeError(
                f"depth-2 caps exceeded: faces={self.n_faces} n={self.n_physical}"
            )

    def assert_topology(self) -> None:
        assert self.n_faces == 16, self.n_faces
        assert self.n_internal_edges == 30, self.n_internal_edges
        assert self.n_physical == 20, self.n_physical
        assert self.k_bulk == 16, self.k_bulk
        hist = {0: 0, 1: 0, 2: 0}
        for d in self.face_depth.values():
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
    return float(net.n_faces)


def project_depth3_size() -> dict:
    """Refuse before build if projection exceeds Phase D caps."""
    faces = PROJECTED_D3_FACES
    n = PROJECTED_D3_N
    edges = faces * 5 - n  # spatial ends - boundary = 2 * internal ends / wait
    # n = 5*faces - 2*edges => edges = (5*faces - n)/2
    edges = (5 * faces - n) // 2
    caps_hit = {
        "faces": faces > MAX_FACES_D,
        "n": n > MAX_N_D,
    }
    ok = not any(caps_hit.values())
    return {
        "projected_faces": faces,
        "projected_n": n,
        "projected_edges": edges,
        "max_faces": MAX_FACES_D,
        "max_n": MAX_N_D,
        "caps_hit": caps_hit,
        "ok": ok,
    }


@dataclass
class HappyDepth3Network:
    """
    Pure {5,4} depth-3 outer-ring patch — Phase D optional scale.
    Ring-3: two children per ring-2 face (same growth rule as depth-2).
    """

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
    network_depth: int = 3

    def __post_init__(self) -> None:
        proj = project_depth3_size()
        if not proj["ok"]:
            raise ResourceCapError(
                f"Phase D refuse: projected faces={proj['projected_faces']} "
                f"n={proj['projected_n']} exceeds caps faces≤{MAX_FACES_D} n≤{MAX_N_D}"
            )
        self._build()
        if self.n_faces > MAX_FACES_D or self.n_physical > MAX_N_D:
            raise ResourceCapError(
                f"Phase D realized size faces={self.n_faces} n={self.n_physical} "
                f"exceeds caps faces≤{MAX_FACES_D} n≤{MAX_N_D}"
            )

    def _build(self) -> None:
        center = 0
        ring1 = [1, 2, 3, 4, 5]
        next_id = 6
        ring2_pairs: list[tuple[int, int]] = []
        for _ in ring1:
            ring2_pairs.append((next_id, next_id + 1))
            next_id += 2

        # Circumferential order of ring2 faces around the disk
        ring2_order: list[int] = []
        for ca, cb in ring2_pairs:
            ring2_order.extend([ca, cb])

        # ring3: two children per ring2 face
        ring3_pairs: list[tuple[int, int]] = []
        for _ in ring2_order:
            ring3_pairs.append((next_id, next_id + 1))
            next_id += 2

        self.face_ids = [center, *ring1]
        for ca, cb in ring2_pairs:
            self.face_ids.extend([ca, cb])
        for ca, cb in ring3_pairs:
            self.face_ids.extend([ca, cb])

        self.face_depth = {center: 0}
        for f in ring1:
            self.face_depth[f] = 1
        for ca, cb in ring2_pairs:
            self.face_depth[ca] = 2
            self.face_depth[cb] = 2
        for ca, cb in ring3_pairs:
            self.face_depth[ca] = 3
            self.face_depth[cb] = 3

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

        # Depth-1 core
        for i, of in enumerate(ring1):
            contract(add_spatial(center, i), add_spatial(of, 0))
        for i in range(5):
            fa, fb = ring1[i], ring1[(i + 1) % 5]
            contract(add_spatial(fa, 2), add_spatial(fb, 1))

        # Depth-2 growth from ring1
        for i, parent in enumerate(ring1):
            ca, cb = ring2_pairs[i]
            contract(add_spatial(parent, 3), add_spatial(ca, 0))
            contract(add_spatial(parent, 4), add_spatial(cb, 0))
            contract(add_spatial(ca, 2), add_spatial(cb, 1))
        for i in range(5):
            _ca_i, cb_i = ring2_pairs[i]
            ca_n, _ = ring2_pairs[(i + 1) % 5]
            contract(add_spatial(cb_i, 2), add_spatial(ca_n, 1))

        # Depth-3 growth from each ring2 face (in circumferential order)
        for i, parent in enumerate(ring2_order):
            ca, cb = ring3_pairs[i]
            contract(add_spatial(parent, 3), add_spatial(ca, 0))
            contract(add_spatial(parent, 4), add_spatial(cb, 0))
            contract(add_spatial(ca, 2), add_spatial(cb, 1))
        n3 = len(ring3_pairs)
        for i in range(n3):
            _ca_i, cb_i = ring3_pairs[i]
            ca_n, _ = ring3_pairs[(i + 1) % n3]
            contract(add_spatial(cb_i, 2), add_spatial(ca_n, 1))

        # Boundary: ring3 free locals 3,4
        for ca, cb in ring3_pairs:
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
        self.n_physical = self.n_faces * 5 - 2 * self.n_internal_edges
        self.k_bulk = self.n_faces

        if self.n_physical != self.n_boundary_legs:
            raise RuntimeError(
                f"n mismatch: formula {self.n_physical} vs boundary "
                f"{self.n_boundary_legs}"
            )

    def assert_topology(self) -> None:
        assert self.n_faces == 36, self.n_faces
        assert self.n_physical == 40, self.n_physical
        assert self.k_bulk == 36, self.k_bulk
        hist = {0: 0, 1: 0, 2: 0, 3: 0}
        for d in self.face_depth.values():
            hist[d] = hist.get(d, 0) + 1
        assert hist == {0: 1, 1: 5, 2: 10, 3: 20}, hist
        assert self.n_faces <= MAX_FACES_D
        assert self.n_physical <= MAX_N_D

    def topology_dict(self) -> dict:
        hist: dict[str, int] = {}
        for d in self.face_depth.values():
            hist[str(d)] = hist.get(str(d), 0) + 1
        return {
            "network": "pure_{5,4}_depth3_HaPPY",
            "network_depth": 3,
            "n_faces": self.n_faces,
            "n_internal_edges": self.n_internal_edges,
            "total_spatial_leg_ends": self.n_faces * 5,
            "contracted_leg_ends": self.n_internal_edges * 2,
            "n_physical_boundary": self.n_physical,
            "k_bulk_logicals": self.k_bulk,
            "central_face": self.central_face,
            "computed_not_hardcoded": True,
            "face_depth_hist": hist,
            "phase_d_caps": {
                "max_faces": MAX_FACES_D,
                "max_n": MAX_N_D,
            },
        }

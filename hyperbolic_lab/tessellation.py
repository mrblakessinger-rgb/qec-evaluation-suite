"""{5,4} hyperbolic tessellation: pentagonal faces, 4 faces per vertex (deg 4)."""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Any

import numpy as np

from .poincare import (
    clamp_disk,
    face_circumradius_euclid,
    reflect_point_across_edge,
)


def _key(z: complex, tol: float = 1e-7) -> tuple[float, float]:
    return (round(z.real / tol) * tol, round(z.imag / tol) * tol)


def generate_hyperbolic_54(
    depth: int = 3,
    *,
    p: int = 5,
    q: int = 4,
    tol: float = 1e-7,
) -> dict[str, Any]:
    """Grow a face-centered truncated {p,q} tiling in the Poincaré disk.

    depth: number of face-layers from the central face (depth=0 → 1 face).
    Returns vertices (Poincaré coords), edges, faces, degrees, and metadata.

    Boundary truncation: stop after `depth` layers — open disk topology (χ≈1).
    Closed-surface χ<0 is reported separately via combinatorial closed formulas.
    """
    if depth < 0:
        raise ValueError("depth must be >= 0")
    if (p - 2) * (q - 2) <= 4:
        raise ValueError(f"{{{p},{q}}} is not hyperbolic ((p-2)(q-2)={((p-2)*(q-2))} <= 4)")

    rho = face_circumradius_euclid(p, q)

    # Central face vertices on circle |z|=rho
    center0 = 0j
    vcoords = [
        rho * complex(math.cos(2 * math.pi * k / p), math.sin(2 * math.pi * k / p))
        for k in range(p)
    ]

    # vertex_map: key -> id
    vertex_map: dict[tuple[float, float], int] = {}
    positions: list[complex] = []

    def vid(z: complex) -> int:
        z = clamp_disk(z)
        k = _key(z, tol)
        if k not in vertex_map:
            vertex_map[k] = len(positions)
            positions.append(z)
        return vertex_map[k]

    faces: list[list[int]] = []
    face_centers: list[complex] = []
    # edge -> list of face indices (max 2)
    edge_faces: dict[tuple[int, int], list[int]] = defaultdict(list)

    def add_face(vert_ids: list[int], center: complex) -> int | None:
        if len(vert_ids) != p:
            return None
        # normalize rotation so min id first for dedup
        m = min(range(p), key=lambda i: vert_ids[i])
        canon = tuple(vert_ids[m:] + vert_ids[:m])
        # also reverse orientation
        rev = tuple([canon[0]] + list(reversed(canon[1:])))
        for existing in faces:
            em = min(range(p), key=lambda i: existing[i])
            ec = tuple(existing[em:] + existing[:em])
            er = tuple([ec[0]] + list(reversed(ec[1:])))
            if canon == ec or canon == er or rev == ec or rev == er:
                return None
        fi = len(faces)
        faces.append(list(vert_ids))
        face_centers.append(center)
        for i in range(p):
            a, b = vert_ids[i], vert_ids[(i + 1) % p]
            e = (min(a, b), max(a, b))
            edge_faces[e].append(fi)
        return fi

    # Seed central face
    ids0 = [vid(z) for z in vcoords]
    add_face(ids0, center0)

    # BFS expansion by reflecting face centers across edges with only 1 face
    # queue of face indices to expand
    queue = [0]
    layer_of_face = {0: 0}
    head = 0
    while head < len(queue):
        fi = queue[head]
        head += 1
        if layer_of_face[fi] >= depth:
            continue
        fverts = faces[fi]
        c = face_centers[fi]
        for i in range(p):
            u, v = fverts[i], fverts[(i + 1) % p]
            e = (min(u, v), max(u, v))
            if len(edge_faces[e]) >= 2:
                continue
            # Reflect current center across edge (u,v) to get new face center
            zu, zv = positions[u], positions[v]
            c_new = reflect_point_across_edge(c, zu, zv)
            c_new = clamp_disk(c_new)
            # New face vertices: reflect all vertices of current face across edge
            # Actually regular attachment: reflect the whole face
            new_pts = [
                reflect_point_across_edge(positions[vj], zu, zv) for vj in fverts
            ]
            new_ids = [vid(z) for z in new_pts]
            # The reflected face shares edge u-v; ensure order
            new_fi = add_face(new_ids, c_new)
            if new_fi is not None:
                layer_of_face[new_fi] = layer_of_face[fi] + 1
                queue.append(new_fi)

    # Build unique edges
    edges = sorted(edge_faces.keys())
    # degrees
    deg = [0] * len(positions)
    for a, b in edges:
        deg[a] += 1
        deg[b] += 1

    # Interior: deg == q (4) and not on boundary of truncated complex
    # Boundary edges have only 1 face
    boundary_edges = {e for e, fl in edge_faces.items() if len(fl) == 1}
    boundary_verts = set()
    for a, b in boundary_edges:
        boundary_verts.add(a)
        boundary_verts.add(b)
    interior_verts = [i for i in range(len(positions)) if i not in boundary_verts]

    return {
        "schlafli": {"p": p, "q": q},
        "depth": depth,
        "rho_central": rho,
        "n_vertices": len(positions),
        "n_edges": len(edges),
        "n_faces": len(faces),
        "positions_poincare": [
            {"id": i, "x": float(z.real), "y": float(z.imag), "r": float(abs(z))}
            for i, z in enumerate(positions)
        ],
        "edges": [{"u": a, "v": b} for a, b in edges],
        "faces": [{"id": i, "vertex_ids": f} for i, f in enumerate(faces)],
        "degree": deg,
        "boundary_vertex_ids": sorted(boundary_verts),
        "interior_vertex_ids": interior_verts,
        "boundary_edge_count": len(boundary_edges),
        "notes": [
            f"Truncated face-centered {{{p},{q}}} tiling in Poincaré disk, depth={depth}.",
            "Open patch has disk topology (χ≈1); closed χ<0 requires boundary identification.",
            f"Target regular degree q={q}; interior vertices aim for deg={q}.",
        ],
    }

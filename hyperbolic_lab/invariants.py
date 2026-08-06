"""Topological and curvature invariants for {5,4} patches and closed surfaces."""

from __future__ import annotations

import math
from typing import Any


def combinatorial_curvature(degree: int, face_sizes_at_v: list[int]) -> float:
    """Higuchi combinatorial curvature φ(v) = 1 - deg/2 + Σ 1/|f|.

    For regular {5,4}: deg=4, four 5-faces → φ = 1 - 2 + 4/5 = -0.2 < 0.
    """
    return 1.0 - degree / 2.0 + sum(1.0 / s for s in face_sizes_at_v)


def polyhedral_K(face_angles_rad: list[float]) -> float:
    """Discrete Gaussian curvature K(v) = 2π − Σ θ_i."""
    return 2.0 * math.pi - sum(face_angles_rad)


def closed_surface_54_params(n_faces: int) -> dict[str, Any]:
    """Closed orientable {5,4} counting (no boundary).

    Relations: 2E = 5F, 2E = 4V ⇒ V = 5F/4, E = 5F/2.
    Requires F ≡ 0 (mod 4) for integer V.
    χ = V − E + F = −F/4 = −E/10.
    Surface code (qubits on edges): n=E, k = 2g = 2 − χ (homology), rate → 1/10.
    """
    if n_faces % 4 != 0:
        raise ValueError("closed {5,4} requires F multiple of 4 for integer V=5F/4")
    F = n_faces
    E = 5 * F // 2
    V = 5 * F // 4
    chi = V - E + F
    # χ = 2 - 2g for orientable closed surface
    genus = (2 - chi) / 2.0
    k = int(round(2 * genus))  # 2g logicals for surface-code style homology
    n_edge_qubits = E
    n_vertex_qubits = V
    rate_edge = k / n_edge_qubits if n_edge_qubits else 0.0
    rate_vertex = k / n_vertex_qubits if n_vertex_qubits else 0.0
    return {
        "schlafli": {"p": 5, "q": 4},
        "closed": True,
        "n_vertices_V": V,
        "n_edges_E": E,
        "n_faces_F": F,
        "euler_characteristic_chi": chi,
        "genus_g": genus,
        "logical_qubits_k_surface_code": k,
        "physical_qubits_n_edge": n_edge_qubits,
        "physical_qubits_n_vertex": n_vertex_qubits,
        "rate_k_over_n_edge": rate_edge,
        "rate_k_over_n_vertex": rate_vertex,
        "asymptotic_rate_edge": 0.1,
        "asymptotic_rate_vertex": 0.2,
        "notes": [
            "Closed {5,4}: χ = −F/4 = −E/10 < 0 (hyperbolic type).",
            "k = 2g = 2 − χ for surface-code homology (standard counting).",
            "Edge-qubit convention is common for CSS hyperbolic surface codes; rate → 1/10.",
            "Not a Stim circuit — encoding counts only.",
        ],
    }


def patch_invariants(tess: dict[str, Any]) -> dict[str, Any]:
    """Invariants for a truncated open {5,4} Poincaré patch."""
    V = tess["n_vertices"]
    E = tess["n_edges"]
    F = tess["n_faces"]
    chi = V - E + F
    deg = tess["degree"]
    faces = [f["vertex_ids"] for f in tess["faces"]]

    # map vertex -> list of face sizes
    v_faces: dict[int, list[int]] = {i: [] for i in range(V)}
    for f in faces:
        for vid in f:
            v_faces[vid].append(len(f))

    interior = set(tess["interior_vertex_ids"])
    # Combinatorial curvature
    comb = []
    for i in range(V):
        phi = combinatorial_curvature(deg[i], v_faces[i] if v_faces[i] else [5] * deg[i])
        comb.append(
            {
                "vertex_id": i,
                "degree": deg[i],
                "phi_combinatorial": round(phi, 6),
                "is_interior": i in interior,
            }
        )

    # Polyhedral K with flat regular pentagon angles 3π/5 (Euclidean face)
    # 4 faces × 3π/5 = 12π/5 > 2π ⇒ K = 2π − 12π/5 = −2π/5 < 0 at ideal interior
    angle_pent = 3.0 * math.pi / 5.0
    poly_K = []
    for i in range(V):
        n_inc = len(v_faces[i])
        # use number of incident faces for angle sum
        K = polyhedral_K([angle_pent] * n_inc) if n_inc else 2 * math.pi
        poly_K.append(
            {
                "vertex_id": i,
                "incident_faces": n_inc,
                "K_polyhedral": round(K, 6),
                "is_interior": i in interior,
                "class": (
                    "hyperbolic"
                    if K < -0.05
                    else ("flat" if abs(K) <= 0.05 else "spherical")
                ),
            }
        )

    interior_phi = [c["phi_combinatorial"] for c in comb if c["is_interior"]]
    interior_K = [k["K_polyhedral"] for k in poly_K if k["is_interior"]]

    return {
        "topology": "open_disk_patch",
        "n_vertices": V,
        "n_edges": E,
        "n_faces": F,
        "euler_characteristic_chi": chi,
        "mean_degree": round(sum(deg) / V, 4) if V else 0.0,
        "degree_min": min(deg) if deg else 0,
        "degree_max": max(deg) if deg else 0,
        "n_interior": len(interior),
        "n_boundary": V - len(interior),
        "combinatorial_curvature": {
            "vertices": comb,
            "mean_phi_interior": round(sum(interior_phi) / len(interior_phi), 6)
            if interior_phi
            else None,
            "target_regular_phi": -0.2,
            "notes": [
                "φ(v)=1−deg/2+Σ1/|f|; regular {5,4} interior target −0.2 < 0.",
            ],
        },
        "polyhedral_curvature": {
            "vertices": poly_K,
            "mean_K_interior": round(sum(interior_K) / len(interior_K), 6)
            if interior_K
            else None,
            "ideal_interior_K": round(2 * math.pi - 4 * angle_pent, 6),  # −2π/5
            "notes": [
                "K(v)=2π−Σθ with flat regular pentagon angles 3π/5.",
                "Ideal 4-valent interior: K=2π−12π/5=−2π/5 < 0 (hyperbolic type).",
                "Boundary vertices incomplete → do not interpret as bulk curvature.",
            ],
        },
        "notes": [
            "Open truncated patch typically has χ = 1 (disk). χ < 0 needs closed surface.",
            "See closed_surface family for peer-reviewed hyperbolic rate scaling.",
        ],
    }

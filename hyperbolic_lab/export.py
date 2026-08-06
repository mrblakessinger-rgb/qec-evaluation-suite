"""Export Layer C hyperbolic lab metrics JSON."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .invariants import closed_surface_54_params, patch_invariants
from .tessellation import generate_hyperbolic_54


def build_metrics_payload(
    *,
    depth: int = 3,
    closed_face_counts: list[int] | None = None,
) -> dict[str, Any]:
    closed_face_counts = closed_face_counts or [8, 16, 24, 40, 80]
    tess = generate_hyperbolic_54(depth=depth)
    patch = patch_invariants(tess)

    closed_family = []
    for F in closed_face_counts:
        try:
            closed_family.append(closed_surface_54_params(F))
        except ValueError:
            continue

    # Highlight one mid-size closed target
    highlight = closed_surface_54_params(40)  # F=40 → χ=-10, g=6, n_E=100, k=12, rate=0.12

    return {
        "schema_version": 1,
        "layer": "C_hyperbolic_lab",
        "status": "experimental_geometry",
        "label": "Layer C: Hyperbolic Pentagon Code (Peer-Reviewed Geometry)",
        "ui_subtitle": (
            "{5,4} hyperbolic tessellation — geometry & encoding counts, "
            "not a Stim circuit until homology gates pass"
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "schlafli": {"p": 5, "q": 4, "meaning": "pentagon faces; 4 faces per vertex"},
        "references": [
            "Hyperbolic surface codes: Breuckmann & Terhal; Freedman–Meyer–Luo lineage",
            "Schläfli {5,4}: (p-2)(q-2)=6>4 ⇒ hyperbolic",
            "Closed counting: 2E=5F, 2E=4V ⇒ χ=−E/10, rate k/n→1/10 (edge qubits)",
        ],
        "open_patch": {
            "depth": depth,
            "invariants": patch,
            "poincare_disk": {
                "vertices": tess["positions_poincare"],
                "edges": tess["edges"],
                "faces": tess["faces"],
                "boundary_vertex_ids": tess["boundary_vertex_ids"],
                "interior_vertex_ids": tess["interior_vertex_ids"],
            },
            "notes": tess["notes"],
        },
        "closed_surface_family": closed_family,
        "closed_surface_highlight": highlight,
        "curvature_summary": {
            "combinatorial_phi_target": -0.2,
            "polyhedral_K_target": highlight and patch["polyhedral_curvature"]["ideal_interior_K"],
            "mean_phi_interior": patch["combinatorial_curvature"]["mean_phi_interior"],
            "mean_K_interior": patch["polyhedral_curvature"]["mean_K_interior"],
            "negative_curvature": True,
        },
        "encoding_summary": {
            "convention": "edge qubits (CSS surface-code style)",
            "highlight_n": highlight["physical_qubits_n_edge"],
            "highlight_k": highlight["logical_qubits_k_surface_code"],
            "highlight_chi": highlight["euler_characteristic_chi"],
            "highlight_genus": highlight["genus_g"],
            "highlight_rate_k_over_n": highlight["rate_k_over_n_edge"],
            "asymptotic_rate": 0.1,
            "compare_surface_code_rate": "planar/toric surface codes: k/n → 0 as n grows; hyperbolic: k/n → constant > 0",
        },
        "rules": [
            "Layer C geometry is peer-reviewed hyperbolic type {5,4} — not a verified Stim memory yet.",
            "Open Poincaré patch is truncated (disk topology); χ<0 applies to closed surfaces.",
            "No Monte Carlo / DEM until homology generators + circuit gates are specified.",
            "Layer A (surface + Floquet) remains the job-ready QEC engine.",
        ],
    }


def write_metrics_json(
    path: Path | str,
    **kwargs: Any,
) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = build_metrics_payload(**kwargs)
    with path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    return path

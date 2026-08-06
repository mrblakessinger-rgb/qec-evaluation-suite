"""Layer C tests — {5,4} geometry only."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from hyperbolic_lab.export import build_metrics_payload, write_metrics_json
from hyperbolic_lab.invariants import closed_surface_54_params, patch_invariants
from hyperbolic_lab.tessellation import generate_hyperbolic_54


def test_hyperbolic_condition():
    # (5-2)*(4-2)=6 > 4
    tess = generate_hyperbolic_54(depth=1)
    assert tess["schlafli"]["p"] == 5
    assert tess["schlafli"]["q"] == 4
    assert tess["n_faces"] >= 1


def test_growth_with_depth():
    t0 = generate_hyperbolic_54(depth=0)
    t2 = generate_hyperbolic_54(depth=2)
    assert t2["n_faces"] > t0["n_faces"]
    assert t2["n_vertices"] > t0["n_vertices"]


def test_interior_negative_combinatorial_curvature():
    tess = generate_hyperbolic_54(depth=2)
    inv = patch_invariants(tess)
    phi = inv["combinatorial_curvature"]["mean_phi_interior"]
    # If we have true interior verts, φ should be near -0.2
    if inv["n_interior"] > 0 and phi is not None:
        assert phi < 0, f"expected negative combinatorial curvature, got {phi}"


def test_closed_chi_negative_and_rate():
    p = closed_surface_54_params(40)
    assert p["euler_characteristic_chi"] < 0
    assert p["genus_g"] >= 2
    assert abs(p["rate_k_over_n_edge"] - 0.12) < 1e-9 or p["rate_k_over_n_edge"] > 0.05
    assert p["physical_qubits_n_edge"] == 100
    assert p["logical_qubits_k_surface_code"] == 12


def test_closed_family_chi_formula():
    for F in [8, 16, 24, 40]:
        p = closed_surface_54_params(F)
        assert p["euler_characteristic_chi"] == -F // 4
        assert p["n_vertices_V"] == 5 * F // 4
        assert p["n_edges_E"] == 5 * F // 2


def test_export_json(tmp_path):
    out = tmp_path / "hyperbolic_lab_metrics.json"
    write_metrics_json(out, depth=2)
    data = json.loads(out.read_text())
    assert data["layer"] == "C_hyperbolic_lab"
    assert "Hyperbolic Pentagon" in data["label"]
    assert "poincare_disk" in data["open_patch"]
    assert data["closed_surface_highlight"]["euler_characteristic_chi"] < 0
    payload = build_metrics_payload(depth=2)
    assert payload["encoding_summary"]["asymptotic_rate"] == 0.1

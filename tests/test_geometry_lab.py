"""Layer B tests — parametric cell, periodic wrap, curvature."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from geometry_lab.curvature import vertex_gaussian_curvature
from geometry_lab.export import build_metrics_payload, write_metrics_json
from geometry_lab.graph import CompositeGeometryGraph
from geometry_lab.honeycomb_ref import honeycomb_torus_invariants
from geometry_lab.periodic import apply_periodic_identification
from geometry_lab.unit_cell_spec import (
    generate_asymmetric_composite_cell,
    shapes_from_dicts,
)


def test_parametric_cell():
    raw = generate_asymmetric_composite_cell(1.0)
    assert len(raw) == 3
    names = {s["name"] for s in raw}
    assert names == {
        "small_triangle",
        "oblong_triangle",
        "asymmetric_pentagon",
    }
    shapes = shapes_from_dicts(raw)
    g = CompositeGeometryGraph(shapes)
    assert g.graph.number_of_nodes() >= 5
    assert len(g.faces) == 3


def test_open_invariants():
    shapes = shapes_from_dicts(generate_asymmetric_composite_cell())
    inv = CompositeGeometryGraph(shapes).compute_invariants()
    assert inv["face_distribution"]["triangles"] == 2
    assert inv["face_distribution"]["pentagons"] == 1
    assert inv["is_placeholder_geometry"] is True


def test_honeycomb_chi_zero():
    inv = honeycomb_torus_invariants(4)
    assert abs(inv["euler_characteristic_chi"]) < 1e-9
    assert abs(inv["derived_genus"] - 1.0) < 1e-6


def test_periodic_wrap_runs():
    shapes = shapes_from_dicts(generate_asymmetric_composite_cell())
    wrapped = apply_periodic_identification(shapes, tiles=2)
    assert wrapped["vertex_count"] > 0
    assert wrapped["edge_count"] > 0
    assert "euler_characteristic_chi" in wrapped
    assert wrapped["tiles_x"] == 2


def test_curvature_fields():
    shapes = shapes_from_dicts(generate_asymmetric_composite_cell())
    curv = vertex_gaussian_curvature(shapes)
    assert "vertices" in curv and "summary" in curv
    assert len(curv["vertices"]) >= 5
    assert "K" in curv["vertices"][0]
    assert "sum_K_all" in curv["summary"]


def test_export_schema(tmp_path):
    out = tmp_path / "geometry_lab_metrics.json"
    write_metrics_json(out, tiles=2)
    data = json.loads(out.read_text())
    assert data["layer"] == "B_geometry_lab"
    assert data["schema_version"] == 2
    assert "periodic_wrap" in data
    assert "gaussian_curvature" in data
    assert "topology_match_wrapped" in data
    assert "Not Circuit-Level QEC" in data["ui_subtitle"]
    payload = build_metrics_payload(tiles=2)
    assert payload["topology_match"] is False  # open cell

"""CLI: python -m hyperbolic_lab --out public/data/hyperbolic_lab_metrics.json --print"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .export import build_metrics_payload, write_metrics_json


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Layer C {5,4} hyperbolic lab export")
    p.add_argument(
        "--out",
        type=Path,
        default=Path("public/data/hyperbolic_lab_metrics.json"),
    )
    p.add_argument("--depth", type=int, default=3)
    p.add_argument("--print", action="store_true", dest="do_print")
    args = p.parse_args(argv)

    path = write_metrics_json(args.out, depth=args.depth)
    payload = build_metrics_payload(depth=args.depth)
    if args.do_print:
        op = payload["open_patch"]["invariants"]
        h = payload["closed_surface_highlight"]
        print("Layer C: Hyperbolic Pentagon Code (Peer-Reviewed Geometry)")
        print(" ", payload["ui_subtitle"])
        print(
            f"  open patch depth={args.depth}: V={op['n_vertices']} E={op['n_edges']} "
            f"F={op['n_faces']} χ={op['euler_characteristic_chi']}"
        )
        print(
            f"  interior φ̄={op['combinatorial_curvature']['mean_phi_interior']} "
            f"(target −0.2)  K̄={op['polyhedral_curvature']['mean_K_interior']} "
            f"(target {op['polyhedral_curvature']['ideal_interior_K']})"
        )
        print(
            f"  closed highlight F={h['n_faces_F']}: χ={h['euler_characteristic_chi']} "
            f"g={h['genus_g']} n_E={h['physical_qubits_n_edge']} k={h['logical_qubits_k_surface_code']} "
            f"k/n={h['rate_k_over_n_edge']:.4f}"
        )
        print("  wrote:", path)
    print(str(path))
    return 0


if __name__ == "__main__":
    sys.exit(main())

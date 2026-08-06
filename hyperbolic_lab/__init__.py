"""Layer C — {5,4} hyperbolic tessellation lab (peer-reviewed geometry path).

Geometry / topology only. Not a full Stim QEC circuit until homology + gates pass.
"""

from .tessellation import generate_hyperbolic_54
from .invariants import closed_surface_54_params, patch_invariants
from .export import build_metrics_payload, write_metrics_json

__all__ = [
    "generate_hyperbolic_54",
    "closed_surface_54_params",
    "patch_invariants",
    "build_metrics_payload",
    "write_metrics_json",
]

__version__ = "0.1.0"

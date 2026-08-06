"""Poincaré disk utilities for regular {p,q} hyperbolic geometry."""

from __future__ import annotations

import cmath
import math


def face_circumradius_euclid(p: int, q: int) -> float:
    """Euclidean radius (from face center at 0) of vertices of a regular {p,q} face.

    Hyperbolic circumradius R satisfies cosh R = cot(π/p) cot(π/q).
    Poincaré: ρ = tanh(R/2).
    """
    cosh_R = (1.0 / math.tan(math.pi / p)) * (1.0 / math.tan(math.pi / q))
    # cosh R >= 1 for hyperbolic
    cosh_R = max(cosh_R, 1.0 + 1e-12)
    R = math.acosh(cosh_R)
    return math.tanh(R / 2.0)


def mobius_to_zero(a: complex, z: complex) -> complex:
    """Disk automorphism sending a → 0: φ_a(z) = (z-a)/(1-conj(a)z)."""
    return (z - a) / (1.0 - a.conjugate() * z)


def mobius_from_zero(a: complex, w: complex) -> complex:
    """Inverse: φ_a^{-1}(w) = (w+a)/(1+conj(a)w)."""
    return (w + a) / (1.0 + a.conjugate() * w)


def reflect_across_geodesic(z: complex, a: complex, b: complex) -> complex:
    """Reflect z across the geodesic through a and b in the unit disk."""
    # Map a → 0; geodesic through 0 and φ(b) is a diameter (real after rotation)
    w = mobius_to_zero(a, z)
    bb = mobius_to_zero(a, b)
    # Rotate so bb is real-positive
    if abs(bb) < 1e-15:
        # a≈b; return z
        return z
    phase = bb / abs(bb)
    w_rot = w / phase
    # Reflect across real axis
    w_ref = w_rot.conjugate()
    w_back = w_ref * phase
    return mobius_from_zero(a, w_back)


def reflect_point_across_edge(z: complex, u: complex, v: complex) -> complex:
    """Reflect z across geodesic through edge endpoints u, v."""
    return reflect_across_geodesic(z, u, v)


def regular_polygon_vertices(p: int, rho: float, center: complex = 0j, rotation: float = 0.0) -> list[complex]:
    """Vertices of a Euclidean-regular polygon in the disk (used at local frame).

    For the central face, center=0 and vertices lie on |z|=rho.
    For other faces we place by reflection of the central pattern.
    """
    verts = []
    for k in range(p):
        ang = rotation + 2.0 * math.pi * k / p
        verts.append(center + rho * cmath.exp(1j * ang))
    return verts


def clamp_disk(z: complex, eps: float = 1e-9) -> complex:
    r = abs(z)
    if r >= 1.0 - eps:
        z = z * ((1.0 - eps) / r)
    return z

"""
Phase E0 — OSD-0 (order-0 ordered statistics decoding) with singular-matrix safeguard.

Input: H, syndrome, BP LLRs. Sort columns by |LLR| descending; attempt GF(2) GE
on a leading full-rank pivot set of size m. If the selected m-column block is
singular over GF(2), return success=False immediately (no crash).

OSD-0 only as a post-process when BP fails. No higher-order OSD.
Not HaPPY. Not ML. Syndrome-valid attempt only.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass
class OSD0Result:
    x_hat: np.ndarray | None
    success: bool
    reason: str


def _gf2_rank(A: np.ndarray) -> int:
    if A.size == 0:
        return 0
    M = A.copy().astype(np.uint8) % 2
    rows, cols = M.shape
    rank = 0
    r = 0
    for c in range(cols):
        piv = None
        for i in range(r, rows):
            if M[i, c]:
                piv = i
                break
        if piv is None:
            continue
        if piv != r:
            M[[r, piv]] = M[[piv, r]]
        for i in range(rows):
            if i != r and M[i, c]:
                M[i] ^= M[r]
        r += 1
        rank += 1
        if r >= rows:
            break
    return rank


def _gf2_solve(A: np.ndarray, b: np.ndarray) -> np.ndarray | None:
    """Solve A x = b over GF(2). A must be square full-rank. None if singular."""
    A = A.copy().astype(np.uint8) % 2
    b = b.copy().astype(np.uint8).reshape(-1) % 2
    m, n = A.shape
    if m != n:
        return None
    # augment
    M = np.concatenate([A, b.reshape(m, 1)], axis=1)
    r = 0
    pivots = []
    for c in range(n):
        piv = None
        for i in range(r, m):
            if M[i, c]:
                piv = i
                break
        if piv is None:
            return None  # singular / missing pivot
        if piv != r:
            M[[r, piv]] = M[[piv, r]]
        for i in range(m):
            if i != r and M[i, c]:
                M[i] ^= M[r]
        pivots.append(c)
        r += 1
        if r >= m:
            break
    if r < m:
        return None
    x = np.zeros(n, dtype=np.uint8)
    for i, c in enumerate(pivots):
        x[c] = M[i, n]
    return x


def osd0(
    H: np.ndarray,
    syndrome: np.ndarray,
    llrs: np.ndarray,
) -> OSD0Result:
    """
    OSD-0: pick m most reliable columns by |LLR|; if H[:, S] is singular → fail.
    Else solve H_S x_S = s, set other bits to 0 (erasure-style support on S only
    for the error estimate relative to hard-decision prior of all-zero info part).
    """
    H = np.asarray(H, dtype=np.uint8) % 2
    m, n = H.shape
    s = np.asarray(syndrome, dtype=np.uint8).reshape(m) % 2
    llrs = np.asarray(llrs, dtype=np.float64).reshape(n)

    order = np.argsort(-np.abs(llrs))  # reliable first
    # Greedy take first m linearly independent columns; if first m singular, fail
    S = order[:m].tolist()
    HS = H[:, S]
    if _gf2_rank(HS) < m:
        # SAFEGUARD: singular pivot block → immediate soft fail
        return OSD0Result(x_hat=None, success=False, reason="singular_pivot_block")

    x_s = _gf2_solve(HS, s)
    if x_s is None:
        return OSD0Result(x_hat=None, success=False, reason="singular_or_unsolvable")

    x = np.zeros(n, dtype=np.uint8)
    for k, j in enumerate(S):
        x[j] = x_s[k]

    # Verify syndrome
    if not np.array_equal((H @ x) % 2, s):
        return OSD0Result(x_hat=x, success=False, reason="syndrome_mismatch")

    return OSD0Result(x_hat=x, success=True, reason="ok")


def osd0_after_bp(
    H: np.ndarray,
    bp_success: bool,
    bp_x: np.ndarray,
    bp_llrs: np.ndarray,
) -> OSD0Result:
    """Run OSD-0 only when BP failed. Syndrome from H @ x_bp (or zeros if none)."""
    if bp_success:
        return OSD0Result(x_hat=bp_x.copy(), success=True, reason="bp_already_ok")
    syn = (H @ (bp_x.astype(np.uint8) % 2)) % 2
    # Use residual syndrome of hard BP decision as target
    return osd0(H, syn, bp_llrs)

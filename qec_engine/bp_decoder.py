"""
Phase E0 — Classical min-sum belief propagation on an explicit parity-check matrix.

Default: Hamming [7,4] (n=7, k=4, m=3) standard binary H.
Not HaPPY. Not Track A. Not a threshold study.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import numpy as np

# Standard Hamming [7,4] parity-check matrix (3 × 7).
# Columns = all nonzero vectors in GF(2)^3 (binary 1..7):
#   col j (0-based) encodes integer (j+1) in bits [r0,r1,r2] LSB-first row order.
# Rows: H[i,j] = bit i of (j+1).
H_HAMMING_7_4 = np.array(
    [
        [1, 0, 1, 0, 1, 0, 1],  # bit 0 of column index+1
        [0, 1, 1, 0, 0, 1, 1],  # bit 1
        [0, 0, 0, 1, 1, 1, 1],  # bit 2
    ],
    dtype=np.uint8,
)

DEFAULT_ALPHA = 0.75
DEFAULT_MAX_ITERS = 50
DEFAULT_L_CHANNEL = 20.0


@dataclass
class BPResult:
    x_hat: np.ndarray
    success: bool
    iters: int
    final_llrs: np.ndarray
    syndrome: np.ndarray


def syndrome_of(H: np.ndarray, x: np.ndarray) -> np.ndarray:
    return (H @ (x.astype(np.uint8) % 2)) % 2


def min_sum_bp(
    H: np.ndarray,
    erased: Iterable[int] | None = None,
    *,
    channel_bits: np.ndarray | None = None,
    L_channel: float = DEFAULT_L_CHANNEL,
    alpha: float = DEFAULT_ALPHA,
    max_iters: int = DEFAULT_MAX_ITERS,
) -> BPResult:
    """
    Min-sum BP for erasure (+ optional known bits).

    Erasure LLRs: erased positions → 0; known → ±L_channel from channel_bits
    (default all-zero codeword observation on non-erased bits).

    Check update (min-sum):
      m_{c→v} = alpha * (prod_{v'≠v} sign m_{v'→c}) * min_{v'≠v} |m_{v'→c}|
    Bit update:
      L_v + sum_{c'≠c} m_{c'→v}  for variable-to-check messages.
    """
    H = np.asarray(H, dtype=np.uint8) % 2
    m, n = H.shape
    erased_set = set(int(i) for i in (erased or []))
    if channel_bits is None:
        channel_bits = np.zeros(n, dtype=np.uint8)
    else:
        channel_bits = (np.asarray(channel_bits).astype(np.uint8) % 2).reshape(n)

    # Channel LLRs (log P(0)/P(1) convention: positive → prefer 0)
    L_ch = np.zeros(n, dtype=np.float64)
    for j in range(n):
        if j in erased_set:
            L_ch[j] = 0.0
        else:
            L_ch[j] = L_channel if channel_bits[j] == 0 else -L_channel

    # Check neighbors
    checks = [np.flatnonzero(H[i]).tolist() for i in range(m)]
    vars_ = [np.flatnonzero(H[:, j]).tolist() for j in range(n)]

    # Messages: c2v[i][j], v2c[j][i] — dense m×n with zeros off-edge
    c2v = np.zeros((m, n), dtype=np.float64)
    v2c = np.zeros((m, n), dtype=np.float64)

    # Init V→C with channel LLRs on edges
    for j in range(n):
        for i in vars_[j]:
            v2c[i, j] = L_ch[j]

    x_hat = (L_ch < 0).astype(np.uint8)
    final_llrs = L_ch.copy()
    success = bool(np.all(syndrome_of(H, x_hat) == 0))
    iters_done = 0

    if success and len(erased_set) == 0:
        return BPResult(x_hat=x_hat, success=True, iters=0, final_llrs=final_llrs, syndrome=syndrome_of(H, x_hat))

    for it in range(1, max_iters + 1):
        iters_done = it
        # Check → variable (min-sum)
        for i in range(m):
            nbrs = checks[i]
            if len(nbrs) < 2:
                continue
            msgs = [v2c[i, j] for j in nbrs]
            for t, j in enumerate(nbrs):
                others = [msgs[k] for k in range(len(nbrs)) if k != t]
                signs = 1.0
                min_abs = float("inf")
                for o in others:
                    if o < 0:
                        signs *= -1.0
                    ao = abs(o)
                    if ao < min_abs:
                        min_abs = ao
                if min_abs == float("inf"):
                    min_abs = 0.0
                c2v[i, j] = alpha * signs * min_abs

        # Variable → check + APP
        for j in range(n):
            nbrs = vars_[j]
            total = L_ch[j] + sum(c2v[i, j] for i in nbrs)
            final_llrs[j] = total
            for i in nbrs:
                v2c[i, j] = total - c2v[i, j]

        x_hat = (final_llrs < 0).astype(np.uint8)
        syn = syndrome_of(H, x_hat)
        if np.all(syn == 0):
            return BPResult(
                x_hat=x_hat,
                success=True,
                iters=iters_done,
                final_llrs=final_llrs,
                syndrome=syn,
            )

    syn = syndrome_of(H, x_hat)
    return BPResult(
        x_hat=x_hat,
        success=bool(np.all(syn == 0)),
        iters=iters_done,
        final_llrs=final_llrs,
        syndrome=syn,
    )


def gf2_ge_recover_logical(
    H: np.ndarray,
    erased: Iterable[int],
) -> bool:
    """
    Pure erasure recoverability proxy for the code: empty residual syndrome space
    on erased support — equivalent to: no nonzero codeword supported only on E
    for dual? For classical codes, erasures correctable iff columns of H on E
    are full column-rank (independent).
    """
    H = np.asarray(H, dtype=np.uint8) % 2
    E = sorted(set(int(i) for i in erased))
    if not E:
        return True
    HE = H[:, E]
    # full column rank over GF(2)
    return _gf2_rank(HE) == len(E)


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


def ge_erasure_success(
    H: np.ndarray,
    erased: Iterable[int],
    *,
    true_bits: np.ndarray | None = None,
) -> bool:
    """
    GE erasure decoder success for all-zero codeword:
    solve H_E e_E = 0 (syndrome 0) — unique zero solution on E iff columns independent.
    If dependent, residual ambiguity → fail (cannot uniquely recover).
    """
    return gf2_ge_recover_logical(H, erased)

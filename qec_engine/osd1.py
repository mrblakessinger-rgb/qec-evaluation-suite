"""
Phase E1 — OSD-1 (order-1 ordered statistics decoding) for Hamming [7,4].

Builds on OSD-0 singular-pivot safeguard. Free bits ordered by increasing |LLR|
(least reliable first). Try order-1 assignments on free bits; re-GE on reliable
set; keep best syndrome-valid candidate by LLR score (sum |LLR_j| for bits set to 1
against channel preference for 0 — lower is better for all-zero-favoring channel).

List completion only — not ML, not a threshold decoder, not HaPPY.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from qec_engine.osd0 import OSD0Result, _gf2_rank, _gf2_solve, osd0


@dataclass
class OSD1Result:
    x_hat: np.ndarray | None
    success: bool  # syndrome-valid found
    codeword_match_zero: bool  # matches all-zero true word
    reason: str
    score: float | None = None
    order_used: int = 0  # 0 or 1


def llr_score(x: np.ndarray, llrs: np.ndarray) -> float:
    """
    Correlation score favoring agreement with channel LLR signs.
    Positive LLR prefers bit 0. Cost of setting bit j=1 is max(llrs[j], 0) etc.
    Lower score = better for zero-biased channel.
    score = sum_j  x_j * llrs[j]   (soft cost of 1's when LLR>0 prefers 0)
    """
    x = x.astype(np.float64)
    return float(np.dot(x, llrs))


def _reliable_basis(H: np.ndarray, llrs: np.ndarray) -> tuple[list[int], list[int], str | None]:
    """
    Partition columns into reliable pivot set S (|S|=m if possible) and free set F.
    Returns (S, F, error_reason).
    """
    H = np.asarray(H, dtype=np.uint8) % 2
    m, n = H.shape
    order_rel = np.argsort(-np.abs(llrs)).tolist()  # reliable first
    S: list[int] = []
    # greedy independent columns from reliable order
    for j in order_rel:
        trial = S + [j]
        if _gf2_rank(H[:, trial]) == len(trial):
            S.append(j)
            if len(S) == m:
                break
    if len(S) < m:
        return [], [], "singular_pivot_block"
    F = [j for j in range(n) if j not in S]
    # free bits least reliable first
    F.sort(key=lambda j: abs(llrs[j]))
    return S, F, None


def osd1(
    H: np.ndarray,
    syndrome: np.ndarray,
    llrs: np.ndarray,
) -> OSD1Result:
    """
    OSD-0 candidate + OSD-1 free-bit flips (order-1: each free bit 0/1 once).
    """
    H = np.asarray(H, dtype=np.uint8) % 2
    m, n = H.shape
    s = np.asarray(syndrome, dtype=np.uint8).reshape(m) % 2
    llrs = np.asarray(llrs, dtype=np.float64).reshape(n)

    # OSD-0 first
    r0 = osd0(H, s, llrs)
    candidates: list[tuple[np.ndarray, int, str]] = []
    if r0.success and r0.x_hat is not None:
        candidates.append((r0.x_hat.copy(), 0, "osd0"))

    S, F, err = _reliable_basis(H, llrs)
    if err == "singular_pivot_block":
        if candidates:
            best = min(candidates, key=lambda t: llr_score(t[0], llrs))
            x = best[0]
            return OSD1Result(
                x_hat=x,
                success=True,
                codeword_match_zero=bool(np.all(x == 0)),
                reason="osd0_only_singular_basis",
                score=llr_score(x, llrs),
                order_used=0,
            )
        return OSD1Result(
            x_hat=None,
            success=False,
            codeword_match_zero=False,
            reason="singular_pivot_block",
            score=None,
            order_used=0,
        )

    HS = H[:, S]

    def solve_with_free(free_assign: dict[int, int]) -> np.ndarray | None:
        # H_S x_S + H_F x_F = s  =>  H_S x_S = s + H_F x_F
        rhs = s.copy()
        x = np.zeros(n, dtype=np.uint8)
        for j, bit in free_assign.items():
            x[j] = bit & 1
            if bit:
                rhs = (rhs + H[:, j]) % 2
        x_s = _gf2_solve(HS, rhs)
        if x_s is None:
            return None
        for k, j in enumerate(S):
            x[j] = x_s[k]
        if not np.array_equal((H @ x) % 2, s):
            return None
        return x

    # Order-0 free bits = 0
    x0 = solve_with_free({j: 0 for j in F})
    if x0 is not None:
        candidates.append((x0, 0, "free0"))

    # Order-1: flip each free bit alone
    for j in F:
        x1 = solve_with_free({**{f: 0 for f in F}, j: 1})
        if x1 is not None:
            candidates.append((x1, 1, f"flip_{j}"))

    if not candidates:
        return OSD1Result(
            x_hat=None,
            success=False,
            codeword_match_zero=False,
            reason="no_syndrome_valid_candidate",
            score=None,
            order_used=1,
        )

    # Best by LLR score (lower better under zero-biased channel)
    best_x, best_ord, best_tag = min(
        candidates, key=lambda t: (llr_score(t[0], llrs), t[1])
    )
    return OSD1Result(
        x_hat=best_x,
        success=True,
        codeword_match_zero=bool(np.all(best_x == 0)),
        reason=f"ok:{best_tag}",
        score=llr_score(best_x, llrs),
        order_used=best_ord,
    )


def osd1_after_bp(
    H: np.ndarray,
    bp_syndrome_ok: bool,
    bp_x: np.ndarray,
    bp_llrs: np.ndarray,
) -> OSD1Result:
    """
    Always available as list completion from BP LLRs.
    Target syndrome: for erasure channel with true zero, syndrome is 0.
    Use s = 0 (known for pure erasures of zero codeword).
    """
    m = H.shape[0]
    s = np.zeros(m, dtype=np.uint8)
    return osd1(H, s, bp_llrs)

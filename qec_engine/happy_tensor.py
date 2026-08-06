"""
Phase 0 — [[5,1,3]] perfect-code tensor (HaPPY building block).

Gate C1: encoding isometry V†V = I_2 to precision < 1e-12.
Gate C2: binary-symplectic erasure recovery for all C(5,2)=10 two-erasure sets
         (any 3-of-5 spatial legs recover the bulk logical).

Framing: stabilizer perfect code used as a perfect tensor for bulk-boundary
encoding (Pastawski–Preskill HaPPY). Not a claim of holographic spacetime.
"""

from __future__ import annotations

from itertools import combinations
from typing import Iterable

import numpy as np

# Stabilizer generators for the [[5,1,3]] perfect code (cyclic form).
# Rows are Pauli strings on 5 qubits: X/Z bit pairs in binary symplectic form
# later; here we keep explicit Pauli labels for clarity.
STABILIZER_PAULIS: tuple[str, ...] = (
    "XZZXI",
    "IXZZX",
    "XIXZZ",
    "ZXIXZ",
)

# Logical operators (one pair)
LOGICAL_X = "XXXXX"
LOGICAL_Z = "ZZZZZ"


def _pauli_to_symplectic(p: str) -> np.ndarray:
    """Map Pauli string (I,X,Y,Z) of length n to 2n binary symplectic vector."""
    n = len(p)
    v = np.zeros(2 * n, dtype=np.uint8)
    for i, c in enumerate(p):
        if c == "X":
            v[i] = 1
        elif c == "Z":
            v[n + i] = 1
        elif c == "Y":
            v[i] = 1
            v[n + i] = 1
        elif c == "I":
            pass
        else:
            raise ValueError(f"bad Pauli char {c!r}")
    return v


def symplectic_product(a: np.ndarray, b: np.ndarray) -> int:
    n = a.size // 2
    return int((np.dot(a[:n], b[n:]) + np.dot(a[n:], b[:n])) % 2)


class PerfectCodeTensor:
    """
    [[5,1,3]] perfect code as a 6-leg perfect tensor:
    legs 0..4 spatial, leg 5 = bulk logical (encoded subspace).
    """

    n_spatial: int = 5
    k_logical: int = 1
    distance: int = 3

    def __init__(self) -> None:
        self.stabilizers = np.stack([_pauli_to_symplectic(s) for s in STABILIZER_PAULIS])
        self.logical_x = _pauli_to_symplectic(LOGICAL_X)
        self.logical_z = _pauli_to_symplectic(LOGICAL_Z)
        # Encoding isometry V: C^2 → (C^2)^{⊗5} in computational basis.
        # Construct codewords of the CSS-like perfect code via stabilizer projector
        # on logical |0_L>, |1_L> seeds.
        self.V = self._build_isometry()

    def _build_isometry(self) -> np.ndarray:
        """
        Build V with columns |0_L>, |1_L> as normalized code states.
        Uses stabilizer projection from product seeds.
        """
        dim = 2**self.n_spatial
        # Seed |0>^5 and |1>^5 projected into codespace for Z-type / full group
        stab_group = self._stabilizer_group_ops()
        zero_seed = np.zeros(dim, dtype=np.complex128)
        zero_seed[0] = 1.0  # |00000>
        one_seed = np.zeros(dim, dtype=np.complex128)
        one_seed[-1] = 1.0  # |11111|  (X_L |0_L> ~ all X)

        def project(psi: np.ndarray) -> np.ndarray:
            acc = np.zeros_like(psi)
            for op in stab_group:
                acc += op @ psi
            acc /= len(stab_group)
            nrm = np.linalg.norm(acc)
            if nrm < 1e-14:
                raise RuntimeError("stabilizer projection vanished")
            return acc / nrm

        # Build unitary Pauli action matrices for each stabilizer and logical X
        def pauli_matrix(p: str) -> np.ndarray:
            mats = {
                "I": np.array([[1, 0], [0, 1]], dtype=np.complex128),
                "X": np.array([[0, 1], [1, 0]], dtype=np.complex128),
                "Y": np.array([[0, -1j], [1j, 0]], dtype=np.complex128),
                "Z": np.array([[1, 0], [0, -1]], dtype=np.complex128),
            }
            out = mats[p[0]]
            for c in p[1:]:
                out = np.kron(out, mats[c])
            return out

        self._pauli_matrix = pauli_matrix
        stab_ops = [pauli_matrix(s) for s in STABILIZER_PAULIS]
        # Group: all products of stabilizers
        group = [np.eye(dim, dtype=np.complex128)]
        for s in stab_ops:
            group = group + [g @ s for g in group]
        # unique up to global phase by rounding
        uniq: list[np.ndarray] = []
        for g in group:
            if not any(np.allclose(g, u, atol=1e-10) or np.allclose(g, -u, atol=1e-10) for u in uniq):
                uniq.append(g)
        self._stab_group_ops = uniq

        def proj(psi: np.ndarray) -> np.ndarray:
            acc = sum((g @ psi for g in uniq), start=np.zeros_like(psi))
            acc /= len(uniq)
            nrm = np.linalg.norm(acc)
            if nrm < 1e-14:
                raise RuntimeError("projection vanished")
            return acc / nrm

        ket0 = proj(zero_seed)
        # |1_L> = X_L |0_L>
        xl = pauli_matrix(LOGICAL_X)
        ket1 = xl @ ket0
        ket1 = ket1 / np.linalg.norm(ket1)
        V = np.column_stack([ket0, ket1])
        return V

    def _stabilizer_group_ops(self) -> list[np.ndarray]:
        return self._stab_group_ops

    def isometry_check(self, tol: float = 1e-12) -> float:
        """Return ||V†V - I_2||_∞."""
        gram = self.V.conj().T @ self.V
        err = np.max(np.abs(gram - np.eye(2)))
        return float(err)


def gate_c1_isometry(tol: float = 1e-12) -> dict:
    t = PerfectCodeTensor()
    err = t.isometry_check(tol)
    return {"pass": err < tol, "max_abs_error": err, "tol": tol}


def _recoverable_from_spatial_subset(keep: Iterable[int]) -> bool:
    """
    F2 binary-symplectic check: bulk logical is recoverable from a subset of
    spatial qubits if the erased positions do not support a logical operator
    that is trivial on the kept set (standard erasure condition for stabilizer codes).
    """
    keep_set = set(keep)
    erased = [i for i in range(5) if i not in keep_set]
    if len(erased) > 2:
        return False  # d-1 = 2 erasure capacity for [[5,1,3]]

    # Build stabilizer matrix (4 x 10 symplectic)
    S = np.stack([_pauli_to_symplectic(s) for s in STABILIZER_PAULIS])  # 4 x 10
    # Any nontrivial logical must anticommute with some pure-error; for erasures,
    # recovery exists iff no nontrivial logical is supported only on erased qubits.
    # Enumerate coset: logicals = L * Stabilizer
    lx = _pauli_to_symplectic(LOGICAL_X)
    lz = _pauli_to_symplectic(LOGICAL_Z)
    li = np.zeros(10, dtype=np.uint8)
    candidates = []
    for a in range(2):
        for b in range(2):
            if a == 0 and b == 0:
                continue  # skip identity sector for "nontrivial logical"
            v = (a * lx + b * lz) % 2
            # multiply by all stabilizer products
            for mask in range(2 ** S.shape[0]):
                w = v.copy()
                for r in range(S.shape[0]):
                    if mask & (1 << r):
                        w = (w + S[r]) % 2
                candidates.append(w)

    for w in candidates:
        # support on X or Z nonzero
        support = [i for i in range(5) if w[i] or w[5 + i]]
        if support and all(i in erased for i in support):
            return False
    return True


def gate_c2_erasure_pairs() -> dict:
    """Verify all C(5,2)=10 two-erasure patterns recover bulk logical."""
    results = []
    all_ok = True
    for erased in combinations(range(5), 2):
        keep = [i for i in range(5) if i not in erased]
        ok = _recoverable_from_spatial_subset(keep)
        results.append({"erased": list(erased), "keep": keep, "recoverable": ok})
        all_ok = all_ok and ok
    return {"pass": all_ok, "n_pairs": len(results), "pairs": results}


if __name__ == "__main__":
    c1 = gate_c1_isometry()
    c2 = gate_c2_erasure_pairs()
    print("Gate C1:", c1)
    print("Gate C2 pass:", c2["pass"], "pairs:", c2["n_pairs"])

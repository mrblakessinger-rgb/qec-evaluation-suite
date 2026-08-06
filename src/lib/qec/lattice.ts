import type { GaugeEdge, Lattice, NodePos, Phase, ShotResult } from "./types";

export function buildHoneycomb(size: number): Lattice {
  const nodes: NodePos[] = [];
  const edges: GaugeEdge[] = [];
  const rows = size;
  const cols = size;
  const spacingX = 56;
  const spacingY = 48;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = r * cols + c;
      nodes.push({
        id,
        x: c * spacingX + (r % 2 ? spacingX * 0.5 : 0) + 40,
        y: r * spacingY + 40,
      });
    }
  }

  const phases = ["R", "G", "B"] as const;
  const labels = { R: "XX", G: "YY", B: "ZZ" } as const;
  let e = 0;
  const tryEdge = (u: number, v: number, phase: "R" | "G" | "B") => {
    if (u < 0 || v < 0 || u >= nodes.length || v >= nodes.length || u === v) return;
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    edges.push({
      id: `e${e++}`,
      u: a,
      v: b,
      phase,
      label: labels[phase],
    });
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = r * cols + c;
      const right = c + 1 < cols ? id + 1 : -1;
      const down = r + 1 < rows ? (r + 1) * cols + c : -1;
      const downRight =
        r + 1 < rows && c + (r % 2 ? 0 : 1) < cols
          ? (r + 1) * cols + c + (r % 2 ? 0 : 1)
          : -1;
      const downLeft =
        r + 1 < rows && c - (r % 2 ? 1 : 0) >= 0
          ? (r + 1) * cols + c - (r % 2 ? 1 : 0)
          : -1;

      tryEdge(id, right, phases[(r + c) % 3]);
      tryEdge(id, down, phases[(r + c + 1) % 3]);
      if ((r + c) % 2 === 0) tryEdge(id, downRight, phases[(r + c + 2) % 3]);
      else tryEdge(id, downLeft, phases[(r + c + 2) % 3]);
    }
  }

  const seen = new Set<string>();
  const uniq = edges.filter((ed) => {
    const k = `${ed.u}-${ed.v}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return {
    n: nodes.length,
    size,
    nodes,
    edges: uniq,
    k: 1,
    d: size,
  };
}

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function runSingleShot(
  lattice: Lattice,
  p: number,
  seed: number,
): ShotResult {
  const rng = mulberry32(seed);
  const t0 = performance.now();
  const dataErrors: number[] = [];
  for (let i = 0; i < lattice.n; i++) {
    if (rng() < p) dataErrors.push(i);
  }
  const errSet = new Set(dataErrors);

  const fired = lattice.edges.filter((e) => {
    const a = errSet.has(e.u) ? 1 : 0;
    const b = errSet.has(e.v) ? 1 : 0;
    return (a + b) % 2 === 1;
  });

  const detections: ShotResult["detections"] = [];
  for (const phase of ["R", "G", "B"] as const) {
    const list = fired.filter((e) => e.phase === phase);
    const pool = [...list];
    while (pool.length >= 2) {
      const a = pool.shift()!;
      let best = 0;
      let bestScore = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const b = pool[i];
        const score = Math.abs(a.u - b.u) + Math.abs(a.v - b.v);
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      }
      const b = pool.splice(best, 1)[0];
      detections.push({ edgeId: a.id, matchedTo: b.id });
      detections.push({ edgeId: b.id, matchedTo: a.id });
    }
    if (pool.length === 1) detections.push({ edgeId: pool[0].id });
  }

  const unpaired = detections.filter((d) => !d.matchedTo).length;
  const logicalFail = unpaired > 0 || dataErrors.length > lattice.n * 0.15;

  return {
    dataErrors,
    detections,
    logicalFail,
    decoderMs: performance.now() - t0,
    detectionCount: fired.length,
    seed,
  };
}

export function runMonteCarlo(
  lattice: Lattice,
  p: number,
  shots: number,
  seed: number,
) {
  let fails = 0;
  let decodeSum = 0;
  for (let i = 0; i < shots; i++) {
    const r = runSingleShot(lattice, p, seed + i * 9973);
    if (r.logicalFail) fails++;
    decodeSum += r.decoderMs;
  }
  return {
    fails,
    shots,
    pL: fails / shots,
    meanDecoderMs: decodeSum / shots,
  };
}

export function gaugesByPhase(lattice: Lattice) {
  const c = { R: 0, G: 0, B: 0 };
  for (const e of lattice.edges) c[e.phase]++;
  return c;
}

export type { Phase };

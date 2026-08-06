/** Browser Floquet honeycomb educational simulator (not Stim circuit-level). */

export type Phase = "R" | "G" | "B";

export type NodePos = { id: number; x: number; y: number };
export type Edge = {
  id: string;
  u: number;
  v: number;
  phase: Phase;
  label: string;
};

export type ShotResult = {
  dataErrors: number[];
  detections: Array<{ edgeId: string; matchedTo?: string }>;
  logicalFail: boolean;
  decoderMs: number;
  detectionCount: number;
};

const PHASE_LABEL: Record<Phase, string> = {
  R: "XX",
  G: "YY",
  B: "ZZ",
};

export function buildHoneycomb(size: number) {
  // size ≈ lattice scale (n ≈ size^2)
  const nodes: NodePos[] = [];
  const edges: Edge[] = [];
  const rows = size;
  const cols = size;
  const spacingX = 56;
  const spacingY = 48;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = r * cols + c;
      const x = c * spacingX + (r % 2 ? spacingX * 0.5 : 0) + 40;
      const y = r * spacingY + 40;
      nodes.push({ id, x, y });
    }
  }

  const phases: Phase[] = ["R", "G", "B"];
  let e = 0;
  const tryEdge = (u: number, v: number, phase: Phase) => {
    if (u < 0 || v < 0 || u >= nodes.length || v >= nodes.length) return;
    if (u === v) return;
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    const id = `e${e++}`;
    edges.push({
      id,
      u: a,
      v: b,
      phase,
      label: PHASE_LABEL[phase],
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

  // Dedup edges by endpoint pair
  const seen = new Set<string>();
  const uniq = edges.filter((ed) => {
    const k = `${ed.u}-${ed.v}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return { nodes, edges: uniq, n: nodes.length, cols, rows };
}

export function runSingleShot(
  edges: Edge[],
  n: number,
  p: number,
  rng: () => number = Math.random,
): ShotResult {
  const t0 = performance.now();
  const dataErrors: number[] = [];
  for (let i = 0; i < n; i++) {
    if (rng() < p) dataErrors.push(i);
  }
  const errSet = new Set(dataErrors);

  // Detection: edge fires if odd number of endpoint errors
  const fired = edges.filter((e) => {
    const a = errSet.has(e.u) ? 1 : 0;
    const b = errSet.has(e.v) ? 1 : 0;
    return (a + b) % 2 === 1;
  });

  // Greedy MWPM-ish matching within phase groups
  const detections: ShotResult["detections"] = [];
  const byPhase: Record<Phase, Edge[]> = { R: [], G: [], B: [] };
  for (const e of fired) byPhase[e.phase].push(e);

  for (const phase of ["R", "G", "B"] as Phase[]) {
    const list = [...byPhase[phase]];
    while (list.length >= 2) {
      const a = list.shift()!;
      // nearest by shared-ish index
      let best = 0;
      let bestScore = Infinity;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const score =
          Math.abs(a.u - b.u) + Math.abs(a.v - b.v) + Math.abs(a.u - b.v);
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      }
      const b = list.splice(best, 1)[0];
      detections.push({ edgeId: a.id, matchedTo: b.id });
      detections.push({ edgeId: b.id, matchedTo: a.id });
    }
    if (list.length === 1) {
      detections.push({ edgeId: list[0].id });
    }
  }

  // Logical fail heuristic: unpaired detections or many errors
  const unpaired = detections.filter((d) => !d.matchedTo).length;
  const logicalFail = unpaired > 0 || dataErrors.length > n * 0.15;
  const decoderMs = performance.now() - t0;

  return {
    dataErrors,
    detections,
    logicalFail,
    decoderMs,
    detectionCount: fired.length,
  };
}

export function runMonteCarlo(
  edges: Edge[],
  n: number,
  p: number,
  shots: number,
  seed = 1,
) {
  let s = seed >>> 0;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  let fails = 0;
  let decodeSum = 0;
  for (let i = 0; i < shots; i++) {
    const r = runSingleShot(edges, n, p, rng);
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

export function gaugeCountByPhase(edges: Edge[]) {
  const c = { R: 0, G: 0, B: 0 };
  for (const e of edges) c[e.phase]++;
  return c;
}

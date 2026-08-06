/**
 * Phase 3 — finite-size stress test: uniform vs clustered boundary erasures
 * at matched erasure count k. Uses Phase 1/2b greedy decoder only.
 */

import {
  buildHappyDepth1Graph,
  greedyRecover,
  type HappyDepth1Graph,
} from "./happy-decoder";

export type ErasureMode = "uniform" | "clustered";

export type StressPoint = {
  k: number;
  mode: ErasureMode;
  nTrials: number;
  centralRate: number;
  fullRate: number;
  centralSuccesses: number;
  fullSuccesses: number;
};

export type StressSweepResult = {
  n: number;
  kBulk: number;
  nTrials: number;
  seed: number;
  kValues: number[];
  points: StressPoint[];
  elapsedMs: number;
};

/** Mulberry32 PRNG — deterministic, seedable. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Choose k distinct indices uniformly from 0..n-1. */
export function sampleUniformK(
  n: number,
  k: number,
  rand: () => number,
): number[] {
  if (k <= 0) return [];
  if (k >= n) return Array.from({ length: n }, (_, i) => i);
  // partial Fisher–Yates
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rand() * (n - i));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, k).sort((a, b) => a - b);
}

/** Contiguous arc of k legs on cycle of length n, random start. */
export function sampleClusteredK(
  n: number,
  k: number,
  rand: () => number,
): number[] {
  if (k <= 0) return [];
  if (k >= n) return Array.from({ length: n }, (_, i) => i);
  const start = Math.floor(rand() * n);
  const out: number[] = [];
  for (let i = 0; i < k; i++) out.push((start + i) % n);
  return out.sort((a, b) => a - b);
}

export function sampleErasure(
  mode: ErasureMode,
  n: number,
  k: number,
  rand: () => number,
): number[] {
  return mode === "uniform"
    ? sampleUniformK(n, k, rand)
    : sampleClusteredK(n, k, rand);
}

/**
 * Monte Carlo at fixed k for one mode.
 * Same decoder as Phase 1/2b (greedyRecover).
 */
export function runModeAtK(
  net: HappyDepth1Graph,
  mode: ErasureMode,
  k: number,
  nTrials: number,
  rand: () => number,
): StressPoint {
  let cOk = 0;
  let fOk = 0;
  for (let t = 0; t < nTrials; t++) {
    const erased = sampleErasure(mode, net.nPhysical, k, rand);
    const rec = greedyRecover(net, erased);
    if (rec.centralBulkRecovered) cOk++;
    if (rec.fullMultibulkRecovered) fOk++;
  }
  return {
    k,
    mode,
    nTrials,
    centralRate: cOk / nTrials,
    fullRate: fOk / nTrials,
    centralSuccesses: cOk,
    fullSuccesses: fOk,
  };
}

export function runStressSweep(opts?: {
  nTrials?: number;
  seed?: number;
  kValues?: number[];
  modes?: ErasureMode[];
  net?: HappyDepth1Graph;
}): StressSweepResult {
  const net = opts?.net ?? buildHappyDepth1Graph();
  const nTrials = opts?.nTrials ?? 400;
  const seed = opts?.seed ?? 42;
  const kValues =
    opts?.kValues ?? Array.from({ length: net.nPhysical + 1 }, (_, i) => i);
  const modes: ErasureMode[] = opts?.modes ?? ["uniform", "clustered"];
  const rand = mulberry32(seed);

  const t0 =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const points: StressPoint[] = [];
  for (const mode of modes) {
    for (const k of kValues) {
      points.push(runModeAtK(net, mode, k, nTrials, rand));
    }
  }
  const t1 =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    n: net.nPhysical,
    kBulk: net.kBulk,
    nTrials,
    seed,
    kValues,
    points,
    elapsedMs: t1 - t0,
  };
}

/** Pivot points into chart rows: one row per k. */
export function pivotStressForChart(result: StressSweepResult): Array<{
  k: number;
  uniform_central: number | null;
  uniform_full: number | null;
  clustered_central: number | null;
  clustered_full: number | null;
}> {
  const byK = new Map<
    number,
    {
      k: number;
      uniform_central: number | null;
      uniform_full: number | null;
      clustered_central: number | null;
      clustered_full: number | null;
    }
  >();
  for (const k of result.kValues) {
    byK.set(k, {
      k,
      uniform_central: null,
      uniform_full: null,
      clustered_central: null,
      clustered_full: null,
    });
  }
  for (const p of result.points) {
    const row = byK.get(p.k)!;
    if (p.mode === "uniform") {
      row.uniform_central = p.centralRate;
      row.uniform_full = p.fullRate;
    } else {
      row.clustered_central = p.centralRate;
      row.clustered_full = p.fullRate;
    }
  }
  return [...byK.values()].sort((a, b) => a.k - b.k);
}

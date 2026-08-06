/**
 * Client-side port of qec_engine/happy_network.py Phase 1 decoder.
 * Combinatorial greedy isometric push + contraction bootstrap + wire ID.
 * Depth-1 pure {5,4} only. Empirical finite-size recovery — not a threshold claim.
 */

export type HappyRecoverResult = {
  resolvedFaces: number[];
  centralBulkRecovered: boolean;
  fullMultibulkRecovered: boolean;
  nResolved: number;
  nKnownLegs: number;
  knownLegs: string[];
};

export type HappyDepth1Graph = {
  faceIds: number[];
  faceLegs: Record<number, string[]>;
  internalEdges: Array<[string, string]>;
  boundaryLegKeys: string[];
  legPartner: Record<string, string>;
  centralFace: number;
  nPhysical: number;
  kBulk: number;
};

/** Build the same depth-1 graph as HappyDepth1Network in Python. */
export function buildHappyDepth1Graph(): HappyDepth1Graph {
  const center = 0;
  const outer = [1, 2, 3, 4, 5];
  const faceIds = [center, ...outer];
  const faceLegs: Record<number, string[]> = {};
  for (const f of faceIds) faceLegs[f] = [];

  const legPartner: Record<string, string> = {};
  const internalEdges: Array<[string, string]> = [];
  const boundaryLegKeys: string[] = [];

  const addSpatial = (face: number, local: number) => {
    const key = `f${face}_s${local}`;
    faceLegs[face].push(key);
    return key;
  };
  const addBulk = (face: number) => {
    const key = `f${face}_bulk`;
    faceLegs[face].push(key);
    return key;
  };
  const contract = (la: string, lb: string) => {
    internalEdges.push([la, lb]);
    legPartner[la] = lb;
    legPartner[lb] = la;
  };

  for (const f of faceIds) addBulk(f);

  // Radial: center local i <-> outer (i+1) local 0
  for (let i = 0; i < 5; i++) {
    const of = outer[i];
    const lc = addSpatial(center, i);
    const lo = addSpatial(of, 0);
    contract(lc, lo);
  }

  // Circumferential: outer j local 2 <-> outer j+1 local 1
  for (let i = 0; i < 5; i++) {
    const fa = outer[i];
    const fb = outer[(i + 1) % 5];
    const la = addSpatial(fa, 2);
    const lb = addSpatial(fb, 1);
    contract(la, lb);
  }

  // Boundary: outer local 3, 4 → 10 physical legs
  for (const of of outer) {
    for (const loc of [3, 4]) {
      boundaryLegKeys.push(addSpatial(of, loc));
    }
  }

  for (const f of faceIds) {
    if (faceLegs[f].length !== 6) {
      throw new Error(`face ${f} has ${faceLegs[f].length} legs, expected 6`);
    }
  }

  const nFaces = faceIds.length;
  const nInternal = internalEdges.length;
  const nPhysical = nFaces * 5 - 2 * nInternal;
  if (nPhysical !== boundaryLegKeys.length) {
    throw new Error(`n mismatch ${nPhysical} vs ${boundaryLegKeys.length}`);
  }

  return {
    faceIds,
    faceLegs,
    internalEdges,
    boundaryLegKeys,
    legPartner,
    centralFace: center,
    nPhysical,
    kBulk: nFaces,
  };
}

/**
 * Phase 1 greedy_recover port:
 * - seed known from un-erased boundary
 * - wire identification on contracted ends
 * - contraction bootstrap: both sides ≥2 other known → edge known
 * - cell resolve: ≥3 of 6 legs known → push all legs known
 */
export function greedyRecover(
  net: HappyDepth1Graph,
  erasedBoundary: Iterable<number | string>,
): HappyRecoverResult {
  const erasedKeys = new Set<string>();
  for (const e of erasedBoundary) {
    if (typeof e === "number") erasedKeys.add(net.boundaryLegKeys[e]);
    else erasedKeys.add(e);
  }

  const known = new Set<string>();

  const markKnown = (leg: string): boolean => {
    let changed = false;
    const stack = [leg];
    while (stack.length) {
      const cur = stack.pop()!;
      if (known.has(cur)) continue;
      known.add(cur);
      changed = true;
      const partner = net.legPartner[cur];
      if (partner !== undefined && !known.has(partner)) stack.push(partner);
    }
    return changed;
  };

  for (const bk of net.boundaryLegKeys) {
    if (!erasedKeys.has(bk)) markKnown(bk);
  }

  const resolved = new Set<number>();
  const legToFace = new Map<string, number>();
  for (const f of net.faceIds) {
    for (const leg of net.faceLegs[f]) legToFace.set(leg, f);
  }

  const faceKnownCount = (f: number) =>
    net.faceLegs[f].reduce((acc, leg) => acc + (known.has(leg) ? 1 : 0), 0);

  const otherKnownOnFace = (f: number, exclude: string) =>
    net.faceLegs[f].reduce(
      (acc, leg) => acc + (leg !== exclude && known.has(leg) ? 1 : 0),
      0,
    );

  for (let iter = 0; iter < 64; iter++) {
    let progressed = false;

    // Contraction bootstrap
    for (const [la, lb] of net.internalEdges) {
      if (known.has(la) && known.has(lb)) continue;
      const fa = legToFace.get(la)!;
      const fb = legToFace.get(lb)!;
      if (otherKnownOnFace(fa, la) >= 2 && otherKnownOnFace(fb, lb) >= 2) {
        if (markKnown(la) || markKnown(lb)) progressed = true;
      }
    }

    // Cell resolve: ≥3 of 6 legs known
    for (const f of net.faceIds) {
      if (resolved.has(f)) continue;
      if (faceKnownCount(f) >= 3) {
        for (const leg of net.faceLegs[f]) {
          if (markKnown(leg)) progressed = true;
        }
        resolved.add(f);
        progressed = true;
      }
    }

    if (!progressed) break;
  }

  const bulkKeys = Object.fromEntries(
    net.faceIds.map((f) => [f, `f${f}_bulk`]),
  ) as Record<number, string>;
  const centralBulk =
    resolved.has(net.centralFace) && known.has(bulkKeys[net.centralFace]);
  const fullBulk =
    net.faceIds.every((f) => known.has(bulkKeys[f])) &&
    resolved.size === net.faceIds.length;

  return {
    resolvedFaces: [...resolved].sort((a, b) => a - b),
    centralBulkRecovered: centralBulk,
    fullMultibulkRecovered: fullBulk,
    nResolved: resolved.size,
    nKnownLegs: known.size,
    knownLegs: [...known],
  };
}

/** Assert topology matches Phase 1 contract (n=10, k=6). */
export function assertDepth1Topology(net: HappyDepth1Graph): void {
  if (net.nPhysical !== 10 || net.kBulk !== 6) {
    throw new Error(`topology n=${net.nPhysical} k=${net.kBulk}, expected 10/6`);
  }
}

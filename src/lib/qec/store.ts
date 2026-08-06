import { create } from "zustand";
import { buildHoneycomb, runMonteCarlo, runSingleShot } from "./lattice";
import type {
  CodeFamily,
  Lattice,
  McPoint,
  Phase,
  ShotResult,
  ThresholdSweep,
} from "./types";

type LabState = {
  family: CodeFamily;
  size: number;
  p: number;
  periods: number;
  mcShots: number;
  seed: number;
  activePhase: Phase;
  highlightPhase: "All" | "R" | "G" | "B";
  compareSurface: boolean;
  lattice: Lattice;
  lastShot: ShotResult | null;
  mc: { fails: number; shots: number; pL: number; meanDecoderMs: number } | null;
  threshold: ThresholdSweep | null;
  clockRunning: boolean;
  hydrated: boolean;
  setFamily: (f: CodeFamily) => void;
  setSize: (n: number) => void;
  setP: (p: number) => void;
  setPeriods: (n: number) => void;
  setMcShots: (n: number) => void;
  setHighlightPhase: (p: "All" | "R" | "G" | "B") => void;
  setCompareSurface: (v: boolean) => void;
  setActivePhase: (p: Phase) => void;
  hydrateClient: () => void;
  reseed: () => void;
  singleShot: () => void;
  runMc: () => void;
  sweepThresholds: () => void;
  playClock: () => void;
};

export const useLabStore = create<LabState>((set, get) => ({
  family: "floquet_honeycomb",
  size: 5,
  p: 0.03,
  periods: 6,
  mcShots: 120,
  seed: 7,
  activePhase: null,
  highlightPhase: "All",
  compareSurface: true,
  lattice: buildHoneycomb(5),
  lastShot: null,
  mc: null,
  threshold: null,
  clockRunning: false,
  hydrated: false,

  setFamily: (family) => set({ family }),
  setSize: (size) =>
    set({
      size,
      lattice: buildHoneycomb(size),
      lastShot: null,
      mc: null,
      threshold: null,
    }),
  setP: (p) => set({ p }),
  setPeriods: (periods) => set({ periods }),
  setMcShots: (mcShots) => set({ mcShots }),
  setHighlightPhase: (highlightPhase) => set({ highlightPhase }),
  setCompareSurface: (compareSurface) => set({ compareSurface }),
  setActivePhase: (activePhase) => set({ activePhase }),

  hydrateClient: () => {
    if (get().hydrated) return;
    set({ hydrated: true, lattice: buildHoneycomb(get().size) });
  },

  reseed: () =>
    set((s) => ({
      seed: s.seed + 11,
      lastShot: null,
      mc: null,
    })),

  singleShot: () => {
    const { lattice, p, seed } = get();
    const shot = runSingleShot(lattice, p, seed);
    set({ lastShot: shot, seed: seed + 1 });
  },

  runMc: () => {
    const { lattice, p, mcShots, seed } = get();
    const res = runMonteCarlo(lattice, p, mcShots, seed);
    set({ mc: res });
  },

  sweepThresholds: () => {
    const { lattice, mcShots, seed, family } = get();
    const ps = [0.001, 0.003, 0.005, 0.008, 0.012, 0.02, 0.03, 0.05];
    const points: McPoint[] = ps.map((p, i) => {
      const r = runMonteCarlo(lattice, p, Math.max(40, Math.floor(mcShots / 2)), seed + i * 100);
      return {
        p,
        pL: Math.max(r.pL, 1e-5),
        fails: r.fails,
        shots: r.shots,
        meanDecoderMs: r.meanDecoderMs,
      };
    });
    set({ threshold: { family, points } });
  },

  playClock: () => {
    if (get().clockRunning) return;
    set({ clockRunning: true });
    const phases: Array<"R" | "G" | "B"> = ["R", "G", "B"];
    const total = get().periods * 3;
    let i = 0;
    const tick = () => {
      if (i >= total) {
        set({
          clockRunning: false,
          activePhase: null,
          highlightPhase: "All",
        });
        return;
      }
      const ph = phases[i % 3];
      set({ activePhase: ph, highlightPhase: ph });
      i++;
      window.setTimeout(tick, 350);
    };
    tick();
  },
}));

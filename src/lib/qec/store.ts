import { create } from "zustand";
import {
  ROUND_PLAYBACK_MS,
  activeGaugeEdgeIds,
  phaseAtRound,
  phaseLabel,
  type Phase as FloquetPhaseId,
} from "@/lib/floquet-sim";
import { getFloquetSonifier } from "@/lib/qec/floquet-sonifier";
import { buildHoneycomb, runMonteCarlo, runSingleShot } from "./lattice";
import type {
  CodeFamily,
  Lattice,
  McPoint,
  Phase,
  ShotResult,
  ThresholdSweep,
} from "./types";

/** Module-owned play timer — not in React state. */
let playTimer: ReturnType<typeof setTimeout> | null = null;

function clearPlayTimer() {
  if (playTimer !== null) {
    clearTimeout(playTimer);
    playTimer = null;
  }
}

/**
 * Phase-onset pulse from the same store phase/round as the lattice highlight.
 * No second clock — only called from applyRound / pause / reset.
 */
function toneForPhase(
  phase: FloquetPhaseId | null | undefined,
  mode: "sustain" | "blip" | "silence",
  audioOn: boolean,
  round: number,
) {
  if (typeof window === "undefined") return;
  const s = getFloquetSonifier();
  if (!audioOn || !s.isEnabled()) {
    if (mode === "silence" || !audioOn) s.silence();
    return;
  }
  // Play tick and Step both fire one short pulse (no drone)
  if (mode === "silence") {
    s.setPhase(null, "silence", { round });
    return;
  }
  s.setPhase(phase ?? null, "blip", { round });
}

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
  /** @deprecated use isPlaying — kept for existing UI bindings */
  clockRunning: boolean;
  currentRound: number;
  isPlaying: boolean;
  /** Schedule phase-onset tones — default OFF. */
  scheduleAudioOn: boolean;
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
  stepRound: () => void;
  playSchedule: () => void;
  pauseSchedule: () => void;
  togglePlay: () => void;
  resetRound: () => void;
  setScheduleAudio: (on: boolean) => Promise<void>;
  activeEdgeIds: () => string[];
  currentPhaseLabel: () => string;
  playClock: () => void;
};

function applyRound(
  set: (partial: Partial<LabState>) => void,
  get: () => LabState,
  round: number,
  tone: "sustain" | "blip" | "none",
) {
  const ph = phaseAtRound(round);
  set({
    currentRound: round,
    activePhase: ph,
    highlightPhase: ph,
  });
  if (tone === "none") return;
  toneForPhase(ph, tone, get().scheduleAudioOn, round);
}

export const useLabStore = create<LabState>((set, get) => ({
  family: "floquet_honeycomb",
  size: 5,
  p: 0.03,
  periods: 6,
  mcShots: 120,
  seed: 7,
  activePhase: "R",
  highlightPhase: "R",
  compareSurface: true,
  lattice: buildHoneycomb(5),
  lastShot: null,
  mc: null,
  threshold: null,
  clockRunning: false,
  currentRound: 0,
  isPlaying: false,
  scheduleAudioOn: false,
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
      const r = runMonteCarlo(
        lattice,
        p,
        Math.max(40, Math.floor(mcShots / 2)),
        seed + i * 100,
      );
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

  stepRound: () => {
    clearPlayTimer();
    set({ isPlaying: false, clockRunning: false });
    applyRound(set, get, get().currentRound + 1, "blip");
  },

  playSchedule: () => {
    if (get().isPlaying) return;
    set({ isPlaying: true, clockRunning: true });
    // Pulse current phase, then each tick
    applyRound(set, get, get().currentRound, "blip");
    const tick = () => {
      if (!get().isPlaying) return;
      applyRound(set, get, get().currentRound + 1, "blip");
      playTimer = setTimeout(tick, ROUND_PLAYBACK_MS);
    };
    playTimer = setTimeout(tick, ROUND_PLAYBACK_MS);
  },

  pauseSchedule: () => {
    clearPlayTimer();
    set({ isPlaying: false, clockRunning: false });
    toneForPhase(null, "silence", get().scheduleAudioOn, get().currentRound);
    getFloquetSonifier().silence();
  },

  togglePlay: () => {
    if (get().isPlaying) get().pauseSchedule();
    else get().playSchedule();
  },

  resetRound: () => {
    clearPlayTimer();
    set({ isPlaying: false, clockRunning: false });
    applyRound(set, get, 0, "none");
    getFloquetSonifier().silence();
  },

  setScheduleAudio: async (on: boolean) => {
    const s = getFloquetSonifier();
    if (!on) {
      s.disable();
      set({ scheduleAudioOn: false });
      return;
    }
    const ok = await s.enable();
    if (!ok) {
      set({ scheduleAudioOn: false });
      return;
    }
    set({ scheduleAudioOn: true });
    // Do not auto-pulse on enable — wait for next Step / Play tick
  },

  activeEdgeIds: () => {
    const { lattice, activePhase } = get();
    if (!activePhase) return [];
    return activeGaugeEdgeIds(lattice.edges, activePhase);
  },

  currentPhaseLabel: () => {
    const ph = get().activePhase ?? phaseAtRound(get().currentRound);
    return phaseLabel(ph);
  },

  playClock: () => get().playSchedule(),
}));

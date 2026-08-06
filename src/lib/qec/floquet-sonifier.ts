/**
 * Floquet schedule phase-onset tones — UX cue only (not a physics observable).
 * One short quiet pulse per phase change (Step / Play tick). Default silent.
 * Completely separate from HaPPY sonifier.
 */

import type { Phase as FloquetPhase } from "@/lib/floquet-sim";

/** Fixed pitch-class frequencies (Hz): R lower, G mid, B higher. */
export const FLOQUET_PHASE_FREQ_HZ: Record<"R" | "G" | "B", number> = {
  R: 220.0, // A3
  G: 277.18, // C♯4
  B: 349.23, // F4
};

/** Full pulse length including decay (ms). */
export const FLOQUET_PULSE_MS = 140;

const ATTACK_S = 0.008;
const MASTER_GAIN = 0.06;

type Voices = {
  ctx: AudioContext;
  master: GainNode;
};

export type FloquetToneMode = "sustain" | "blip" | "silence";

export type FloquetToneOpts = {
  /** Kept for API compatibility with store; unused by pulse model. */
  round?: number;
};

export class FloquetSonifier {
  private voices: Voices | null = null;
  private enabled = false;
  /** Active one-shot voice — cut if a new phase arrives early. */
  private activeOsc: OscillatorNode | null = null;
  private activeEnv: GainNode | null = null;

  isEnabled(): boolean {
    return this.enabled;
  }

  /** User-gesture only. Creates AudioContext; no sound until setPhase. */
  async enable(): Promise<boolean> {
    try {
      if (this.enabled && this.voices) {
        if (this.voices.ctx.state === "suspended") {
          await this.voices.ctx.resume();
        }
        return true;
      }
      const W = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AC = W.AudioContext ?? W.webkitAudioContext;
      if (!AC) return false;

      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);

      this.voices = { ctx, master };
      this.enabled = true;
      if (ctx.state === "suspended") await ctx.resume();
      return true;
    } catch {
      this.disable();
      return false;
    }
  }

  disable(): void {
    this.cutPulse();
    this.enabled = false;
    const v = this.voices;
    this.voices = null;
    if (!v) return;
    try {
      v.master.disconnect();
      void v.ctx.close();
    } catch {
      /* teardown races */
    }
  }

  /** Immediate silence (Pause / Reset / Off). */
  silence(): void {
    this.cutPulse();
  }

  /**
   * Play one phase-onset pulse.
   * - blip | sustain → same short pulse (no drone)
   * - silence → cut
   */
  setPhase(
    phase: FloquetPhase | "R" | "G" | "B" | null,
    mode: FloquetToneMode,
    _opts: FloquetToneOpts = {},
  ): void {
    if (!this.enabled || !this.voices) return;
    if (!phase || mode === "silence") {
      this.silence();
      return;
    }
    this.playPulse(FLOQUET_PHASE_FREQ_HZ[phase]);
  }

  private cutPulse(): void {
    const osc = this.activeOsc;
    const env = this.activeEnv;
    this.activeOsc = null;
    this.activeEnv = null;
    if (!osc || !env || !this.voices) {
      try {
        osc?.stop();
        osc?.disconnect();
        env?.disconnect();
      } catch {
        /* ignore */
      }
      return;
    }
    const t = this.voices.ctx.currentTime;
    try {
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(Math.max(env.gain.value, 0.0001), t);
      env.gain.linearRampToValueAtTime(0, t + 0.012);
      osc.stop(t + 0.02);
      osc.disconnect();
      env.disconnect();
    } catch {
      try {
        osc.stop();
        osc.disconnect();
        env.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  private playPulse(freqHz: number): void {
    if (!this.voices) return;
    // Cut previous pulse if still ringing (fast Step)
    this.cutPulse();

    const { ctx, master } = this.voices;
    const t0 = ctx.currentTime;
    const dur = FLOQUET_PULSE_MS / 1000;

    const env = ctx.createGain();
    env.gain.value = 0;
    env.connect(master);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqHz, t0);
    osc.connect(env);

    // Short attack + decay to silence
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(1, t0 + ATTACK_S);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    osc.start(t0);
    osc.stop(t0 + dur + 0.02);

    this.activeOsc = osc;
    this.activeEnv = env;

    osc.onended = () => {
      if (this.activeOsc === osc) {
        this.activeOsc = null;
        this.activeEnv = null;
      }
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        /* ignore */
      }
    };
  }
}

let singleton: FloquetSonifier | null = null;

export function getFloquetSonifier(): FloquetSonifier {
  if (!singleton) singleton = new FloquetSonifier();
  return singleton;
}

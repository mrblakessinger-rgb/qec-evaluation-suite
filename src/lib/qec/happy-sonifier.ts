/**
 * HaPPY Layer C audio cue v2 — triad + soft-clip grit + light grain.
 * Driven only by live greedy recovery state (n_resolved 0..6).
 * Default silent until user gesture enables AudioContext.
 */

export type HappySonifyMode = "uniform" | "clustered" | "live";

export type HappySonifyState = {
  nResolved: number; // 0..6
  centralRecovered: boolean;
  /** Erased boundary count 0..10 — optional grain driver */
  erasedCount?: number;
  /** Stress mode if known; live panel uses "live" / omit */
  mode?: HappySonifyMode;
};

type Voices = {
  ctx: AudioContext;
  master: GainNode;
  preGain: GainNode;
  shaper: WaveShaperNode;
  oscs: OscillatorNode[];
  gains: GainNode[];
  noise: AudioBufferSourceNode;
  noiseFilter: BiquadFilterNode;
  noiseGain: GainNode;
};

const BASE_FREQS = [261.63, 329.63, 392.0]; // C major triad
/** Keep perceived loudness low and roughly flat after grit */
const TARGET_OUT = 0.04;

function makeSoftClipCurve(amount: number, samples = 1024): Float32Array {
  const k = 1 + amount * 24;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}

function setShaperCurve(shaper: WaveShaperNode, amount: number): void {
  // TS DOM lib Float32Array generic mismatch — assign via any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (shaper as any).curve = makeSoftClipCurve(amount);
}

export class HappySonifier {
  private voices: Voices | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  /** User-gesture only. Fails silent if AudioContext blocked. */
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
      master.gain.value = 0;
      master.connect(ctx.destination);

      const preGain = ctx.createGain();
      preGain.gain.value = 0.35;
      const shaper = ctx.createWaveShaper();
      setShaperCurve(shaper, 0);
      shaper.oversample = "2x";
      preGain.connect(shaper);
      shaper.connect(master);

      const oscs: OscillatorNode[] = [];
      const gains: GainNode[] = [];
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = BASE_FREQS[i];
        const g = ctx.createGain();
        g.gain.value = 0.28;
        o.connect(g);
        g.connect(preGain);
        o.start();
        oscs.push(o);
        gains.push(g);
      }

      const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.value = 1800;
      noiseFilter.Q.value = 0.7;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();

      this.voices = {
        ctx,
        master,
        preGain,
        shaper,
        oscs,
        gains,
        noise,
        noiseFilter,
        noiseGain,
      };
      this.enabled = true;
      if (ctx.state === "suspended") await ctx.resume();
      return true;
    } catch {
      this.voices = null;
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    if (!this.voices) return;
    const { ctx, master, oscs, noise } = this.voices;
    try {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0, t, 0.015);
      for (const o of oscs) {
        try {
          o.stop();
        } catch {
          /* stopped */
        }
      }
      try {
        noise.stop();
      } catch {
        /* stopped */
      }
      void ctx.close();
    } catch {
      /* fail silent */
    }
    this.voices = null;
  }

  update(state: HappySonifyState): void {
    if (!this.enabled || !this.voices) return;
    try {
      const { ctx, master, preGain, shaper, oscs, noiseGain } = this.voices;
      const n = Math.max(0, Math.min(6, state.nResolved | 0));
      const erased = Math.max(0, Math.min(10, state.erasedCount ?? 6 - n));
      const mode: HappySonifyMode = state.mode ?? "live";
      const t = ctx.currentTime;

      const detuneCents = ((6 - n) * 35) / 6;
      const signs = [0, 1, -1];
      oscs.forEach((o, i) => {
        const cents =
          signs[i] * detuneCents +
          (!state.centralRecovered && n < 6 ? signs[i] * 4 : 0);
        o.detune.cancelScheduledValues(t);
        o.detune.setTargetAtTime(cents, t, 0.08);
        o.frequency.setTargetAtTime(BASE_FREQS[i], t, 0.08);
      });

      // Soft-clip grit (dirt, not loudness)
      const grit = (6 - n) / 6;
      setShaperCurve(shaper, grit);
      const driveBoost = 0.28 + grit * 0.55;
      preGain.gain.cancelScheduledValues(t);
      preGain.gain.setTargetAtTime(driveBoost, t, 0.08);
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(TARGET_OUT * (0.85 + 0.15 * (n / 6)), t, 0.08);

      // Grain: stronger uniform / more erasures; weaker clustered
      let grain = grit * 0.06 + (erased / 10) * 0.05;
      if (mode === "uniform") grain *= 1.45;
      else if (mode === "clustered") grain *= 0.55;
      grain = Math.min(0.14, grain);
      if (n === 6) grain = 0;

      noiseGain.gain.cancelScheduledValues(t);
      noiseGain.gain.setTargetAtTime(grain, t, 0.08);
    } catch {
      /* fail silent */
    }
  }
}

let singleton: HappySonifier | null = null;

export function getHappySonifier(): HappySonifier {
  if (!singleton) singleton = new HappySonifier();
  return singleton;
}

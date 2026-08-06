import { useEffect, useMemo, useRef, useState } from "react";
import type { SurfaceMetric } from "@/lib/data/types";
import { cn, fmtSci } from "@/lib/utils";
import { Volume2, VolumeX } from "lucide-react";

function interpolatePL(metrics: SurfaceMetric[], d: number, p: number) {
  const series = metrics
    .filter((m) => m.distance === d)
    .sort((a, b) => a.p_physical - b.p_physical);
  if (!series.length) return { pL: 0, R: 0 };
  if (p <= series[0].p_physical) {
    const m = series[0];
    const pL = Math.max(m.p_logical, 1e-12);
    return { pL, R: m.p_physical / pL };
  }
  if (p >= series[series.length - 1].p_physical) {
    const m = series[series.length - 1];
    const pL = Math.max(m.p_logical, 1e-12);
    return { pL, R: m.p_physical / pL };
  }
  for (let i = 0; i < series.length - 1; i++) {
    const a = series[i];
    const b = series[i + 1];
    if (p >= a.p_physical && p <= b.p_physical) {
      const t = (p - a.p_physical) / (b.p_physical - a.p_physical);
      const logA = Math.log(Math.max(a.p_logical, 1e-12));
      const logB = Math.log(Math.max(b.p_logical, 1e-12));
      const pL = Math.exp(logA + t * (logB - logA));
      return { pL, R: p / pL };
    }
  }
  return { pL: 0, R: 0 };
}

export function SonifyPanel({ metrics }: { metrics: SurfaceMetric[] }) {
  const distances = useMemo(
    () => [...new Set(metrics.map((m) => m.distance))].sort((a, b) => a - b),
    [metrics],
  );
  const [enabled, setEnabled] = useState(false);
  const [d, setD] = useState(distances[1] ?? distances[0] ?? 5);
  const [p, setP] = useState(0.005);
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{
    osc: OscillatorNode[];
    gain: GainNode;
    noise: AudioBufferSourceNode | null;
    noiseGain: GainNode | null;
  } | null>(null);

  const { pL, R } = interpolatePL(metrics, d, p);
  const collapse = R < 1;

  useEffect(() => {
    if (!enabled) {
      stopAudio(ctxRef, nodesRef);
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = ctxRef.current ?? new Ctx();
    ctxRef.current = ctx;
    void ctx.resume();

    stopAudio(ctxRef, nodesRef, false);

    const master = ctx.createGain();
    master.gain.value = 0.08;
    master.connect(ctx.destination);

    // Map R: high R (good suppression) → consonant triad; low R → detune + noise
    const base = 220;
    const detune = Math.max(0, 1 - Math.min(R, 4) / 4) * 40;
    const freqs = [base, base * (5 / 4), base * (3 / 2)].map((f, i) => f + (i - 1) * detune);

    const oscs = freqs.map((f) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.35;
      o.connect(g);
      g.connect(master);
      o.start();
      return o;
    });

    // Noise floor rises as R drops below 1
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = collapse ? Math.min(0.25, (1 - R) * 0.4) : 0.01;
    const bufferSize = 2 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();

    nodesRef.current = { osc: oscs, gain: master, noise, noiseGain };

    return () => stopAudio(ctxRef, nodesRef, false);
  }, [enabled, d, p, R, collapse]);

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
            Optional · Data sonification
          </div>
          <h2 className="text-lg font-semibold tracking-tight">Audio telemetry (Web Audio)</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Maps continuous suppression ratio R = p / p_L from Phase 1 Stim curves to chord detune +
            noise floor. Not a coherence meter — optional sensory layer on real telemetry. Default off.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnabled((e) => !e)}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition",
            enabled
              ? "border-primary/50 bg-primary/15 text-primary"
              : "border-border bg-surface-2 text-muted hover:text-fg",
          )}
        >
          {enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {enabled ? "Audio on" : "Enable audio telemetry"}
        </button>
      </div>

      <div className="space-y-5 p-4 sm:p-6">
        <div>
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>Physical error rate p</span>
            <span className="mono text-fg">{p.toFixed(4)}</span>
          </div>
          <input
            type="range"
            min={0.001}
            max={0.012}
            step={0.0005}
            value={p}
            onChange={(e) => setP(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <div className="mt-1 flex justify-between text-[11px] text-muted-2">
            <span>Clean · harmonic</span>
            <span>Dissonant · noise</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Distance d</span>
          {distances.map((dist) => (
            <button
              key={dist}
              type="button"
              onClick={() => setD(dist)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                d === dist
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-surface-2 text-muted hover:text-fg",
              )}
            >
              d={dist}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-2/50 p-3">
            <div className="text-[11px] text-muted">p_L (interp.)</div>
            <div className="mono mt-1 text-lg font-semibold">{fmtSci(pL, 2)}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/50 p-3">
            <div className="text-[11px] text-muted">R = p / p_L</div>
            <div className="mono mt-1 text-lg font-semibold">{fmtSci(R, 2)}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/50 p-3">
            <div className="text-[11px] text-muted">Status</div>
            <div
              className={cn(
                "mt-1 text-sm font-semibold",
                collapse ? "text-danger" : "text-ok",
              )}
            >
              {collapse ? "Logical collapse (R < 1)" : "Suppression (R ≥ 1)"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function stopAudio(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  nodesRef: React.MutableRefObject<{
    osc: OscillatorNode[];
    gain: GainNode;
    noise: AudioBufferSourceNode | null;
    noiseGain: GainNode | null;
  } | null>,
  close = true,
) {
  const n = nodesRef.current;
  if (n) {
    for (const o of n.osc) {
      try {
        o.stop();
        o.disconnect();
      } catch {
        /* ignore */
      }
    }
    try {
      n.noise?.stop();
      n.noise?.disconnect();
      n.noiseGain?.disconnect();
      n.gain.disconnect();
    } catch {
      /* ignore */
    }
    nodesRef.current = null;
  }
  if (close && ctxRef.current) {
    void ctxRef.current.close();
    ctxRef.current = null;
  }
}

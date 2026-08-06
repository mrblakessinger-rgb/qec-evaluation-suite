import { Activity, Pause, Play, RefreshCw, RotateCcw, SkipForward } from "lucide-react";
import {
  ROUND_PLAYBACK_MS,
  phaseAtRound,
  phaseLabel,
} from "@/lib/floquet-sim";
import {
  FLOQUET_PHASE_FREQ_HZ,
  FLOQUET_PULSE_MS,
} from "@/lib/qec/floquet-sonifier";
import { useLabStore } from "@/lib/qec/store";
import { FAMILY_LABELS, type CodeFamily } from "@/lib/qec/types";
import { cn } from "@/lib/utils";

/**
 * Left-column Experiment Controls for the Educational explorer.
 * Order (bottom): … → Sweep thresholds → Play R→G→B clock → Schedule audio.
 */
export function ControlPanel() {
  const family = useLabStore((s) => s.family);
  const size = useLabStore((s) => s.size);
  const p = useLabStore((s) => s.p);
  const periods = useLabStore((s) => s.periods);
  const mcShots = useLabStore((s) => s.mcShots);
  const highlightPhase = useLabStore((s) => s.highlightPhase);
  const compareSurface = useLabStore((s) => s.compareSurface);
  const lattice = useLabStore((s) => s.lattice);
  const currentRound = useLabStore((s) => s.currentRound);
  const isPlaying = useLabStore((s) => s.isPlaying);
  const scheduleAudioOn = useLabStore((s) => s.scheduleAudioOn);
  const activePhase = useLabStore((s) => s.activePhase);
  const setFamily = useLabStore((s) => s.setFamily);
  const setSize = useLabStore((s) => s.setSize);
  const setP = useLabStore((s) => s.setP);
  const setPeriods = useLabStore((s) => s.setPeriods);
  const setMcShots = useLabStore((s) => s.setMcShots);
  const setHighlightPhase = useLabStore((s) => s.setHighlightPhase);
  const setCompareSurface = useLabStore((s) => s.setCompareSurface);
  const singleShot = useLabStore((s) => s.singleShot);
  const reseed = useLabStore((s) => s.reseed);
  const runMc = useLabStore((s) => s.runMc);
  const sweepThresholds = useLabStore((s) => s.sweepThresholds);
  const stepRound = useLabStore((s) => s.stepRound);
  const togglePlay = useLabStore((s) => s.togglePlay);
  const resetRound = useLabStore((s) => s.resetRound);
  const setScheduleAudio = useLabStore((s) => s.setScheduleAudio);

  const phase = activePhase ?? phaseAtRound(currentRound);

  return (
    <div className="panel space-y-4 p-4" data-testid="experiment-controls">
      <div>
        <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
          Experiment controls
        </p>
        <h3 className="text-sm font-semibold">Noise & schedule</h3>
        <p className="mono mt-1 text-[11px] text-fg-muted">
          round {currentRound} · {phaseLabel(phase)}
        </p>
      </div>

      <label className="block space-y-1.5 text-xs">
        <span className="text-fg-muted">Code family</span>
        <select
          value={family}
          onChange={(e) => setFamily(e.target.value as CodeFamily)}
          className="w-full rounded-md border border-border bg-bg-elevated px-2 py-2 text-sm text-fg"
        >
          {(Object.keys(FAMILY_LABELS) as CodeFamily[]).map((k) => (
            <option key={k} value={k}>
              {FAMILY_LABELS[k]}
            </option>
          ))}
        </select>
      </label>

      <Slider
        label="Lattice size"
        value={size}
        min={3}
        max={7}
        step={1}
        display={`${size} · n=${lattice.n} · k≈${lattice.k}`}
        onChange={setSize}
      />
      <Slider
        label="Physical error rate p"
        value={p}
        min={0.001}
        max={0.12}
        step={0.001}
        display={p.toFixed(3)}
        onChange={setP}
      />
      <Slider
        label="Floquet periods"
        value={periods}
        min={1}
        max={12}
        step={1}
        display={String(periods)}
        onChange={setPeriods}
      />
      <Slider
        label="Monte Carlo shots"
        value={mcShots}
        min={20}
        max={400}
        step={20}
        display={String(mcShots)}
        onChange={setMcShots}
      />

      <div className="space-y-2">
        <div className="text-xs text-fg-muted">Highlight phase (2-body gauges)</div>
        <div className="flex flex-wrap gap-1.5">
          {(["All", "R", "G", "B"] as const).map((ph) => (
            <button
              key={ph}
              type="button"
              onClick={() => setHighlightPhase(ph)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium",
                highlightPhase === ph
                  ? "border-accent/50 bg-accent/15 text-accent"
                  : "border-border bg-bg-subtle text-fg-muted",
              )}
            >
              {ph}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-fg-muted">
        <input
          type="checkbox"
          checked={compareSurface}
          onChange={(e) => setCompareSurface(e.target.checked)}
          className="accent-accent"
        />
        Compare Floquet vs static surface in threshold sweep
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={singleShot}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 py-2 text-xs font-medium hover:border-border-strong"
        >
          <Activity className="size-3.5" />
          Single shot
        </button>
        <button
          type="button"
          onClick={reseed}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 py-2 text-xs font-medium hover:border-border-strong"
        >
          <RefreshCw className="size-3.5" />
          Reseed
        </button>
      </div>

      <button
        type="button"
        onClick={runMc}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2.5 text-sm font-semibold text-accent-fg hover:brightness-110"
      >
        <Play className="size-4" />
        Run Monte Carlo
      </button>

      <button
        type="button"
        onClick={sweepThresholds}
        className="w-full rounded-md border border-border bg-bg-subtle px-3 py-2.5 text-xs font-medium hover:border-border-strong"
      >
        Sweep thresholds
      </button>

      {/* —— Clock + Schedule audio (exact placement: audio directly under Play) —— */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={stepRound}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-bg-subtle px-2.5 py-2 text-[11px] font-medium hover:border-border-strong"
          >
            <SkipForward className="size-3.5" />
            Step
          </button>
          <button
            type="button"
            onClick={resetRound}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-bg-subtle px-2.5 py-2 text-[11px] font-medium hover:border-border-strong"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={togglePlay}
          className={cn(
            "flex w-full min-h-[44px] items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-xs font-semibold",
            isPlaying
              ? "border-accent/40 bg-accent/15 text-accent"
              : "border-border bg-bg-subtle hover:border-border-strong",
          )}
        >
          {isPlaying ? (
            <>
              <Pause className="size-3.5" />
              Pause R→G→B clock
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              Play R→G→B clock
            </>
          )}
        </button>

        {/* REQUIRED: full-width Schedule audio row immediately below Play */}
        <div
          id="schedule-audio-control"
          data-testid="schedule-audio-control"
          className="w-full space-y-1.5 rounded-md border border-accent/30 bg-accent/5 p-2"
        >
          <div className="text-[12px] font-medium text-fg">Schedule audio</div>
          <div
            className="grid w-full grid-cols-2 gap-1 rounded-md border border-border bg-bg p-1"
            role="group"
            aria-label="Schedule audio Off or On"
          >
            <button
              type="button"
              onClick={() => void setScheduleAudio(false)}
              className={cn(
                "min-h-[44px] w-full rounded-md text-sm font-semibold transition",
                !scheduleAudioOn
                  ? "bg-bg-elevated text-fg shadow-sm"
                  : "text-fg-muted hover:text-fg",
              )}
            >
              Off
            </button>
            <button
              type="button"
              onClick={() => void setScheduleAudio(true)}
              className={cn(
                "min-h-[44px] w-full rounded-md text-sm font-semibold transition",
                scheduleAudioOn
                  ? "bg-accent text-accent-fg shadow-sm"
                  : "text-fg-muted hover:text-fg",
              )}
            >
              On
            </button>
          </div>
          <p className="text-[12px] leading-snug text-fg-muted">
            Phase-onset tones (UX cue, not a physics observable)
          </p>
          <p className="text-[10px] text-fg-subtle">
            {FLOQUET_PULSE_MS} ms pulse · R {FLOQUET_PHASE_FREQ_HZ.R} / G{" "}
            {FLOQUET_PHASE_FREQ_HZ.G} / B {FLOQUET_PHASE_FREQ_HZ.B} Hz ·{" "}
            {ROUND_PLAYBACK_MS} ms/round · default off
          </p>
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-fg-muted">{label}</span>
        <span className="mono text-fg">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-accent"
      />
    </label>
  );
}

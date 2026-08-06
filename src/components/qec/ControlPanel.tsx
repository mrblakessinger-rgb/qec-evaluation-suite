import { Activity, Play, RefreshCw } from "lucide-react";
import { useLabStore } from "@/lib/qec/store";
import { FAMILY_LABELS, type CodeFamily } from "@/lib/qec/types";
import { cn } from "@/lib/utils";

export function ControlPanel() {
  const family = useLabStore((s) => s.family);
  const size = useLabStore((s) => s.size);
  const p = useLabStore((s) => s.p);
  const periods = useLabStore((s) => s.periods);
  const mcShots = useLabStore((s) => s.mcShots);
  const highlightPhase = useLabStore((s) => s.highlightPhase);
  const compareSurface = useLabStore((s) => s.compareSurface);
  const lattice = useLabStore((s) => s.lattice);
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
  const playClock = useLabStore((s) => s.playClock);

  return (
    <div className="panel space-y-4 p-4">
      <div>
        <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
          Experiment controls
        </p>
        <h3 className="text-sm font-semibold">Noise & schedule</h3>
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

      <button
        type="button"
        onClick={playClock}
        className="w-full rounded-md border border-border bg-bg-subtle px-3 py-2.5 text-xs font-medium hover:border-border-strong"
      >
        ▶ Play R→G→B clock
      </button>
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

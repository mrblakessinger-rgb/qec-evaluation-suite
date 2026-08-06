import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HappyCodeMetrics } from "@/lib/data/types";
import {
  assertDepth1Topology,
  buildHappyDepth1Graph,
  greedyRecover,
} from "@/lib/qec/happy-decoder";
import { getHappySonifier } from "@/lib/qec/happy-sonifier";
import { cn, fmtNum, fmtSci } from "@/lib/utils";

/** Phase 3 honesty banner (shared finite-network wording). */
export const HAPPY_HONESTY_BANNER =
  "Empirical greedy recovery rates for a finite network. Pure-pentagon HaPPY has no asymptotic erasure threshold.";

export function HappyTelemetryPanel({ data }: { data: HappyCodeMetrics }) {
  const depth =
    data.network_depth ??
    data.topology.network_depth ??
    (data.topology.network.includes("depth1") || data.topology.network.includes("depth_1")
      ? 1
      : data.topology.n_faces > 1
        ? 1
        : 0);

  const points = data.monte_carlo.points;
  const chartRows = points.map((p) => ({
    p: p.p_erase,
    central: p.central_bulk_recovery_rate,
    full: p.full_multibulk_recovery_rate,
  }));

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-xs leading-relaxed text-fg sm:text-sm"
      >
        <span className="font-semibold text-warn">Honesty · HaPPY </span>
        {HAPPY_HONESTY_BANNER}
      </div>

      <div className="rounded-xl border border-border bg-bg-subtle/40 p-4">
        <div className="text-[11px] font-semibold tracking-[0.12em] text-accent uppercase">
          HaPPY · Phase 1 telemetry
        </div>
        <p className="mt-1 text-sm text-fg-muted">{data.framing}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="chip">n = {data.n}</span>
          <span className="chip">k = {data.k}</span>
          <span className="chip">network_depth = {depth}</span>
          <span className="chip">{data.topology.network}</span>
          {data.gate_p1 ? (
            <span
              className={
                data.gate_p1.pass
                  ? "rounded-full border border-ok/40 bg-ok/10 px-2.5 py-0.5 text-[11px] font-medium text-ok"
                  : "rounded-full border border-danger/40 bg-danger/10 px-2.5 py-0.5 text-[11px] font-medium text-danger"
              }
            >
              Gate P1: {data.gate_p1.pass ? "PASS" : "FAIL"} @ p=
              {data.gate_p1.p_erase} (central={data.gate_p1.central_bulk_recovery_rate}, full=
              {data.gate_p1.full_multibulk_recovery_rate})
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-[11px] text-fg-subtle">
          Decoder: {data.decoder.name} · trials/point={data.monte_carlo.n_trials_per_point} · seed=
          {data.monte_carlo.seed} · frozen MC telemetry (JSON)
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-bg p-3 sm:p-4">
          <div className="mb-2 text-sm font-medium">Greedy recovery rate vs p_erase</div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="p"
                  type="number"
                  domain={[0, 0.5]}
                  tickFormatter={(v) => String(v)}
                  stroke="var(--color-fg-subtle)"
                  tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 1]}
                  tickFormatter={(v) => fmtNum(Number(v), 2)}
                  stroke="var(--color-fg-subtle)"
                  tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                  width={40}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--color-bg-elevated)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, name: string) => [fmtSci(v, 3), name]}
                  labelFormatter={(l) => `p_erase = ${l}`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="central"
                  name="central bulk"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="full"
                  name="full multi-bulk"
                  stroke="var(--color-phase-r)"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[320px] text-left text-xs">
            <thead className="bg-bg-subtle text-fg-muted">
              <tr>
                <th className="px-3 py-2 font-medium">p_erase</th>
                <th className="px-3 py-2 font-medium">central_bulk</th>
                <th className="px-3 py-2 font-medium">full_multibulk</th>
                <th className="px-3 py-2 font-medium">trials</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.p_erase} className="border-t border-border/70">
                  <td className="mono px-3 py-2">{p.p_erase}</td>
                  <td className="mono px-3 py-2">
                    {fmtNum(p.central_bulk_recovery_rate, 3)}
                  </td>
                  <td className="mono px-3 py-2">
                    {fmtNum(p.full_multibulk_recovery_rate, 3)}
                  </td>
                  <td className="mono px-3 py-2">{p.n_trials}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** Interactive depth-1 Poincaré + live Phase 1 greedy decoder (Phase 2b). */
export function PoincareDepth1Visualizer({
  nBoundary,
  kBulk,
}: {
  nBoundary: number;
  kBulk: number;
}) {
  const net = useMemo(() => {
    const g = buildHappyDepth1Graph();
    assertDepth1Topology(g);
    return g;
  }, []);

  const [erased, setErased] = useState<Set<number>>(() => new Set());
  const [pRand, setPRand] = useState(0.3);
  const [audioOn, setAudioOn] = useState(false);

  const recovery = useMemo(
    () => greedyRecover(net, [...erased]),
    [net, erased],
  );

  // Sonify only when ON and decoder state changes (same chips as visuals)
  useEffect(() => {
    const s = getHappySonifier();
    if (!audioOn) {
      s.disable();
      return;
    }
    s.update({
      nResolved: recovery.nResolved,
      centralRecovered: recovery.centralBulkRecovered,
      erasedCount: erased.size,
      mode: "live",
    });
  }, [audioOn, recovery.nResolved, recovery.centralBulkRecovered, erased.size]);

  useEffect(() => {
    return () => {
      getHappySonifier().disable();
    };
  }, []);

  const toggleAudio = async () => {
    const s = getHappySonifier();
    if (audioOn) {
      s.disable();
      setAudioOn(false);
      return;
    }
    // User gesture path — AudioContext may only start here
    const ok = await s.enable();
    if (!ok) {
      setAudioOn(false);
      return;
    }
    s.update({
      nResolved: recovery.nResolved,
      centralRecovered: recovery.centralBulkRecovered,
      erasedCount: erased.size,
      mode: "live",
    });
    setAudioOn(true);
  };

  const toggle = (i: number) => {
    setErased((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const reset = () => setErased(new Set());

  const randomize = () => {
    const next = new Set<number>();
    for (let i = 0; i < net.nPhysical; i++) {
      if (Math.random() < pRand) next.add(i);
    }
    setErased(next);
  };

  const size = 360;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.46;
  const centerR = R * 0.22;
  const outerR = R * 0.62;
  const centerPts = regularPentagon(cx, cy, centerR, -Math.PI / 2);
  const outerCenters = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return {
      x: cx + Math.cos(a) * outerR * 0.72,
      y: cy + Math.sin(a) * outerR * 0.72,
      a,
      faceId: i + 1,
    };
  });

  const faceRecovered = (f: number) => recovery.resolvedFaces.includes(f);
  const erasedList = [...erased].sort((a, b) => a - b);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-border bg-bg">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="mx-auto h-auto w-full max-w-md"
          role="img"
          aria-label="Interactive depth-1 HaPPY network — click boundary legs to erase"
        >
          <circle cx={cx} cy={cy} r={R} fill="#0a0a0b" stroke="var(--color-border-strong)" />
          <circle
            cx={cx}
            cy={cy}
            r={R * 0.7}
            fill="none"
            stroke="var(--color-border)"
            strokeDasharray="3 4"
          />

          {outerCenters.map((o, i) => (
            <line
              key={`rad-${i}`}
              x1={cx}
              y1={cy}
              x2={o.x}
              y2={o.y}
              stroke="var(--color-accent-dim)"
              strokeOpacity={0.55}
              strokeWidth={1.5}
            />
          ))}
          {outerCenters.map((o, i) => {
            const n = outerCenters[(i + 1) % 5];
            return (
              <line
                key={`circ-${i}`}
                x1={o.x}
                y1={o.y}
                x2={n.x}
                y2={n.y}
                stroke="var(--color-phase-b)"
                strokeOpacity={0.5}
                strokeWidth={1.5}
              />
            );
          })}

          {outerCenters.map((o, i) => {
            const ok = faceRecovered(o.faceId);
            const pts = regularPentagon(o.x, o.y, R * 0.16, o.a);
            return (
              <g key={`out-${i}`}>
                <polygon
                  points={pts}
                  fill={ok ? "rgba(94,234,212,0.22)" : "rgba(113,113,122,0.12)"}
                  stroke={ok ? "var(--color-accent)" : "var(--color-fg-subtle)"}
                  strokeWidth={1.4}
                />
                <text
                  x={o.x}
                  y={o.y + 3}
                  textAnchor="middle"
                  fontSize={9}
                  fill={ok ? "var(--color-accent)" : "var(--color-fg-subtle)"}
                >
                  T{o.faceId}
                </text>
              </g>
            );
          })}

          {(() => {
            const ok = faceRecovered(0);
            return (
              <>
                <polygon
                  points={centerPts}
                  fill={ok ? "rgba(94,234,212,0.28)" : "rgba(113,113,122,0.14)"}
                  stroke={ok ? "var(--color-accent)" : "var(--color-fg-subtle)"}
                  strokeWidth={1.8}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={ok ? "var(--color-accent)" : "var(--color-fg-subtle)"}
                />
                <text
                  x={cx}
                  y={cy - centerR - 8}
                  textAnchor="middle"
                  fill={ok ? "var(--color-accent)" : "var(--color-fg-subtle)"}
                  fontSize={10}
                >
                  T₀ bulk
                </text>
              </>
            );
          })()}

          {Array.from({ length: nBoundary }, (_, i) => {
            const a =
              -Math.PI / 2 + (i * 2 * Math.PI) / nBoundary + Math.PI / nBoundary;
            const x1 = cx + Math.cos(a) * (R * 0.88);
            const y1 = cy + Math.sin(a) * (R * 0.88);
            const x2 = cx + Math.cos(a) * R;
            const y2 = cy + Math.sin(a) * R;
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;
            const isErased = erased.has(i);
            return (
              <g key={`b-${i}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isErased ? "var(--color-error)" : "var(--color-syndrome)"}
                  strokeWidth={isErased ? 2.2 : 3}
                  strokeLinecap="round"
                  strokeDasharray={isErased ? "4 3" : undefined}
                />
                <circle
                  cx={midX}
                  cy={midY}
                  r={10}
                  fill={isErased ? "rgba(251,113,133,0.25)" : "rgba(251,191,36,0.2)"}
                  stroke={isErased ? "var(--color-error)" : "var(--color-syndrome)"}
                  strokeWidth={1}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Boundary leg ${i}${isErased ? " erased" : " active"}`}
                  onClick={() => toggle(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggle(i);
                    }
                  }}
                />
                <text
                  x={cx + Math.cos(a) * (R * 0.78)}
                  y={cy + Math.sin(a) * (R * 0.78) + 3}
                  textAnchor="middle"
                  fontSize={8}
                  fill={isErased ? "var(--color-error)" : "var(--color-syndrome)"}
                  className="pointer-events-none"
                >
                  {i}
                </text>
              </g>
            );
          })}

          <text x={cx} y={size - 14} textAnchor="middle" fill="var(--color-fg-subtle)" fontSize={11}>
            {`Depth-1 live · n=${nBoundary} · k=${kBulk} · click rim legs to erase`}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium hover:border-border-strong"
        >
          Reset erasures
        </button>
        <button
          type="button"
          onClick={randomize}
          className="rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium hover:border-border-strong"
        >
          Randomize @ p
        </button>
        <label className="flex items-center gap-1.5 text-xs text-fg-muted">
          p=
          <input
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={pRand}
            onChange={(e) => setPRand(Math.min(1, Math.max(0, Number(e.target.value) || 0)))}
            className="w-16 rounded border border-border bg-bg px-1.5 py-1 mono text-fg"
          />
        </label>

        <div className="ml-auto inline-flex items-center gap-2 rounded-md border border-border bg-bg-subtle px-2 py-1">
          <span className="text-[11px] text-fg-muted">Audio cue (recovery state)</span>
          <div className="inline-flex rounded-full border border-border bg-bg p-0.5" role="group" aria-label="Audio Off or On">
            <button
              type="button"
              onClick={() => {
                if (audioOn) void toggleAudio();
              }}
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                !audioOn ? "bg-bg-subtle text-fg" : "text-fg-muted",
              )}
            >
              Off
            </button>
            <button
              type="button"
              onClick={() => {
                if (!audioOn) void toggleAudio();
              }}
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                audioOn ? "bg-accent text-accent-fg" : "text-fg-muted",
              )}
            >
              On
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-bg-subtle/40 p-3 text-xs">
        <div className="text-sm font-medium text-fg">Live greedy recovery</div>
        <p className="text-fg-muted">
          Recoverable under greedy decoding (combinatorial Phase 1 rules). Finite-size
          empirical behavior only. Audio is an optional cue; visuals stay primary.
        </p>
        <div className="flex flex-wrap gap-2">
          <span className="chip">
            erased {erased.size}/{net.nPhysical}
          </span>
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
              recovery.centralBulkRecovered
                ? "border-ok/40 bg-ok/10 text-ok"
                : "border-danger/40 bg-danger/10 text-danger",
            )}
          >
            central T₀: {recovery.centralBulkRecovered ? "yes" : "no"}
          </span>
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
              recovery.fullMultibulkRecovered
                ? "border-ok/40 bg-ok/10 text-ok"
                : "border-danger/40 bg-danger/10 text-danger",
            )}
          >
            full multi-bulk: {recovery.fullMultibulkRecovered ? "yes" : "no"}
          </span>
          <span className="chip">cells recovered {recovery.nResolved}/6</span>
        </div>
        <div className="mono text-[11px] text-fg-muted">
          erased legs: {erasedList.length === 0 ? "none" : erasedList.join(", ")}
        </div>
      </div>
    </div>
  );
}

function regularPentagon(cx: number, cy: number, r: number, rot: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5;
    pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`);
  }
  return pts.join(" ");
}

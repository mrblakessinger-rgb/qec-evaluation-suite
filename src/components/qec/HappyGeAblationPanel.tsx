import { useState } from "react";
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
import type { HappyGeAblationMetrics } from "@/lib/data/types";
import { HAPPY_HONESTY_BANNER } from "@/components/qec/HappyTelemetryPanel";
import { cn, fmtNum } from "@/lib/utils";

/**
 * Phase C / C2 — matched greedy vs GF(2) GE ablation.
 * Default series: depth-1. Optional depth-2 tab. Honesty banner unchanged.
 */
export function HappyGeAblationPanel({
  data,
  dataDepth2,
}: {
  data: HappyGeAblationMetrics;
  dataDepth2?: HappyGeAblationMetrics | null;
}) {
  const [depth, setDepth] = useState<1 | 2>(1);
  const active =
    depth === 2 && dataDepth2 ? dataDepth2 : data;
  const points = active.monte_carlo.points;
  const chartRows = points.map((p) => ({
    p: p.p_erase,
    greedy_c: p.greedy_central,
    greedy_f: p.greedy_full,
    ge_c: p.ge_central,
    ge_f: p.ge_full,
  }));

  const gate = active.gate_c2_0 ?? active.gate_c0;
  const meanFaces =
    active.mean_face_count ??
    active.monte_carlo.mean_face_count ??
    points[0]?.mean_face_count ??
    active.n_faces;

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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold tracking-[0.12em] text-accent uppercase">
            Phase C · Matched greedy vs GE ablation
          </div>
          {dataDepth2 ? (
            <div
              className="inline-flex rounded-full border border-border bg-bg p-0.5"
              role="group"
              aria-label="Ablation network depth"
            >
              <button
                type="button"
                onClick={() => setDepth(1)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                  depth === 1 ? "bg-accent text-accent-fg" : "text-fg-muted",
                )}
              >
                Depth 1
              </button>
              <button
                type="button"
                onClick={() => setDepth(2)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                  depth === 2 ? "bg-accent text-accent-fg" : "text-fg-muted",
                )}
              >
                Depth 2
              </button>
            </div>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-fg-muted">{active.framing}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="chip">n = {active.n}</span>
          <span className="chip">k = {active.k}</span>
          <span className="chip">depth = {active.network_depth}</span>
          {meanFaces != null ? (
            <span className="chip">mean faces = {meanFaces}</span>
          ) : null}
          <span className="chip">
            trials = {active.monte_carlo.n_trials_per_point} · seed ={" "}
            {active.monte_carlo.seed}
          </span>
          {gate ? (
            <span
              className={
                gate.pass
                  ? "rounded-full border border-ok/40 bg-ok/10 px-2.5 py-0.5 text-[11px] font-medium text-ok"
                  : "rounded-full border border-danger/40 bg-danger/10 px-2.5 py-0.5 text-[11px] font-medium text-danger"
              }
            >
              Gate {active.network_depth === 2 ? "C2-0" : "C0"}:{" "}
              {gate.pass ? "PASS" : "FAIL"} @ p=0 (greedy {gate.greedy_central}/
              {gate.greedy_full}, GE {gate.ge_central}/{gate.ge_full})
            </span>
          ) : null}
        </div>
        {active.dominance ? (
          <p className="mt-2 text-[11px] text-fg-subtle">{active.dominance.note}</p>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-bg p-3 sm:p-4">
          <div className="mb-2 text-sm font-medium">
            Recovery vs p_erase — Greedy vs GE (depth {active.network_depth})
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="p"
                  type="number"
                  domain={[0, 0.5]}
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
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="greedy_c"
                  name="Greedy central"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="ge_c"
                  name="GE central"
                  stroke="#a78bfa"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="greedy_f"
                  name="Greedy full"
                  stroke="var(--color-accent)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="ge_f"
                  name="GE full"
                  stroke="#a78bfa"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[420px] text-left text-xs">
            <thead className="bg-bg-subtle text-fg-muted">
              <tr>
                {[
                  "p_erase",
                  "greedy_c",
                  "greedy_f",
                  "ge_c",
                  "ge_f",
                  "faces",
                ].map((h) => (
                  <th key={h} className="px-2 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((row) => (
                <tr key={row.p_erase} className="border-t border-border/70">
                  <td className="mono px-2 py-1.5">{row.p_erase}</td>
                  <td className="mono px-2 py-1.5">
                    {fmtNum(row.greedy_central, 3)}
                  </td>
                  <td className="mono px-2 py-1.5">{fmtNum(row.greedy_full, 3)}</td>
                  <td className="mono px-2 py-1.5">{fmtNum(row.ge_central, 3)}</td>
                  <td className="mono px-2 py-1.5">{fmtNum(row.ge_full, 3)}</td>
                  <td className="mono px-2 py-1.5">
                    {row.mean_face_count ?? meanFaces ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-border px-3 py-2 text-[10px] text-fg-subtle">
            Source:{" "}
            <span className="mono">
              /data/happy_ge_ablation_metrics
              {active.network_depth === 2 ? "_depth2" : ""}.json
            </span>{" "}
            · matched · seed {active.monte_carlo.seed}
          </p>
        </div>
      </div>
    </div>
  );
}

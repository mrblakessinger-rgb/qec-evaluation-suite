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
import { fmtNum } from "@/lib/utils";

/**
 * Phase C — matched greedy vs GF(2) GE erasure ablation (depth-1 only).
 * Frozen JSON telemetry; does not replace live greedy canvas / stress panel.
 */
export function HappyGeAblationPanel({ data }: { data: HappyGeAblationMetrics }) {
  const points = data.monte_carlo.points;
  const chartRows = points.map((p) => ({
    p: p.p_erase,
    greedy_c: p.greedy_central,
    greedy_f: p.greedy_full,
    ge_c: p.ge_central,
    ge_f: p.ge_full,
  }));

  const gate = data.gate_c0;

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
          Phase C · Matched greedy vs GE ablation
        </div>
        <p className="mt-1 text-sm text-fg-muted">{data.framing}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="chip">n = {data.n}</span>
          <span className="chip">k = {data.k}</span>
          <span className="chip">depth = {data.network_depth}</span>
          <span className="chip">
            trials = {data.monte_carlo.n_trials_per_point} · seed ={" "}
            {data.monte_carlo.seed}
          </span>
          {gate ? (
            <span
              className={
                gate.pass
                  ? "rounded-full border border-ok/40 bg-ok/10 px-2.5 py-0.5 text-[11px] font-medium text-ok"
                  : "rounded-full border border-danger/40 bg-danger/10 px-2.5 py-0.5 text-[11px] font-medium text-danger"
              }
            >
              Gate C0: {gate.pass ? "PASS" : "FAIL"} @ p=0 (greedy{" "}
              {gate.greedy_central}/{gate.greedy_full}, GE {gate.ge_central}/
              {gate.ge_full})
            </span>
          ) : null}
        </div>
        {data.dominance ? (
          <p className="mt-2 text-[11px] text-fg-subtle">{data.dominance.note}</p>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-bg p-3 sm:p-4">
          <div className="mb-2 text-sm font-medium">
            Recovery vs p_erase — Greedy vs GE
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
                  "ge_only",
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
                    {fmtNum(row.ge_only_wins ?? 0, 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-border px-3 py-2 text-[10px] text-fg-subtle">
            Source:{" "}
            <span className="mono">/data/happy_ge_ablation_metrics.json</span> ·
            matched masks · seed {data.monte_carlo.seed}
          </p>
        </div>
      </div>
    </div>
  );
}

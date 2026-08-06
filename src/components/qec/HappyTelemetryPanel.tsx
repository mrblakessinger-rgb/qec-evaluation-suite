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
import { fmtNum, fmtSci } from "@/lib/utils";

/** Phase 1 honesty banner — mandatory finite depth-1 framing. */
export const HAPPY_HONESTY_BANNER =
  "Empirical greedy recovery rates for a finite depth-1 network. Pure-pentagon HaPPY has no asymptotic erasure threshold.";

// Live disk (Flat | Iso) lives in HappyLiveDisk; re-export for existing imports.
export { HappyLiveDisk, PoincareDepth1Visualizer } from "@/components/qec/HappyLiveDisk";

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

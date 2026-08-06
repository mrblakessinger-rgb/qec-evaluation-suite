import { useEffect, useState } from "react";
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
import { loadSurfaceBaseline } from "@/lib/data/load";
import type { SurfaceBaselineData, SurfaceMetric } from "@/lib/data/types";
import { fmtNum, fmtSci } from "@/lib/utils";

const COLORS: Record<number, string> = {
  3: "#67e8f9",
  5: "#2dd4bf",
  7: "#f472b6",
};

export function SurfaceBaselineChart() {
  const [data, setData] = useState<SurfaceBaselineData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    loadSurfaceBaseline()
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <div className="panel p-4 text-sm text-danger">Failed to load surface baseline: {err}</div>
    );
  }
  if (!data) {
    return <div className="panel lab-grid h-72 animate-pulse" />;
  }

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">
            Phase 1 · Circuit-level baseline
          </p>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
            {data.title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-fg-muted">
            {data.config.code} · {data.config.decoder} ·{" "}
            {data.config.shots_per_point.toLocaleString()} shots/point · seed{" "}
            {data.config.seed}. No novelty claim — standard rotated surface-code
            memory under circuit-level depolarizing noise.
          </p>
        </div>
        <span className="chip shrink-0">STIM + PYMATCHING</span>
      </div>

      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-2">
        <Threshold metrics={data.metrics} />
        <Latency metrics={data.metrics} />
      </div>

      <div className="space-y-3 border-t border-border px-4 py-4 sm:px-6">
        <ul className="space-y-1 text-xs text-fg-muted">
          {data.config.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />
              {n}
            </li>
          ))}
        </ul>
        <MetricsTable metrics={data.metrics} />
      </div>
    </div>
  );
}

function Threshold({ metrics }: { metrics: SurfaceMetric[] }) {
  const distances = [...new Set(metrics.map((m) => m.distance))].sort((a, b) => a - b);
  const ps = [...new Set(metrics.map((m) => m.p_physical))].sort((a, b) => a - b);
  const rows = ps.map((p) => {
    const row: Record<string, number> = { p };
    for (const d of distances) {
      const m = metrics.find((x) => x.distance === d && x.p_physical === p);
      if (m) row[`d${d}`] = m.p_logical > 0 ? m.p_logical : 1e-8;
    }
    return row;
  });

  return (
    <div className="h-72">
      <div className="mb-2 text-sm font-medium">Logical error rate vs physical noise</div>
      <ResponsiveContainer width="100%" height="90%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="p"
            type="number"
            scale="log"
            domain={["auto", "auto"]}
            tickFormatter={(v) => fmtSci(Number(v), 1)}
            stroke="var(--color-fg-subtle)"
            tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
          />
          <YAxis
            scale="log"
            domain={[1e-8, 1]}
            tickFormatter={(v) => fmtSci(Number(v), 0)}
            stroke="var(--color-fg-subtle)"
            tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
            width={44}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v: number, n: string) => [fmtSci(v, 2), n]}
          />
          <Legend />
          {distances.map((d) => (
            <Line
              key={d}
              type="monotone"
              dataKey={`d${d}`}
              name={`d=${d}`}
              stroke={COLORS[d] ?? "#2dd4bf"}
              strokeWidth={2}
              dot={{ r: 3, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function Latency({ metrics }: { metrics: SurfaceMetric[] }) {
  const preferred = 0.005;
  const slice =
    metrics.filter((m) => m.p_physical === preferred).length > 0
      ? metrics.filter((m) => m.p_physical === preferred)
      : metrics.filter((m) => m.p_physical === metrics[0]?.p_physical);
  const rows = [...slice]
    .sort((a, b) => a.num_detectors - b.num_detectors)
    .map((m) => ({
      detectors: m.num_detectors,
      latency: m.latency_us_per_shot,
    }));

  return (
    <div className="h-72">
      <div className="mb-2 text-sm font-medium">Empirical MWPM latency vs detector count</div>
      <ResponsiveContainer width="100%" height="90%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="detectors"
            stroke="var(--color-fg-subtle)"
            tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
          />
          <YAxis
            stroke="var(--color-fg-subtle)"
            tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
            width={36}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v: number) => [`${Number(v).toFixed(2)} μs`, "latency"]}
          />
          <Line
            type="monotone"
            dataKey="latency"
            name="μs / shot"
            stroke="#f472b6"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#f472b6", strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function MetricsTable({ metrics }: { metrics: SurfaceMetric[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[680px] text-left text-xs">
        <thead className="bg-bg-subtle text-fg-muted">
          <tr>
            <th className="px-3 py-2 font-medium">d</th>
            <th className="px-3 py-2 font-medium">p</th>
            <th className="px-3 py-2 font-medium">p_L</th>
            <th className="px-3 py-2 font-medium">R</th>
            <th className="px-3 py-2 font-medium">errors</th>
            <th className="px-3 py-2 font-medium">detectors</th>
            <th className="px-3 py-2 font-medium">μs/shot</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => {
            const R =
              m.p_logical > 0
                ? m.p_physical / m.p_logical
                : m.p_physical / Math.max(m.p_logical_ci95_high, 1e-12);
            return (
              <tr
                key={`${m.distance}-${m.p_physical}`}
                className="border-t border-border/70"
              >
                <td className="mono px-3 py-2">{m.distance}</td>
                <td className="mono px-3 py-2">{fmtNum(m.p_physical, 3)}</td>
                <td className="mono px-3 py-2">{fmtSci(m.p_logical, 2)}</td>
                <td className="mono px-3 py-2">{fmtSci(R, 2)}</td>
                <td className="mono px-3 py-2">{m.total_errors}</td>
                <td className="mono px-3 py-2">{m.num_detectors}</td>
                <td className="mono px-3 py-2">{fmtNum(m.latency_us_per_shot, 2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const tooltipStyle = {
  background: "var(--color-bg-elevated)",
  border: "1px solid var(--color-border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--color-fg)",
};

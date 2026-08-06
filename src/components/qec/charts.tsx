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
import type { ComparisonRow, SurfaceMetric } from "@/lib/data/types";
import { fmtSci } from "@/lib/utils";

const DIST_COLORS: Record<number, string> = {
  3: "#67e8f9",
  5: "#2dd4bf",
  7: "#f472b6",
};

const tooltipStyle = {
  background: "#12121a",
  border: "1px solid #262633",
  borderRadius: 10,
  fontSize: 12,
  color: "#ececf1",
};

export function SurfaceThresholdChart({ metrics }: { metrics: SurfaceMetric[] }) {
  const distances = [...new Set(metrics.map((m) => m.distance))].sort((a, b) => a - b);
  const ps = [...new Set(metrics.map((m) => m.p_physical))].sort((a, b) => a - b);

  const rows = ps.map((p) => {
    const row: Record<string, number> = { p };
    for (const d of distances) {
      const m = metrics.find((x) => x.distance === d && x.p_physical === p);
      if (m) {
        // Floor zeros for log scale readability
        row[`d${d}`] = m.p_logical > 0 ? m.p_logical : 1e-8;
      }
    }
    return row;
  });

  return (
    <div className="h-72 w-full sm:h-80">
      <div className="mb-2 text-sm font-medium text-fg">Logical error rate vs physical noise</div>
      <ResponsiveContainer width="100%" height="90%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#262633" strokeDasharray="3 3" />
          <XAxis
            dataKey="p"
            type="number"
            scale="log"
            domain={["auto", "auto"]}
            tickFormatter={(v) => fmtSci(Number(v), 1)}
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
          />
          <YAxis
            scale="log"
            domain={[1e-8, 1]}
            tickFormatter={(v) => fmtSci(Number(v), 0)}
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
            width={48}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) => [fmtSci(value, 2), name]}
            labelFormatter={(l) => `p = ${fmtSci(Number(l), 2)}`}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: "#8b8b9a" }} />
          {distances.map((d) => (
            <Line
              key={d}
              type="monotone"
              dataKey={`d${d}`}
              name={`d=${d}`}
              stroke={DIST_COLORS[d] ?? "#2dd4bf"}
              strokeWidth={2}
              dot={{ r: 3, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LatencyChart({ metrics }: { metrics: SurfaceMetric[] }) {
  // Use one p slice for latency vs detectors (median-ish p=0.005 if present)
  const preferred = 0.005;
  const candidates = metrics.filter((m) => m.p_physical === preferred);
  const byDist = candidates.length
    ? candidates
    : metrics.filter((m) => m.p_physical === metrics[0]?.p_physical);

  const rows = [...byDist]
    .sort((a, b) => a.num_detectors - b.num_detectors)
    .map((m) => ({
      detectors: m.num_detectors,
      latency: m.latency_us_per_shot,
      d: m.distance,
    }));

  return (
    <div className="h-72 w-full sm:h-80">
      <div className="mb-2 text-sm font-medium text-fg">Empirical MWPM latency vs detector count</div>
      <ResponsiveContainer width="100%" height="90%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#262633" strokeDasharray="3 3" />
          <XAxis
            dataKey="detectors"
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
          />
          <YAxis
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
            width={40}
            label={{
              value: "μs / shot",
              angle: -90,
              position: "insideLeft",
              style: { fill: "#8b8b9a", fontSize: 11 },
            }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number) => [`${value.toFixed(2)} μs`, "latency"]}
            labelFormatter={(l) => `${l} detectors`}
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

export function CompareThresholdChart({ comparisons }: { comparisons: ComparisonRow[] }) {
  const distances = [...new Set(comparisons.map((c) => c.distance))].sort((a, b) => a - b);
  const ps = [...new Set(comparisons.map((c) => c.p_physical))].sort((a, b) => a - b);

  const rows = ps.map((p) => {
    const row: Record<string, number> = { p };
    for (const d of distances) {
      const c = comparisons.find((x) => x.distance === d && x.p_physical === p);
      if (c) {
        row[`s${d}`] = c.surface_p_logical > 0 ? c.surface_p_logical : 1e-5;
        row[`f${d}`] = c.floquet_p_logical > 0 ? c.floquet_p_logical : 1e-5;
      }
    }
    return row;
  });

  return (
    <div className="h-80 w-full sm:h-96">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#262633" strokeDasharray="3 3" />
          <XAxis
            dataKey="p"
            type="number"
            scale="log"
            domain={["auto", "auto"]}
            tickFormatter={(v) => fmtSci(Number(v), 1)}
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
          />
          <YAxis
            scale="log"
            domain={[1e-5, 1]}
            tickFormatter={(v) => fmtSci(Number(v), 0)}
            stroke="#5c5c6e"
            tick={{ fill: "#8b8b9a", fontSize: 11 }}
            width={48}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) => [fmtSci(value, 2), name]}
            labelFormatter={(l) => `p = ${fmtSci(Number(l), 2)}`}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "#8b8b9a" }} />
          {distances.map((d) => (
            <Line
              key={`s${d}`}
              type="monotone"
              dataKey={`s${d}`}
              name={`Surface d=${d}`}
              stroke={DIST_COLORS[d] ?? "#67e8f9"}
              strokeWidth={2}
              dot={{ r: 3, strokeWidth: 0 }}
            />
          ))}
          {distances.map((d) => (
            <Line
              key={`f${d}`}
              type="monotone"
              dataKey={`f${d}`}
              name={`Floquet d=${d}`}
              stroke={DIST_COLORS[d] ?? "#f472b6"}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={{ r: 3, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

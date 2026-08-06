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
import { loadFloquetCompare } from "@/lib/data/load";
import type { ComparisonRow, FloquetCompareData } from "@/lib/data/types";
import { fmtSci } from "@/lib/utils";

const COLORS: Record<number, string> = {
  3: "#67e8f9",
  5: "#2dd4bf",
  7: "#f472b6",
};

export function ComparisonChart() {
  const [data, setData] = useState<FloquetCompareData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    loadFloquetCompare()
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <div className="panel p-4 text-sm text-danger">Failed to load Floquet compare: {err}</div>
    );
  }
  if (!data) return <div className="panel lab-grid h-80 animate-pulse" />;

  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-border px-4 py-4 sm:px-6">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">
          Phase 2 · Comparative instrument
        </p>
        <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{data.title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-fg-muted">
          Stim surface vs Gidney et al. honeycomb EM3_v2 MPP. Different noise models and
          qubit footprints — compare methodology, not claim a universal winner.
        </p>
      </div>

      <div className="p-4 sm:p-6">
        <div className="h-80 sm:h-96">
          <CompareLines comparisons={data.comparisons} />
        </div>
        <ul className="mt-4 space-y-1 text-xs text-fg-muted">
          {(Array.isArray(data.config.notes)
            ? (data.config.notes as string[])
            : [
                "No novelty claim: literature Floquet + shared telemetry schema.",
                "Acceptance gates 1–5 passed before this export.",
                "R = p/p_L (Wilson CI upper used when zero logical errors).",
                "latency_ratio = Floquet latency / Surface latency.",
                "Honeycomb torus reports num_observables=2; logical error = any observable mismatch.",
              ]
          ).map((n) => (
            <li key={n} className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />
              {n}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(data.gates).map(([k, v]) => (
            <span
              key={k}
              className={
                v === true
                  ? "rounded-full border border-ok/40 bg-ok/10 px-2.5 py-0.5 text-[11px] text-ok"
                  : "chip"
              }
            >
              {k}: {String(v)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function CompareLines({ comparisons }: { comparisons: ComparisonRow[] }) {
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
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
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
          domain={[1e-5, 1]}
          tickFormatter={(v) => fmtSci(Number(v), 0)}
          stroke="var(--color-fg-subtle)"
          tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
          width={44}
        />
        <Tooltip
          contentStyle={{
            background: "var(--color-bg-elevated)",
            border: "1px solid var(--color-border)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(v: number, n: string) => [fmtSci(v, 2), n]}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {distances.map((d) => (
          <Line
            key={`s${d}`}
            type="monotone"
            dataKey={`s${d}`}
            name={`Surface d=${d}`}
            stroke={COLORS[d] ?? "#67e8f9"}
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
            stroke={COLORS[d] ?? "#f472b6"}
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={{ r: 3, strokeWidth: 0 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

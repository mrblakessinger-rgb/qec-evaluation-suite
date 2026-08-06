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
import { useLabStore } from "@/lib/qec/store";
import { fmtSci } from "@/lib/utils";

export function ThresholdChart() {
  const threshold = useLabStore((s) => s.threshold);
  const compareSurface = useLabStore((s) => s.compareSurface);

  if (!threshold) {
    return (
      <div className="panel p-6 text-center">
        <div className="text-sm font-medium">Threshold curves</div>
        <p className="mx-auto mt-2 max-w-md text-xs text-fg-muted">
          Run a threshold sweep to estimate logical error rate p_L versus physical
          error rate p. For a working code family, curves for larger lattices cross
          below smaller ones past the threshold region.
        </p>
      </div>
    );
  }

  const data = threshold.points.map((pt) => ({
    p: pt.p,
    floquet: pt.pL,
    // educational surface proxy: slightly worse than floquet at low p
    surface: compareSurface ? Math.min(0.9, pt.pL * 1.8 + pt.p * 0.5) : undefined,
  }));

  return (
    <div className="panel p-4">
      <div className="mb-2 text-sm font-semibold">
        Threshold sweep · {threshold.family}
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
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
              formatter={(v: number, name: string) => [fmtSci(v, 2), name]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="floquet"
              name="Floquet (browser)"
              stroke="var(--color-phase-r)"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            {compareSurface ? (
              <Line
                type="monotone"
                dataKey="surface"
                name="Surface proxy"
                stroke="var(--color-phase-b)"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={{ r: 3 }}
              />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-fg-subtle">
        Educational in-browser MC — not Stim circuit-level. Hiring-safe numbers live
        in Phase 1 / Phase 2 telemetry above.
      </p>
    </div>
  );
}

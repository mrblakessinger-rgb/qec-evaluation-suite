import { useCallback, useMemo, useState } from "react";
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
import {
  pivotStressForChart,
  runStressSweep,
  type StressSweepResult,
} from "@/lib/qec/happy-stress";
import { fmtNum } from "@/lib/utils";

/** Phase 3 honesty banner (finite network wording). */
export const HAPPY_HONESTY_BANNER_P3 =
  "Empirical greedy recovery rates for a finite network. Pure-pentagon HaPPY has no asymptotic erasure threshold.";

const DEFAULT_TRIALS = 400;
const DEFAULT_SEED = 42;

export function HappyStressPanel() {
  const [nTrials, setNTrials] = useState(DEFAULT_TRIALS);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<StressSweepResult | null>(null);
  const [metric, setMetric] = useState<"central" | "full">("central");

  const run = useCallback(() => {
    setRunning(true);
    // Yield to paint "running" state
    setTimeout(() => {
      const r = runStressSweep({ nTrials, seed });
      setResult(r);
      setRunning(false);
    }, 20);
  }, [nTrials, seed]);

  const chartRows = useMemo(
    () => (result ? pivotStressForChart(result) : []),
    [result],
  );

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-xs leading-relaxed text-fg sm:text-sm"
      >
        <span className="font-semibold text-warn">Honesty · HaPPY </span>
        {HAPPY_HONESTY_BANNER_P3}
      </div>

      <div className="rounded-xl border border-border bg-bg-subtle/40 p-4">
        <div className="text-[11px] font-semibold tracking-[0.12em] text-accent uppercase">
          Phase 3 · Matched-k stress test
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Finite-size success probability under localized stress: uniform random k-erasures
          vs one contiguous clustered arc of the same k on the n=10 boundary cycle. Same
          Phase 1/2b combinatorial greedy decoder. Not a threshold study.
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs text-fg-muted">
            N_trials
            <input
              type="number"
              min={50}
              max={2000}
              step={50}
              value={nTrials}
              onChange={(e) =>
                setNTrials(Math.min(2000, Math.max(50, Number(e.target.value) || 400)))
              }
              className="mt-1 block w-24 rounded border border-border bg-bg px-2 py-1.5 mono text-fg"
            />
          </label>
          <label className="text-xs text-fg-muted">
            seed
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value) || 0)}
              className="mt-1 block w-24 rounded border border-border bg-bg px-2 py-1.5 mono text-fg"
            />
          </label>
          <button
            type="button"
            disabled={running}
            onClick={run}
            className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-fg hover:brightness-110 disabled:opacity-50"
          >
            {running ? "Running…" : "Run uniform vs clustered sweep"}
          </button>
          <div className="inline-flex rounded-full border border-border bg-bg p-0.5">
            <button
              type="button"
              onClick={() => setMetric("central")}
              className={
                metric === "central"
                  ? "rounded-full bg-accent px-3 py-1 text-[11px] font-medium text-accent-fg"
                  : "rounded-full px-3 py-1 text-[11px] text-fg-muted"
              }
            >
              central bulk
            </button>
            <button
              type="button"
              onClick={() => setMetric("full")}
              className={
                metric === "full"
                  ? "rounded-full bg-accent px-3 py-1 text-[11px] font-medium text-accent-fg"
                  : "rounded-full px-3 py-1 text-[11px] text-fg-muted"
              }
            >
              full multi-bulk
            </button>
          </div>
        </div>
        {result ? (
          <p className="mt-2 text-[11px] text-fg-subtle mono">
            n={result.n} · k_bulk={result.kBulk} · trials={result.nTrials} · seed=
            {result.seed} · elapsed {fmtNum(result.elapsedMs, 0)} ms · depth-1 only
          </p>
        ) : (
          <p className="mt-2 text-[11px] text-fg-subtle">
            Depth-2 deferred (primary science is matched-k depth-1; deeper networks reserved).
          </p>
        )}
      </div>

      {result ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-bg p-3 sm:p-4">
            <div className="mb-2 text-sm font-medium">
              Recovery vs erasure count k · Uniform vs Clustered
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="k"
                    type="number"
                    domain={[0, 10]}
                    allowDecimals={false}
                    stroke="var(--color-fg-subtle)"
                    tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                    label={{
                      value: "k (erased legs)",
                      position: "insideBottom",
                      offset: -2,
                      style: { fill: "var(--color-fg-subtle)", fontSize: 11 },
                    }}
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
                    formatter={(v: number, name: string) => [fmtNum(v, 3), name]}
                    labelFormatter={(l) => `k = ${l}`}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {metric === "central" ? (
                    <>
                      <Line
                        type="monotone"
                        dataKey="uniform_central"
                        name="uniform central"
                        stroke="var(--color-accent)"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="clustered_central"
                        name="clustered central"
                        stroke="var(--color-phase-r)"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={{ r: 3 }}
                      />
                    </>
                  ) : (
                    <>
                      <Line
                        type="monotone"
                        dataKey="uniform_full"
                        name="uniform full"
                        stroke="var(--color-accent)"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="clustered_full"
                        name="clustered full"
                        stroke="var(--color-phase-r)"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={{ r: 3 }}
                      />
                    </>
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[400px] text-left text-xs">
              <thead className="bg-bg-subtle text-fg-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">k</th>
                  <th className="px-2 py-2 font-medium">U central</th>
                  <th className="px-2 py-2 font-medium">C central</th>
                  <th className="px-2 py-2 font-medium">U full</th>
                  <th className="px-2 py-2 font-medium">C full</th>
                  <th className="px-2 py-2 font-medium">Δ central (U−C)</th>
                </tr>
              </thead>
              <tbody>
                {chartRows.map((row) => {
                  const uc = row.uniform_central ?? 0;
                  const cc = row.clustered_central ?? 0;
                  return (
                    <tr key={row.k} className="border-t border-border/70">
                      <td className="mono px-2 py-1.5">{row.k}</td>
                      <td className="mono px-2 py-1.5">{fmtNum(uc, 3)}</td>
                      <td className="mono px-2 py-1.5">{fmtNum(cc, 3)}</td>
                      <td className="mono px-2 py-1.5">
                        {fmtNum(row.uniform_full ?? 0, 3)}
                      </td>
                      <td className="mono px-2 py-1.5">
                        {fmtNum(row.clustered_full ?? 0, 3)}
                      </td>
                      <td className="mono px-2 py-1.5">{fmtNum(uc - cc, 3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-bg/40 p-6 text-center text-sm text-fg-muted">
          Run the matched-k sweep to compare uniform vs clustered recovery at k = 0…10
          (default 400 trials, seed 42).
        </div>
      )}
    </div>
  );
}

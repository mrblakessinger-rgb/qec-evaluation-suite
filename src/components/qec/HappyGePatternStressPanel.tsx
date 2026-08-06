import type { HappyGePatternStressMetrics } from "@/lib/data/types";
import { HAPPY_HONESTY_BANNER } from "@/components/qec/HappyTelemetryPanel";
import { cn, fmtNum } from "@/lib/utils";

/**
 * Phase C3 — k-matched uniform vs clustered × matched greedy vs GE (depth-1).
 * Complements Phase C ablation; does not replace default depth-1 curves.
 */
export function HappyGePatternStressPanel({
  data,
}: {
  data: HappyGePatternStressMetrics;
}) {
  const points = data.monte_carlo.points;
  const gate = data.gate_c3_0;
  const k4 = data.k4_highlight;

  const rows = [2, 4, 6].flatMap((k) => {
    const u = points.find((p) => p.k === k && p.mode === "uniform");
    const c = points.find((p) => p.k === k && p.mode === "clustered");
    return [
      { key: `u${k}`, mode: "uniform", k, p: u },
      { key: `c${k}`, mode: "clustered", k, p: c },
    ];
  });

  return (
    <div className="space-y-3 rounded-xl border border-border bg-bg-subtle/30 p-4">
      <div
        role="note"
        className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs leading-relaxed text-fg sm:text-sm"
      >
        <span className="font-semibold text-warn">Honesty · HaPPY </span>
        {HAPPY_HONESTY_BANNER}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.12em] text-accent uppercase">
            Phase C3 · Pattern stress × GE
          </div>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">{data.framing}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="chip">n = {data.n}</span>
          <span className="chip">depth = {data.network_depth}</span>
          <span className="chip">
            trials ≤ {data.monte_carlo.n_trials_per_cell} · seed{" "}
            {data.monte_carlo.seed}
          </span>
          {gate ? (
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                gate.pass
                  ? "border-ok/40 bg-ok/10 text-ok"
                  : "border-danger/40 bg-danger/10 text-danger",
              )}
            >
              Gate C3-0: {gate.pass ? "PASS" : "FAIL"}
            </span>
          ) : null}
        </div>
      </div>

      {k4 ? (
        <div className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-xs text-fg">
          <span className="font-semibold text-accent">k=4 highlight · </span>
          Uniform greedy {fmtNum(k4.uniform_greedy_central, 3)} vs GE{" "}
          {fmtNum(k4.uniform_ge_central, 3)}; clustered greedy{" "}
          {fmtNum(k4.clustered_greedy_central, 3)} vs GE{" "}
          {fmtNum(k4.clustered_ge_central, 3)}. Pattern gap (greedy){" "}
          {fmtNum(k4.pattern_gap_greedy_central, 3)}. Empirical mid-k cell —
          not a threshold.
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-bg">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="bg-bg-subtle text-fg-muted">
            <tr>
              {[
                "mode",
                "k",
                "greedy_c",
                "ge_c",
                "greedy_f",
                "ge_f",
                "g_only",
                "ge_only",
                "both_fail",
              ].map((h) => (
                <th key={h} className="px-2 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, mode, k, p }) => {
              if (!p) return null;
              const special = k === 4;
              return (
                <tr
                  key={key}
                  className={cn(
                    "border-t border-border/70",
                    special && "bg-accent/5",
                  )}
                >
                  <td className="px-2 py-1.5">{mode}</td>
                  <td className="mono px-2 py-1.5 font-medium">{k}</td>
                  <td className="mono px-2 py-1.5">
                    {fmtNum(p.greedy_central, 3)}
                  </td>
                  <td className="mono px-2 py-1.5">{fmtNum(p.ge_central, 3)}</td>
                  <td className="mono px-2 py-1.5">{fmtNum(p.greedy_full, 3)}</td>
                  <td className="mono px-2 py-1.5">{fmtNum(p.ge_full, 3)}</td>
                  <td className="mono px-2 py-1.5">
                    {fmtNum(p.greedy_only_central, 3)}
                  </td>
                  <td className="mono px-2 py-1.5">
                    {fmtNum(p.ge_only_central, 3)}
                  </td>
                  <td className="mono px-2 py-1.5">
                    {fmtNum(p.both_fail_central, 3)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="border-t border-border px-3 py-2 text-[10px] text-fg-subtle">
          Source:{" "}
          <span className="mono">/data/happy_ge_pattern_stress.json</span> ·
          matched · seed {data.monte_carlo.seed}
          {data.dominance ? ` · ${data.dominance.note}` : ""}
        </p>
      </div>
    </div>
  );
}

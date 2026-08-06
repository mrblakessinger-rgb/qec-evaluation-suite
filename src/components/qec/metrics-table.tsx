import type { SurfaceMetric } from "@/lib/data/types";
import { fmtNum, fmtSci } from "@/lib/utils";

export function MetricsTable({ metrics, title }: { metrics: SurfaceMetric[]; title?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      {title ? (
        <div className="border-b border-border bg-surface-2/60 px-3 py-2 text-xs font-medium text-muted">
          {title}
        </div>
      ) : null}
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="bg-surface-2 text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">d</th>
            <th className="px-3 py-2 font-medium">p</th>
            <th className="px-3 py-2 font-medium">p_L</th>
            <th className="px-3 py-2 font-medium">R=p/p_L</th>
            <th className="px-3 py-2 font-medium">errors</th>
            <th className="px-3 py-2 font-medium">detectors</th>
            <th className="px-3 py-2 font-medium">μs/shot</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => {
            const R =
              m.suppression_ratio_R ??
              (m.p_logical > 0
                ? m.p_physical / m.p_logical
                : m.p_physical / Math.max(m.p_logical_ci95_high, 1e-12));
            return (
              <tr key={`${m.distance}-${m.p_physical}-${m.seed}`} className="border-t border-border/70">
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

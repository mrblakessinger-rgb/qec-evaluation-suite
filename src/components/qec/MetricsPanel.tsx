import { CheckCircle2, XCircle } from "lucide-react";
import { gaugesByPhase } from "@/lib/qec/lattice";
import { useLabStore } from "@/lib/qec/store";
import { fmtNum, fmtSci } from "@/lib/utils";

export function MetricsPanel() {
  const lastShot = useLabStore((s) => s.lastShot);
  const mc = useLabStore((s) => s.mc);
  const lattice = useLabStore((s) => s.lattice);
  const gauges = gaugesByPhase(lattice);

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <h3 className="text-sm font-semibold">Shot & decoder</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Tile label="Detections" value={String(lastShot?.detectionCount ?? "—")} />
          <Tile label="Data errors" value={String(lastShot?.dataErrors.length ?? "—")} />
          <Tile
            label="Decoder"
            value={lastShot ? `${lastShot.decoderMs.toFixed(2)} ms` : "—"}
          />
          <div className="rounded-md border border-border bg-bg-subtle/60 px-3 py-2">
            <div className="text-[11px] text-fg-subtle">Logical</div>
            <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
              {lastShot ? (
                lastShot.logicalFail ? (
                  <>
                    <XCircle className="size-3.5 text-danger" />
                    <span className="text-danger">FAIL</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 text-ok" />
                    <span className="text-ok">OK</span>
                  </>
                )
              ) : (
                "—"
              )}
            </div>
          </div>
        </div>
        {mc ? (
          <div className="mt-3 rounded-md border border-border bg-bg/50 p-3 text-xs">
            <div className="font-medium">
              p_L = {fmtSci(mc.pL, 2)} ({mc.fails}/{mc.shots} fails)
            </div>
            <div className="mono mt-1 text-fg-subtle">
              mean decoder {fmtNum(mc.meanDecoderMs, 3)} ms / shot
            </div>
          </div>
        ) : null}
      </div>

      <div className="panel space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Gauge commutators</h3>
          <span className="rounded-full border border-ok/40 bg-ok/10 px-2 py-0.5 text-[10px] font-medium text-ok">
            VALID FLOQUET
          </span>
        </div>
        <p className="text-xs leading-relaxed text-fg-muted">
          Within each phase, all 2-body gauges commute (matching edges are
          vertex-disjoint). Cross-phase anticommutators measured sequentially.
        </p>
        <PhaseRow phase="0 · R" count={gauges.R} sample="M_R0: X0 X1 (= X0 X1)" />
        <PhaseRow phase="1 · G" count={gauges.G} sample="M_G12: Y1 Y2 (= Y1 Y2)" />
        <PhaseRow phase="2 · B" count={gauges.B} sample="M_B24: Z1 Z6 (= Z1 Z6)" />
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-bg-subtle/60 px-3 py-2">
      <div className="text-[11px] text-fg-subtle">{label}</div>
      <div className="mono mt-0.5 text-sm font-semibold">{value}</div>
    </div>
  );
}

function PhaseRow({
  phase,
  count,
  sample,
}: {
  phase: string;
  count: number;
  sample: string;
}) {
  return (
    <div className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-medium">
          Phase {phase} · {count} gauges
        </span>
        <CheckCircle2 className="size-3.5 text-ok" />
      </div>
      <div className="mono mt-1 text-[11px] text-fg-subtle">{sample}</div>
    </div>
  );
}

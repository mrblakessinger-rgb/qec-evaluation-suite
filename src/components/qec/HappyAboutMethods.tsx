import { useState } from "react";
import { Info, X } from "lucide-react";

const HONESTY =
  "Empirical greedy recovery rates for a finite network. Pure-pentagon HaPPY has no asymptotic erasure threshold.";

const FRAMING =
  "Tensor-network model of bulk-boundary encoding with greedy recovery (HaPPY).";

/** Minimal Layer C About / Methods disclosure — k=4 finding + honesty bound. */
export function HappyAboutMethods() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
      >
        <Info className="size-3.5" />
        About / Methods
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="About / Methods"
          className="mt-3 rounded-xl border border-border bg-bg-elevated p-4 shadow-lg sm:absolute sm:right-0 sm:z-10 sm:mt-2 sm:w-[min(100vw-2rem,28rem)]"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-fg">About / Methods</div>
              <p className="mt-0.5 text-[11px] text-fg-subtle">{FRAMING}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-fg-muted hover:bg-bg-subtle hover:text-fg"
              aria-label="Close About / Methods"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg-subtle text-fg-muted">
                <tr>
                  <th className="px-2 py-1.5 font-medium">k</th>
                  <th className="px-2 py-1.5 font-medium">Uniform central</th>
                  <th className="px-2 py-1.5 font-medium">Clustered central</th>
                </tr>
              </thead>
              <tbody className="mono">
                <tr className="border-t border-border/70">
                  <td className="px-2 py-1.5">2</td>
                  <td className="px-2 py-1.5">1.000</td>
                  <td className="px-2 py-1.5">1.000</td>
                </tr>
                <tr className="border-t border-border/70">
                  <td className="px-2 py-1.5">4</td>
                  <td className="px-2 py-1.5 font-semibold text-phase-r">0.305</td>
                  <td className="px-2 py-1.5 font-semibold text-ok">1.000</td>
                </tr>
                <tr className="border-t border-border/70">
                  <td className="px-2 py-1.5">6</td>
                  <td className="px-2 py-1.5">0.000</td>
                  <td className="px-2 py-1.5">0.000</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-fg-muted">
            On this depth-1 pure-pentagon graph under the Phase 1/2b greedy rule, matched-count
            uniform holes at k=4 hurt central recovery more than a single contiguous arc of
            length 4. Scattered erasures starve local bootstrap support in many places; one
            clustered gap leaves a long intact boundary run so the cascade can still fire.
            At k=6 both modes collapse.
          </p>

          <div
            role="note"
            className="mt-3 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 text-xs leading-relaxed text-fg"
          >
            <span className="font-semibold text-warn">Honesty · </span>
            {HONESTY}
          </div>
        </div>
      ) : null}
    </div>
  );
}

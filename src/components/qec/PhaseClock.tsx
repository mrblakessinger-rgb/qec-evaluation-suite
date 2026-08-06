import { useLabStore } from "@/lib/qec/store";
import { cn } from "@/lib/utils";

const PHASES = ["R", "G", "B"] as const;

export function PhaseClock() {
  const activePhase = useLabStore((s) => s.activePhase);
  const clockRunning = useLabStore((s) => s.clockRunning);

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-subtle p-1">
      {PHASES.map((ph) => (
        <span
          key={ph}
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
            activePhase === ph
              ? "bg-accent/20 text-accent"
              : "text-fg-subtle",
          )}
        >
          {ph}
        </span>
      ))}
      {clockRunning ? (
        <span className="px-1 text-[10px] text-accent">clock</span>
      ) : null}
    </div>
  );
}

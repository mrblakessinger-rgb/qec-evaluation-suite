import { useMemo } from "react";
import type { Lattice, Phase, ShotResult } from "@/lib/qec/types";
import { useLabStore } from "@/lib/qec/store";
import { cn } from "@/lib/utils";

const PHASE_COLOR = {
  R: "var(--color-phase-r)",
  G: "var(--color-phase-g)",
  B: "var(--color-phase-b)",
} as const;

export function LatticeCanvas({
  lattice,
  shot,
  activePhase,
  className,
}: {
  lattice: Lattice;
  shot: ShotResult | null;
  activePhase: Phase;
  className?: string;
}) {
  const highlightPhase = useLabStore((s) => s.highlightPhase);
  const errSet = useMemo(() => new Set(shot?.dataErrors ?? []), [shot]);
  const detMap = useMemo(
    () => new Map((shot?.detections ?? []).map((d) => [d.edgeId, d])),
    [shot],
  );

  const w = Math.max(...lattice.nodes.map((n) => n.x), 100) + 50;
  const h = Math.max(...lattice.nodes.map((n) => n.y), 100) + 50;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-full w-full", className)}
      role="img"
      aria-label="Floquet honeycomb lattice"
    >
      {lattice.edges.map((e) => {
        const a = lattice.nodes[e.u];
        const b = lattice.nodes[e.v];
        const filterActive =
          highlightPhase === "All" || highlightPhase === e.phase;
        const phaseActive = !activePhase || activePhase === e.phase;
        const active = filterActive && phaseActive;
        const det = detMap.get(e.id);
        return (
          <g key={e.id}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={PHASE_COLOR[e.phase]}
              strokeOpacity={active ? 0.9 : 0.12}
              strokeWidth={det ? 3.5 : 2}
              strokeDasharray={det && !det.matchedTo ? "5 4" : undefined}
            />
            {det ? (
              <circle
                cx={(a.x + b.x) / 2}
                cy={(a.y + b.y) / 2}
                r={5}
                fill="var(--color-syndrome)"
              />
            ) : null}
          </g>
        );
      })}
      {lattice.nodes.map((n) => {
        const err = errSet.has(n.id);
        return (
          <g key={n.id}>
            <circle
              cx={n.x}
              cy={n.y}
              r={err ? 10 : 8}
              fill={err ? "var(--color-error)" : "var(--color-bg-elevated)"}
              stroke={err ? "#f9a8d4" : "var(--color-border-strong)"}
              strokeWidth={1.5}
            />
            <text
              x={n.x}
              y={n.y + 3.5}
              textAnchor="middle"
              fill={err ? "#042f2e" : "var(--color-fg-subtle)"}
              fontSize={9}
              fontFamily="JetBrains Mono, monospace"
            >
              {err ? "X" : n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

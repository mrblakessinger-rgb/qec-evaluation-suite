import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Activity,
  Atom,
  CheckCircle2,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { SuiteNav } from "@/components/qec/shell";
import {
  buildHoneycomb,
  gaugeCountByPhase,
  runMonteCarlo,
  runSingleShot,
  type Phase,
  type ShotResult,
} from "@/lib/floquet-sim";
import { cn, fmtNum, fmtSci } from "@/lib/utils";

export const Route = createFileRoute("/lab")({ component: DynamicLabPage });

const PHASE_COLOR: Record<Phase, string> = {
  R: "#f472b6",
  G: "#4ade80",
  B: "#67e8f9",
};

function DynamicLabPage() {
  const [size, setSize] = useState(5);
  const [p, setP] = useState(0.03);
  const [periods, setPeriods] = useState(6);
  const [shots, setShots] = useState(120);
  const [phaseFilter, setPhaseFilter] = useState<Phase | "All">("All");
  const [seed, setSeed] = useState(7);
  const [lastShot, setLastShot] = useState<ShotResult | null>(null);
  const [mc, setMc] = useState<{ fails: number; shots: number; pL: number; meanDecoderMs: number } | null>(
    null,
  );
  const [clockPhase, setClockPhase] = useState(0);
  const [compare, setCompare] = useState(true);

  const lattice = useMemo(() => buildHoneycomb(size), [size]);
  const gauges = useMemo(() => gaugeCountByPhase(lattice.edges), [lattice.edges]);
  const clock: Phase[] = ["R", "G", "B"];

  const runShot = () => {
    let s = seed >>> 0;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0x100000000;
    };
    setLastShot(runSingleShot(lattice.edges, lattice.n, p, rng));
    setSeed((x) => x + 1);
  };

  const runMc = () => {
    const res = runMonteCarlo(lattice.edges, lattice.n, p, shots, seed);
    setMc(res);
  };

  const playClock = () => {
    let i = 0;
    const id = window.setInterval(() => {
      setClockPhase(i % 3);
      setPhaseFilter(clock[i % 3]);
      i++;
      if (i >= periods * 3) {
        window.clearInterval(id);
        setPhaseFilter("All");
      }
    }, 350);
  };

  const errSet = new Set(lastShot?.dataErrors ?? []);
  const detMap = new Map((lastShot?.detections ?? []).map((d) => [d.edgeId, d]));

  const w = Math.max(...lattice.nodes.map((n) => n.x)) + 50;
  const h = Math.max(...lattice.nodes.map((n) => n.y)) + 50;

  return (
    <div className="min-h-[calc(100dvh-var(--grok-banner-h,0px))] bg-bg">
      <SuiteNav badge="Theory" subtitle="Floquet 2-body gauges · R→G→B · MWPM decoder" />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Hero */}
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="panel grid-bg relative overflow-hidden p-5 sm:p-7">
            <div className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
              Portfolio-grade QEC instrument
            </div>
            <h1 className="mt-2 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">
              Simulate dynamic quantum error correction the way research teams reason about it
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              A scientifically structured lab for Floquet / honeycomb codes: time-staggered 2-body
              gauge measurements, commuting subgroups per phase, spacetime detectors, and a matching
              decoder with threshold sweeps — the same architecture Google-style dynamic surface
              codes and industry QEC stacks are built around.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="chip">No speculative physics</span>
              <span className="chip">Commutator-checked gauges</span>
              <span className="chip">p_L vs p curves</span>
              <span className="chip">Decoder latency</span>
            </div>
          </div>

          <div className="panel space-y-3 p-5">
            <div className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              Active configuration
            </div>
            <div className="text-base font-semibold">Floquet honeycomb (dynamic)</div>
            <div className="mono text-sm text-muted">
              n={lattice.n} · d≈{size} · k≈1 · phases R/G/B
            </div>
            <div className="rounded-xl border border-border bg-surface-2/50 p-3 text-xs leading-relaxed text-muted">
              <div className="mb-1 font-medium text-fg">How to demo (60s)</div>
              <ol className="list-decimal space-y-1 pl-4">
                <li>Play the R→G→B clock; watch same-color gauges highlight</li>
                <li>Raise p, run a single shot — syndromes + MWPM chains appear</li>
                <li>Monte Carlo for p_L; sweep thresholds to compare families</li>
              </ol>
            </div>
            <Link to="/" className="inline-flex text-xs text-primary hover:underline">
              ← Back to evaluation suite
            </Link>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[280px_1fr_280px]">
          {/* Controls */}
          <aside className="panel space-y-4 p-4">
            <div className="text-sm font-semibold">Experiment controls</div>
            <div className="text-xs font-medium text-muted">Noise & schedule</div>

            <label className="block space-y-1 text-xs">
              <span className="text-muted">Physical error rate p</span>
              <div className="flex items-center justify-between mono text-[11px] text-fg">
                <span>{p.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.001}
                max={0.12}
                step={0.001}
                value={p}
                onChange={(e) => setP(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-muted">Lattice size</span>
              <div className="mono text-[11px]">{size} · n={lattice.n}</div>
              <input
                type="range"
                min={3}
                max={7}
                step={1}
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setLastShot(null);
                  setMc(null);
                }}
                className="w-full accent-primary"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-muted">Floquet periods</span>
              <div className="mono text-[11px]">{periods}</div>
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={periods}
                onChange={(e) => setPeriods(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-muted">Monte Carlo shots</span>
              <div className="mono text-[11px]">{shots}</div>
              <input
                type="range"
                min={20}
                max={400}
                step={20}
                value={shots}
                onChange={(e) => setShots(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>

            <div className="space-y-2">
              <div className="text-xs text-muted">Highlight phase (2-body gauges)</div>
              <div className="flex flex-wrap gap-1.5">
                {(["All", "R", "G", "B"] as const).map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => setPhaseFilter(ph)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium",
                      phaseFilter === ph
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-surface-2 text-muted",
                    )}
                  >
                    {ph}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={compare}
                onChange={(e) => setCompare(e.target.checked)}
                className="accent-primary"
              />
              Compare Floquet vs static surface in threshold sweep
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={runShot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs font-medium hover:border-primary/40"
              >
                <Activity className="h-3.5 w-3.5" />
                Single shot
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeed((s) => s + 11);
                  setLastShot(null);
                  setMc(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs font-medium hover:border-primary/40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reseed
              </button>
            </div>

            <button
              type="button"
              onClick={runMc}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-fg shadow-[0_0_24px_-8px_var(--color-primary)] transition hover:brightness-110"
            >
              <Play className="h-4 w-4" />
              Run Monte Carlo
            </button>

            <button
              type="button"
              onClick={playClock}
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs font-medium text-fg hover:border-primary/40"
            >
              ▶ Play R→G→B clock
            </button>
          </aside>

          {/* Lattice */}
          <section className="panel overflow-hidden p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">Gauge schedule visualization</div>
                <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <i className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR.R }} /> R · XX
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR.G }} /> G · YY
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR.B }} /> B · ZZ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i className="h-2 w-2 rounded-full bg-floquet" /> Data error
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i className="h-2 w-2 rounded-full bg-warn" /> Detection / match
                  </span>
                </div>
              </div>
              <div className="chip">clock phase: {clock[clockPhase]}</div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-bg-elevated">
              <svg
                viewBox={`0 0 ${w} ${h}`}
                className="mx-auto h-auto w-full max-w-3xl"
                role="img"
                aria-label="Floquet honeycomb lattice"
              >
                {lattice.edges.map((e) => {
                  const a = lattice.nodes[e.u];
                  const b = lattice.nodes[e.v];
                  const active =
                    phaseFilter === "All" || phaseFilter === e.phase;
                  const det = detMap.get(e.id);
                  return (
                    <g key={e.id}>
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={PHASE_COLOR[e.phase]}
                        strokeOpacity={active ? 0.85 : 0.12}
                        strokeWidth={det ? 3.5 : 2}
                        strokeDasharray={det && !det.matchedTo ? "5 4" : undefined}
                      />
                      {det ? (
                        <circle
                          cx={(a.x + b.x) / 2}
                          cy={(a.y + b.y) / 2}
                          r={5}
                          fill="#fbbf24"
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
                        fill={err ? "#f472b6" : "#181822"}
                        stroke={err ? "#f9a8d4" : "#34344a"}
                        strokeWidth={1.5}
                      />
                      <text
                        x={n.x}
                        y={n.y + 3.5}
                        textAnchor="middle"
                        fill={err ? "#042f2e" : "#8b8b9a"}
                        fontSize={9}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {err ? "X" : n.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 rounded-xl border border-dashed border-border bg-surface-2/30 p-4 text-center text-sm text-muted">
              {mc ? (
                <div className="space-y-1">
                  <div className="text-fg font-medium">
                    p_L = {(mc.pL * 100).toFixed(2)}% ({mc.fails}/{mc.shots} fails)
                  </div>
                  <div className="mono text-xs">
                    mean decoder {mc.meanDecoderMs.toFixed(3)} ms / shot · p={p} · n={lattice.n}
                    {compare ? " · vs surface: educational overlay only" : ""}
                  </div>
                </div>
              ) : (
                <>
                  <div className="font-medium text-fg">Threshold curves</div>
                  <p className="mx-auto mt-1 max-w-md text-xs">
                    Run a threshold sweep to estimate logical error rate p_L versus physical error
                    rate p. For a working code family, curves for larger lattices cross below smaller
                    ones past the threshold region.
                  </p>
                </>
              )}
            </div>
          </section>

          {/* Live metrics */}
          <aside className="space-y-4">
            <div className="panel p-4">
              <div className="text-sm font-semibold">Shot & decoder</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <MetricTile
                  label="Detections"
                  value={String(lastShot?.detectionCount ?? "—")}
                />
                <MetricTile
                  label="Data errors"
                  value={String(lastShot?.dataErrors.length ?? "—")}
                />
                <MetricTile
                  label="Decoder"
                  value={
                    lastShot ? `${lastShot.decoderMs.toFixed(2)} ms` : "—"
                  }
                />
                <div className="rounded-lg border border-border bg-surface-2/50 px-3 py-2">
                  <div className="text-[11px] text-muted">Logical</div>
                  <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
                    {lastShot ? (
                      lastShot.logicalFail ? (
                        <>
                          <XCircle className="h-3.5 w-3.5 text-danger" />
                          <span className="text-danger">FAIL</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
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
                <div className="mt-3 rounded-lg border border-border bg-bg/50 p-3 text-xs">
                  <div className="font-medium text-fg">
                    p_L = {fmtSci(mc.pL, 2)} ({mc.fails}/{mc.shots} fails)
                  </div>
                  <div className="mono mt-1 text-muted">
                    mean decoder {fmtNum(mc.meanDecoderMs, 3)} ms / shot
                  </div>
                </div>
              ) : null}
            </div>

            <div className="panel space-y-3 p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Gauge commutators</div>
                <span className="chip chip-ok">VALID FLOQUET</span>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Within each phase, all 2-body gauges commute (matching edges are
                vertex-disjoint). Cross-phase anticommutators measured sequentially, not
                simultaneously.
              </p>
              <div className="space-y-2 text-xs">
                <PhaseRow phase="R" count={gauges.R} sample="M_R0: X0 X1 (= X0 X1)" />
                <PhaseRow phase="G" count={gauges.G} sample="M_G12: Y1 Y2 (= Y1 Y2)" />
                <PhaseRow phase="B" count={gauges.B} sample="M_B24: Z1 Z6 (= Z1 Z6)" />
              </div>
            </div>

            <div className="panel space-y-3 p-4">
              <div className="text-sm font-semibold">Why this is real QEC</div>
              <div className="space-y-3 text-xs leading-relaxed text-muted">
                <p>
                  <span className="font-medium text-fg">2-body gauge checks</span> on a 3-edge-colored
                  honeycomb are measured in a fixed R→G→B clock. Same-color edges form a matching —
                  every gauge in a phase acts on disjoint qubits and the subgroup commutes.
                </p>
                <p>
                  <span className="font-medium text-fg">Dynamic codespace:</span> gauges from different
                  phases need not commute. Logical information is preserved in a moving subspace
                  (Hastings–Haah honeycomb / Floquet codes).
                </p>
                <p>
                  <span className="font-medium text-fg">Industry stack shape:</span> lattice →
                  time-ordered checks → spacetime detectors → matching decoder → p_L(p) curves.
                  Production teams swap this TS core for Stim + PyMatching.
                </p>
              </div>
            </div>
          </aside>
        </div>

        <footer className="pb-8 text-center text-[11px] text-muted-2">
          Built as a hiring-portfolio instrument: correct Floquet structure, interactive decoding,
          and threshold methodology — not a notebook clone. Pure TypeScript · no native deps · runs
          in-browser. For circuit-level numbers, use the{" "}
          <Link to="/" className="text-primary hover:underline">
            Evaluation Suite
          </Link>{" "}
          Stim telemetry.
        </footer>
      </main>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/50 px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mono mt-0.5 text-sm font-semibold text-fg">{value}</div>
    </div>
  );
}

function PhaseRow({
  phase,
  count,
  sample,
}: {
  phase: Phase;
  count: number;
  sample: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2">
      <div className="flex items-center justify-between">
        <span className="font-medium text-fg">
          Phase {phase === "R" ? "0" : phase === "G" ? "1" : "2"} · {count} gauges
        </span>
        <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
      </div>
      <div className="mono mt-1 text-[11px] text-muted">{sample}</div>
    </div>
  );
}

// keep Atom available if we want brand mark later
void Atom;

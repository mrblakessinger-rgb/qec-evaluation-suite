import { useEffect, useState } from "react";
import { HappyAboutMethods } from "@/components/qec/HappyAboutMethods";
import { HappyLiveDisk } from "@/components/qec/HappyLiveDisk";
import { HappyTelemetryPanel } from "@/components/qec/HappyTelemetryPanel";
import { HappyStressPanel } from "@/components/qec/HappyStressPanel";
import { HappyGeAblationPanel } from "@/components/qec/HappyGeAblationPanel";
import { HappyGePatternStressPanel } from "@/components/qec/HappyGePatternStressPanel";
import {
  loadGeometryLab,
  loadHappyCodeMetrics,
  loadHappyGeAblationMetrics,
  loadHappyGeAblationMetricsDepth2,
  loadHappyGePatternStress,
  loadHyperbolicLab,
} from "@/lib/data/load";
import type {
  GeometryLabData,
  HappyCodeMetrics,
  HappyGeAblationMetrics,
  HappyGePatternStressMetrics,
  HyperbolicLabData,
} from "@/lib/data/types";
import { cn, fmtNum } from "@/lib/utils";

type Tab = "B" | "C";

export function GeometryLabToggle() {
  const [tab, setTab] = useState<Tab>("B");
  const [geometry, setGeometry] = useState<GeometryLabData | null>(null);
  const [hyperbolic, setHyperbolic] = useState<HyperbolicLabData | null>(null);
  const [happy, setHappy] = useState<HappyCodeMetrics | null>(null);
  const [geAblation, setGeAblation] = useState<HappyGeAblationMetrics | null>(
    null,
  );
  const [geAblationD2, setGeAblationD2] = useState<HappyGeAblationMetrics | null>(
    null,
  );
  const [gePattern, setGePattern] = useState<HappyGePatternStressMetrics | null>(
    null,
  );
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      loadGeometryLab(),
      loadHyperbolicLab(),
      loadHappyCodeMetrics(),
      loadHappyGeAblationMetrics().catch(() => null),
      loadHappyGeAblationMetricsDepth2().catch(() => null),
      loadHappyGePatternStress().catch(() => null),
    ])
      .then(([g, h, hp, ge, ge2, gp]) => {
        setGeometry(g);
        setHyperbolic(h);
        setHappy(hp);
        setGeAblation(ge);
        setGeAblationD2(ge2);
        setGePattern(gp);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
            Geometric Exploration Sandbox
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-fg-muted">
            Compare non-regular spatial tilings against peer-reviewed topological QEC
            manifolds. Layer A science core stays gated. Layer B is educational geometry —
            not circuit-level QEC.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "C" ? <HappyAboutMethods /> : null}
          <div className="inline-flex rounded-full border border-border bg-bg-subtle p-1">
            <button
              type="button"
              onClick={() => setTab("B")}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition",
                tab === "B" ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              Layer B · 3-Shape
            </button>
            <button
              type="button"
              onClick={() => setTab("C")}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition",
                tab === "C" ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              Layer C · {"{5,4}"} / HaPPY
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {err ? <p className="text-sm text-danger">{err}</p> : null}
        {!geometry || !hyperbolic ? (
          <div className="lab-grid h-64 animate-pulse rounded-md" />
        ) : tab === "B" ? (
          <LayerB geometry={geometry} />
        ) : (
          <LayerC
            hyperbolic={hyperbolic}
            happy={happy}
            geAblation={geAblation}
            geAblationD2={geAblationD2}
            gePattern={gePattern}
          />
        )}
      </div>
    </section>
  );
}

function LayerB({ geometry }: { geometry: GeometryLabData }) {
  const g = geometry.composite_graph;
  const wrap = geometry.periodic_wrap;
  const curv = geometry.gaussian_curvature.summary;
  const bench = geometry.honeycomb_torus_benchmark;
  const { nodes, edges, faces } = geometry.adjacency;

  const pad = 28;
  const xs = nodes.map((n) => n.pos[0]);
  const ys = nodes.map((n) => n.pos[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = 420;
  const h = 280;
  const s = Math.min(
    (w - 2 * pad) / Math.max(maxX - minX, 1e-6),
    (h - 2 * pad) / Math.max(maxY - minY, 1e-6),
  );
  const tx = (x: number) => pad + (x - minX) * s;
  const ty = (y: number) => h - pad - (y - minY) * s;
  const faceColors: Record<string, string> = {
    small_triangle: "rgba(94,234,212,0.22)",
    oblong_triangle: "rgba(96,165,250,0.18)",
    asymmetric_pentagon: "rgba(251,113,133,0.16)",
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-bg-subtle/50 p-4">
          <div className="text-[11px] font-semibold tracking-[0.12em] text-accent uppercase">
            Geometry Exploration — Not Circuit-Level QEC
          </div>
          <p className="mt-1 text-sm text-fg-muted">{geometry.ui_subtitle}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="chip">χ = {g.euler_characteristic_chi}</span>
            <span className="chip">genus ≈ {g.derived_genus}</span>
            <span className="chip">
              V={g.vertex_count} E={g.edge_count} F={g.face_count}
            </span>
            <span className="chip">topology_match: {String(geometry.topology_match)}</span>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-bg">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full">
            {faces.map((f) => (
              <polygon
                key={f.name}
                points={f.vertex_ids
                  .map((id) => {
                    const n = nodes.find((x) => x.id === id)!;
                    return `${tx(n.pos[0])},${ty(n.pos[1])}`;
                  })
                  .join(" ")}
                fill={faceColors[f.name] ?? "rgba(94,234,212,0.15)"}
                stroke="rgba(244,244,245,0.25)"
              />
            ))}
            {edges.map((e, i) => {
              const a = nodes.find((n) => n.id === e.u)!;
              const b = nodes.find((n) => n.id === e.v)!;
              return (
                <line
                  key={i}
                  x1={tx(a.pos[0])}
                  y1={ty(a.pos[1])}
                  x2={tx(b.pos[0])}
                  y2={ty(b.pos[1])}
                  stroke="rgba(244,244,245,0.35)"
                  strokeWidth={1.2}
                />
              );
            })}
            {nodes.map((n) => (
              <circle
                key={String(n.id)}
                cx={tx(n.pos[0])}
                cy={ty(n.pos[1])}
                r={3.5}
                fill="var(--color-accent)"
              />
            ))}
          </svg>
        </div>
        <p className="text-[11px] text-fg-subtle">
          wrap={String(!!wrap)} · curvature summary keys:{" "}
          {Object.keys(curv ?? {}).slice(0, 4).join(", ")} · bench:{" "}
          {bench ? "loaded" : "—"}
        </p>
      </div>
      <div className="space-y-3 text-xs text-fg-muted">
        <div className="rounded-xl border border-border p-4">
          <div className="text-sm font-medium text-fg">Layer B rules</div>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {(geometry.rules ?? []).slice(0, 6).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function LayerC({
  hyperbolic,
  happy,
  geAblation,
  geAblationD2,
  gePattern,
}: {
  hyperbolic: HyperbolicLabData;
  happy: HappyCodeMetrics | null;
  geAblation: HappyGeAblationMetrics | null;
  geAblationD2: HappyGeAblationMetrics | null;
  gePattern: HappyGePatternStressMetrics | null;
}) {
  const inv = hyperbolic.open_patch.invariants;
  const highlight = hyperbolic.closed_surface_highlight;
  const family = hyperbolic.closed_surface_family;

  return (
    <div className="space-y-6">
      {happy ? (
        <div className="space-y-6">
          <HappyTelemetryPanel data={happy} />
          {geAblation ? (
            <HappyGeAblationPanel data={geAblation} dataDepth2={geAblationD2} />
          ) : null}
          {gePattern ? <HappyGePatternStressPanel data={gePattern} /> : null}
          <HappyStressPanel />
          <div className="grid gap-4 lg:grid-cols-2">
            <HappyLiveDisk nBoundary={happy.n} kBulk={happy.k} />
            <div className="rounded-xl border border-border bg-bg-subtle/40 p-4 text-xs leading-relaxed text-fg-muted">
              <div className="text-sm font-medium text-fg">Live boundary erasure</div>
              <p className="mt-2">
                Toggle <span className="text-fg">Flat | Iso</span> on the depth-1 HaPPY
                network. Iso stacks shells (z0 center bulk, z1 outer faces, z2 rim legs)
                with orbit drag and projected hit-test. Decoder is the Phase 1 combinatorial
                greedy isometric push — view transforms never touch recovery logic.
              </p>
              <ul className="mt-3 space-y-1">
                <li className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />
                  Frozen MC chart/table load from{" "}
                  <span className="mono text-fg">/data/happy_code_metrics.json</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />
                  Phase C ablation:{" "}
                  <span className="mono text-fg">/data/happy_ge_ablation_metrics.json</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />
                  Depth-1 only (n=10, k=6). Depth-2 deferred.
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="lab-grid h-40 animate-pulse rounded-md" />
      )}

      <div className="border-t border-border pt-5">
        <div className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-fg-subtle uppercase">
          Closed {"{5,4}"} encoding family (reference counts)
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-bg-subtle/40 p-4">
            <div className="text-sm font-medium">{hyperbolic.label}</div>
            <p className="mt-1 text-xs text-fg-muted">{hyperbolic.ui_subtitle}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Stat label="highlight n" value={String(highlight.physical_qubits_n_edge)} />
              <Stat label="highlight k" value={String(highlight.logical_qubits_k_surface_code)} />
              <Stat label="genus g" value={String(highlight.genus_g)} />
              <Stat label="k/n" value={fmtNum(highlight.rate_k_over_n_edge, 3)} />
              <Stat label="patch V" value={String(inv.n_vertices)} />
              <Stat label="patch χ" value={String(inv.euler_characteristic_chi)} />
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[360px] text-left text-xs">
              <thead className="bg-bg-subtle text-fg-muted">
                <tr>
                  {["V", "E", "F", "χ", "g", "k", "k/n"].map((h) => (
                    <th key={h} className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {family.map((row) => (
                  <tr key={row.n_edges_E} className="border-t border-border/70">
                    <td className="mono px-2 py-1.5">{row.n_vertices_V}</td>
                    <td className="mono px-2 py-1.5">{row.n_edges_E}</td>
                    <td className="mono px-2 py-1.5">{row.n_faces_F}</td>
                    <td className="mono px-2 py-1.5">{row.euler_characteristic_chi}</td>
                    <td className="mono px-2 py-1.5">{row.genus_g}</td>
                    <td className="mono px-2 py-1.5">{row.logical_qubits_k_surface_code}</td>
                    <td className="mono px-2 py-1.5">{fmtNum(row.rate_k_over_n_edge, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg/40 px-3 py-2">
      <div className="text-[11px] text-fg-subtle">{label}</div>
      <div className="mono mt-0.5 text-sm font-medium">{value}</div>
    </div>
  );
}

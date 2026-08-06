import { useMemo, useState } from "react";
import type { GeometryLabData, HyperbolicLabData } from "@/lib/data/types";
import { cn, fmtNum } from "@/lib/utils";

type Tab = "B" | "C";

export function GeometrySandbox({
  geometry,
  hyperbolic,
}: {
  geometry: GeometryLabData;
  hyperbolic: HyperbolicLabData;
}) {
  const [tab, setTab] = useState<Tab>("B");

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
            Geometric Exploration Sandbox
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Compare non-regular spatial tilings against peer-reviewed topological QEC
            manifolds. Layer A science core stays gated.
          </p>
        </div>
        <div className="inline-flex rounded-full border border-border bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => setTab("B")}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition",
              tab === "B" ? "bg-primary text-primary-fg" : "text-muted hover:text-fg",
            )}
          >
            Layer B · 3-Shape
          </button>
          <button
            type="button"
            onClick={() => setTab("C")}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition",
              tab === "C" ? "bg-primary text-primary-fg" : "text-muted hover:text-fg",
            )}
          >
            Layer C · {"{5,4}"}
          </button>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {tab === "B" ? <LayerB geometry={geometry} /> : <LayerC hyperbolic={hyperbolic} />}
      </div>
    </section>
  );
}

function LayerB({ geometry }: { geometry: GeometryLabData }) {
  const g = geometry.composite_graph;
  const wrap = geometry.periodic_wrap;
  const curv = geometry.gaussian_curvature.summary;
  const bench = geometry.honeycomb_torus_benchmark;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">
            Composite unit cell
          </div>
          <p className="mt-1 text-sm text-muted">{geometry.ui_subtitle}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="chip">χ = {g.euler_characteristic_chi}</span>
            <span className="chip">genus ≈ {g.derived_genus}</span>
            <span className="chip">
              V={g.vertex_count} E={g.edge_count} F={g.face_count}
            </span>
            <span className={cn("chip", geometry.topology_match ? "chip-ok" : "")}>
              topology_match: {String(geometry.topology_match)}
            </span>
            <span className={cn("chip", geometry.topology_match_wrapped ? "chip-ok" : "")}>
              wrapped: {String(geometry.topology_match_wrapped)}
            </span>
          </div>
        </div>
        <CompositeCanvas geometry={geometry} />
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Stat
            label="deg min/max/avg"
            value={`${g.degree_summary.min}/${g.degree_summary.max}/${g.degree_summary.avg}`}
          />
          <Stat label="girth" value={String(g.girth)} />
          <Stat label="3-edge-colorable" value={String(g.is_3_edge_colorable)} />
          <Stat label="max deg ≤ 3" value={String(g.max_degree_leq_3)} />
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-sm font-medium">Gaussian curvature K(v)</div>
          <p className="mt-1 text-xs text-muted">
            K(v) = 2π − Σ θᵢ. Boundary vertices of an open cell have incomplete link → large K.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat label="mean K interior" value={fmtNum(curv.mean_K_interior, 3)} />
            <Stat label="spherical interior" value={String(curv.n_spherical_interior)} />
            <Stat label="hyperbolic interior" value={String(curv.n_hyperbolic_interior)} />
            <Stat label="boundary verts" value={String(curv.n_boundary)} />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-sm font-medium">
            Periodic wrap ({wrap.tiles_x}×{wrap.tiles_y})
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat label="χ after wrap" value={String(wrap.euler_characteristic_chi)} />
            <Stat label="genus" value={String(wrap.derived_genus)} />
            <Stat label="connected" value={String(wrap.is_connected)} />
            <Stat label="Lx / Ly" value={`${fmtNum(wrap.Lx, 2)} / ${fmtNum(wrap.Ly, 2)}`} />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-sm font-medium">Honeycomb torus benchmark</div>
          <p className="mt-1 text-xs text-muted">Closed torus reference — hex faces, 3-regular.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat
              label="V / E / F"
              value={`${bench.vertex_count}/${bench.edge_count}/${bench.face_count}`}
            />
            <Stat
              label="χ / genus"
              value={`${bench.euler_characteristic_chi} / ${bench.derived_genus}`}
            />
            <Stat label="3-regular" value={String(bench.max_degree_leq_3)} />
            <Stat label="3-edge-colorable" value={String(bench.is_3_edge_colorable)} />
          </div>
        </div>

        <ul className="space-y-1.5 text-xs text-muted">
          {geometry.rules.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-2" />
              {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CompositeCanvas({ geometry }: { geometry: GeometryLabData }) {
  const { nodes, edges, faces } = geometry.adjacency;
  const faceColors: Record<string, string> = {
    small_triangle: "rgba(45,212,191,0.22)",
    oblong_triangle: "rgba(103,232,249,0.18)",
    asymmetric_pentagon: "rgba(244,114,182,0.16)",
  };

  const pad = 28;
  const xs = nodes.map((n) => n.pos[0]);
  const ys = nodes.map((n) => n.pos[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = 420;
  const h = 280;
  const sx = (w - 2 * pad) / Math.max(maxX - minX, 1e-6);
  const sy = (h - 2 * pad) / Math.max(maxY - minY, 1e-6);
  const s = Math.min(sx, sy);
  const tx = (x: number) => pad + (x - minX) * s;
  const ty = (y: number) => h - pad - (y - minY) * s;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg-elevated">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label="Composite geometry cell"
      >
        {faces.map((f) => {
          const pts = f.vertex_ids
            .map((id) => {
              const n = nodes.find((x) => x.id === id)!;
              return `${tx(n.pos[0])},${ty(n.pos[1])}`;
            })
            .join(" ");
          return (
            <polygon
              key={f.name}
              points={pts}
              fill={faceColors[f.name] ?? "rgba(45,212,191,0.15)"}
              stroke="rgba(236,236,241,0.25)"
              strokeWidth={1}
            />
          );
        })}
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
              stroke="rgba(236,236,241,0.45)"
              strokeWidth={1.5}
            />
          );
        })}
        {nodes.map((n) => (
          <g key={n.id}>
            <circle cx={tx(n.pos[0])} cy={ty(n.pos[1])} r={5} fill="#2dd4bf" />
            <text
              x={tx(n.pos[0]) + 8}
              y={ty(n.pos[1]) - 8}
              fill="#8b8b9a"
              fontSize={10}
              fontFamily="JetBrains Mono, monospace"
            >
              {n.id}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function LayerC({ hyperbolic }: { hyperbolic: HyperbolicLabData }) {
  const inv = hyperbolic.open_patch.invariants;
  const highlight = hyperbolic.closed_surface_highlight;
  const family = hyperbolic.closed_surface_family;
  const curv = hyperbolic.curvature_summary;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">
            {hyperbolic.label}
          </div>
          <p className="mt-1 text-sm text-muted">{hyperbolic.ui_subtitle}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="chip chip-primary">
              Schläfli {"{"}
              {hyperbolic.schlafli.p},{hyperbolic.schlafli.q}
              {"}"}
            </span>
            <span className="chip">negative curvature: {String(curv.negative_curvature)}</span>
            <span className="chip">φ̄_int = {curv.mean_phi_interior}</span>
            <span className="chip">K̄_int = {fmtNum(curv.mean_K_interior, 3)}</span>
          </div>
        </div>

        <PoincareDisk hyperbolic={hyperbolic} />

        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-sm font-medium">
            Open Poincaré patch (depth {hyperbolic.open_patch.depth})
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat label="topology" value={inv.topology} />
            <Stat label="χ" value={String(inv.euler_characteristic_chi)} />
            <Stat label="V / E / F" value={`${inv.n_vertices}/${inv.n_edges}/${inv.n_faces}`} />
            <Stat label="interior / boundary" value={`${inv.n_interior} / ${inv.n_boundary}`} />
            <Stat label="mean degree" value={fmtNum(inv.mean_degree, 3)} />
            <Stat label="deg range" value={`${inv.degree_min}–${inv.degree_max}`} />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/60 p-4">
          <div className="text-sm font-medium">Closed-surface encoding highlight</div>
          <p className="mt-1 text-xs text-muted">{hyperbolic.encoding_summary.convention}</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat label="n (edge qubits)" value={String(highlight.physical_qubits_n_edge)} />
            <Stat label="k logical" value={String(highlight.logical_qubits_k_surface_code)} />
            <Stat label="χ" value={String(highlight.euler_characteristic_chi)} />
            <Stat label="genus g" value={String(highlight.genus_g)} />
            <Stat label="k/n" value={fmtNum(highlight.rate_k_over_n_edge, 3)} />
            <Stat label="asymptotic rate" value={fmtNum(highlight.asymptotic_rate_edge, 2)} />
          </div>
          <p className="mt-3 text-xs text-muted">
            {hyperbolic.encoding_summary.compare_surface_code_rate}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[420px] text-left text-xs">
            <thead className="bg-surface-2 text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">V</th>
                <th className="px-3 py-2 font-medium">E</th>
                <th className="px-3 py-2 font-medium">F</th>
                <th className="px-3 py-2 font-medium">χ</th>
                <th className="px-3 py-2 font-medium">g</th>
                <th className="px-3 py-2 font-medium">k</th>
                <th className="px-3 py-2 font-medium">k/n</th>
              </tr>
            </thead>
            <tbody>
              {family.map((row) => (
                <tr
                  key={row.n_edges_E}
                  className={cn(
                    "border-t border-border/70",
                    row.n_edges_E === highlight.physical_qubits_n_edge && "bg-primary/5",
                  )}
                >
                  <td className="mono px-3 py-2">{row.n_vertices_V}</td>
                  <td className="mono px-3 py-2">{row.n_edges_E}</td>
                  <td className="mono px-3 py-2">{row.n_faces_F}</td>
                  <td className="mono px-3 py-2">{row.euler_characteristic_chi}</td>
                  <td className="mono px-3 py-2">{row.genus_g}</td>
                  <td className="mono px-3 py-2">{row.logical_qubits_k_surface_code}</td>
                  <td className="mono px-3 py-2">{fmtNum(row.rate_k_over_n_edge, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="space-y-1.5 text-xs text-muted">
          {hyperbolic.rules.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-2" />
              {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PoincareDisk({ hyperbolic }: { hyperbolic: HyperbolicLabData }) {
  const faces = hyperbolic.open_patch.embedding?.faces?.slice(0, 30) ?? [];
  const n = Math.min(hyperbolic.open_patch.invariants.n_vertices, 80);
  const interior = hyperbolic.open_patch.embedding?.interior_vertex_ids ?? [];
  const interiorSet = useMemo(() => new Set(interior), [interior]);

  const positions = useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [];
    const rings = 4;
    let idx = 0;
    for (let r = 0; r < rings && idx < n; r++) {
      const radius = r === 0 ? 0 : 0.22 + r * 0.18;
      const count = r === 0 ? 1 : Math.min(5 * r, n - idx);
      for (let i = 0; i < count && idx < n; i++, idx++) {
        if (r === 0) {
          pts.push({ x: 0, y: 0 });
        } else {
          const a = (i / count) * Math.PI * 2 + r * 0.2;
          pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
        }
      }
    }
    // Deterministic fill for remaining
    let k = 0;
    while (pts.length < n) {
      const a = (k * 2.399963) % (Math.PI * 2);
      const rad = 0.55 + ((k * 0.07) % 0.3);
      pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      k++;
    }
    return pts;
  }, [n]);

  const size = 360;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.46;
  const map = (x: number, y: number) => ({ px: cx + x * R, py: cy + y * R });
  const chi = hyperbolic.open_patch.invariants.euler_characteristic_chi;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg-elevated">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label="Poincaré disk {5,4}"
      >
        <circle cx={cx} cy={cy} r={R} fill="#0a0a10" stroke="#34344a" strokeWidth={1.5} />
        <circle cx={cx} cy={cy} r={R * 0.66} fill="none" stroke="#262633" strokeDasharray="3 4" />
        <circle cx={cx} cy={cy} r={R * 0.33} fill="none" stroke="#262633" strokeDasharray="3 4" />

        {faces.slice(0, 20).map((f) => {
          const ids = f.vertex_ids.filter((id) => id < positions.length);
          if (ids.length < 3) return null;
          const pts = ids
            .map((id) => {
              const p = map(positions[id].x, positions[id].y);
              return `${p.px},${p.py}`;
            })
            .join(" ");
          return (
            <polygon
              key={f.id}
              points={pts}
              fill="rgba(45,212,191,0.08)"
              stroke="rgba(45,212,191,0.35)"
              strokeWidth={1}
            />
          );
        })}

        {positions.map((p, i) => {
          const { px, py } = map(p.x, p.y);
          const isInt = interiorSet.has(i);
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={isInt ? 3.2 : 2.2}
              fill={isInt ? "#2dd4bf" : "#5c5c6e"}
            />
          );
        })}

        <text x={cx} y={size - 14} textAnchor="middle" fill="#8b8b9a" fontSize={11}>
          {`Poincaré disk · truncated {5,4} · χ≈${chi} · educational viz`}
        </text>
      </svg>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-bg/40 px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mono mt-0.5 text-sm font-medium text-fg">{value}</div>
    </div>
  );
}

export function TheoryPanel() {
  return (
    <div className="panel space-y-3 p-4">
      <h3 className="text-sm font-semibold">Why this is real QEC</h3>
      <div className="space-y-3 text-xs leading-relaxed text-fg-muted">
        <p>
          <span className="font-medium text-fg">2-body gauge checks</span> on a
          3-edge-colored honeycomb are measured in a fixed R→G→B clock. Same-color
          edges form a matching — every gauge in a phase acts on disjoint qubits
          and the subgroup commutes.
        </p>
        <p>
          <span className="font-medium text-fg">Dynamic codespace:</span> gauges
          from different phases need not commute. Logical information is preserved
          in a moving subspace (Hastings–Haah honeycomb / Floquet codes).
        </p>
        <p>
          <span className="font-medium text-fg">Industry stack shape:</span> lattice
          → time-ordered checks → spacetime detectors → matching decoder → p_L(p)
          curves. Production teams swap this TS core for Stim + PyMatching.
        </p>
      </div>
      <pre className="overflow-x-auto rounded-md border border-border bg-bg p-3 text-[10px] leading-relaxed text-fg-subtle">
{`schedule: for t in periods:
  noise(p) for phase in {R:XX, G:YY, B:ZZ}:
    measure gauges[phase]  # commuting
    detect vs previous
    decode(detectors) MWPM`}
      </pre>
    </div>
  );
}

import type {
  FloquetCompareData,
  GeometryLabData,
  HappyCodeMetrics,
  HappyGeAblationMetrics,
  HappyGePatternStressMetrics,
  HyperbolicLabData,
  SurfaceBaselineData,
} from "./types";

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export function loadSurfaceBaseline() {
  return fetchJson<SurfaceBaselineData>("/data/surface_baseline_metrics.json");
}

export function loadFloquetCompare() {
  return fetchJson<FloquetCompareData>("/data/floquet_vs_surface_metrics.json");
}

export function loadGeometryLab() {
  return fetchJson<GeometryLabData>("/data/geometry_lab_metrics.json");
}

export function loadHyperbolicLab() {
  return fetchJson<HyperbolicLabData>("/data/hyperbolic_lab_metrics.json");
}

export function loadHappyCodeMetrics() {
  return fetchJson<HappyCodeMetrics>("/data/happy_code_metrics.json");
}

export function loadHappyGeAblationMetrics() {
  return fetchJson<HappyGeAblationMetrics>(
    "/data/happy_ge_ablation_metrics.json",
  );
}

export function loadHappyGeAblationMetricsDepth2() {
  return fetchJson<HappyGeAblationMetrics>(
    "/data/happy_ge_ablation_metrics_depth2.json",
  );
}

export function loadHappyGePatternStress() {
  return fetchJson<HappyGePatternStressMetrics>(
    "/data/happy_ge_pattern_stress.json",
  );
}

export async function loadAllTelemetry() {
  const [surface, floquet, geometry, hyperbolic, happy] = await Promise.all([
    loadSurfaceBaseline(),
    loadFloquetCompare(),
    loadGeometryLab(),
    loadHyperbolicLab(),
    loadHappyCodeMetrics(),
  ]);
  return { surface, floquet, geometry, hyperbolic, happy };
}

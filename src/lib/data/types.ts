export type SurfaceMetric = {
  code_type: string;
  distance: number;
  rounds: number;
  p_physical: number;
  p_logical: number;
  p_logical_ci95_low: number;
  p_logical_ci95_high: number;
  total_errors: number;
  zero_errors_detected: boolean;
  num_detectors: number;
  num_observables: number;
  shots: number;
  latency_us_per_shot: number;
  seed: number;
  engine: string;
  noise_model: string;
  family?: string;
  suppression_ratio_R?: number;
};

export type SurfaceBaselineData = {
  schema_version: number;
  phase: number;
  title: string;
  generated_at: string;
  config: {
    distances: number[];
    noise_rates: number[];
    shots_per_point: number;
    seed: number;
    code: string;
    rounds_rule: string;
    decoder: string;
    notes: string[];
  };
  metrics: SurfaceMetric[];
};

export type FloquetMetric = SurfaceMetric & {
  layout_unit?: number;
  data_width?: number;
  data_height?: number;
  style?: string;
  obs?: string;
  graphlike_distance?: number;
  source?: string;
};

export type ComparisonRow = {
  distance: number;
  rounds: number;
  p_physical: number;
  surface_p_logical: number;
  floquet_p_logical: number;
  surface_R: number;
  floquet_R: number;
  R_ratio_floquet_over_surface: number;
  p_L_ratio_floquet_over_surface: number;
  latency_us_surface: number;
  latency_us_floquet: number;
  latency_ratio_floquet_over_surface: number;
  floquet_graphlike_distance: number;
  surface_num_detectors: number;
  floquet_num_detectors: number;
  surface_num_observables: number;
  floquet_num_observables: number;
  shots: number;
};

export type FloquetCompareData = {
  schema_version: number;
  phase: number;
  title: string;
  generated_at: string;
  config: Record<string, unknown>;
  gates: Record<string, unknown>;
  metrics: FloquetMetric[];
  comparisons: ComparisonRow[];
};

export type GeometryLabData = {
  schema_version: number;
  layer: string;
  status: string;
  label: string;
  ui_subtitle: string;
  unit_cell: {
    periods: { Lx: number; Ly: number };
    shapes: Array<{
      name: string;
      coordinates: number[][];
      is_placeholder: boolean;
    }>;
  };
  adjacency: {
    nodes: Array<{ id: number; pos: number[] }>;
    edges: Array<{ u: number; v: number; shape: string }>;
    faces: Array<{ name: string; vertex_ids: number[]; is_placeholder: boolean }>;
  };
  composite_graph: {
    vertex_count: number;
    edge_count: number;
    face_count: number;
    euler_characteristic_chi: number;
    derived_genus: number;
    degree_summary: { min: number; max: number; avg: number };
    face_distribution: Record<string, number>;
    max_degree_leq_3: boolean;
    is_3_edge_colorable: boolean;
    girth: number;
    is_placeholder_geometry: boolean;
  };
  periodic_wrap: {
    tiles_x: number;
    tiles_y: number;
    Lx: number;
    Ly: number;
    euler_characteristic_chi: number;
    derived_genus: number;
    is_connected: boolean;
  };
  gaussian_curvature: {
    vertices: Array<{
      vertex_id: number;
      pos: number[];
      angle_sum_rad: number;
      K: number;
      incident_faces: number;
      likely_boundary: boolean;
      class: string;
    }>;
    summary: {
      sum_K_all: number;
      sum_K_interior: number;
      mean_K_interior: number;
      n_flat_interior: number;
      n_hyperbolic_interior: number;
      n_spherical_interior: number;
      n_boundary: number;
    };
  };
  honeycomb_torus_benchmark: {
    vertex_count: number;
    edge_count: number;
    face_count: number;
    euler_characteristic_chi: number;
    derived_genus: number;
    degree_summary: { min: number; max: number; avg: number };
    max_degree_leq_3: boolean;
    is_3_edge_colorable: boolean;
    girth: number;
  };
  topology_match: boolean;
  topology_match_wrapped: boolean;
  rules: string[];
};

export type ClosedSurface = {
  schlafli: { p: number; q: number };
  closed: boolean;
  n_vertices_V: number;
  n_edges_E: number;
  n_faces_F: number;
  euler_characteristic_chi: number;
  genus_g: number;
  logical_qubits_k_surface_code: number;
  physical_qubits_n_edge: number;
  physical_qubits_n_vertex: number;
  rate_k_over_n_edge: number;
  rate_k_over_n_vertex: number;
  asymptotic_rate_edge: number;
  asymptotic_rate_vertex: number;
};

export type HyperbolicLabData = {
  schema_version: number;
  layer: string;
  status: string;
  label: string;
  ui_subtitle: string;
  schlafli: { p: number; q: number; meaning: string };
  references: string[];
  open_patch: {
    depth: number;
    invariants: {
      topology: string;
      n_vertices: number;
      n_edges: number;
      n_faces: number;
      euler_characteristic_chi: number;
      mean_degree: number;
      degree_min: number;
      degree_max: number;
      n_interior: number;
      n_boundary: number;
    };
    embedding?: {
      faces?: Array<{ id: number; vertex_ids: number[] }>;
      boundary_vertex_ids?: number[];
      interior_vertex_ids?: number[];
    };
  };
  closed_surface_family: ClosedSurface[];
  closed_surface_highlight: ClosedSurface;
  curvature_summary: {
    combinatorial_phi_target: number;
    polyhedral_K_target: number;
    mean_phi_interior: number;
    mean_K_interior: number;
    negative_curvature: boolean;
  };
  encoding_summary: {
    convention: string;
    highlight_n: number;
    highlight_k: number;
    highlight_chi: number;
    highlight_genus: number;
    highlight_rate_k_over_n: number;
    asymptotic_rate: number;
    compare_surface_code_rate: string;
  };
  rules: string[];
};

/** Phase 1 HaPPY telemetry — public/data/happy_code_metrics.json */
export type HappyMcPoint = {
  p_erase: number;
  n_trials: number;
  central_bulk_recovery_rate: number;
  full_multibulk_recovery_rate: number;
  central_successes?: number;
  full_successes?: number;
};

export type HappyCodeMetrics = {
  schema_version: number;
  phase: number;
  title: string;
  framing: string;
  prohibitions: string[];
  decoder: Record<string, string>;
  topology: {
    network: string;
    n_faces: number;
    n_internal_edges: number;
    n_radial_edges: number;
    n_circumferential_edges: number;
    total_spatial_leg_ends: number;
    contracted_leg_ends: number;
    n_physical_boundary: number;
    k_bulk_logicals: number;
    central_face: number;
    computed_not_hardcoded: boolean;
    network_depth?: number;
  };
  n: number;
  k: number;
  network_depth?: number;
  gate_p1: {
    pass: boolean;
    p_erase: number;
    central_bulk_recovery_rate: number;
    full_multibulk_recovery_rate: number;
  };
  monte_carlo: {
    p_erase_values: number[];
    n_trials_per_point: number;
    seed: number;
    elapsed_sec: number;
    points: HappyMcPoint[];
  };
  notes: string[];
};

/** Phase C — matched greedy vs GE ablation (public/data/happy_ge_ablation_metrics.json) */
export type HappyGeAblationPoint = {
  p_erase: number;
  n_trials: number;
  mean_face_count?: number;
  greedy_central: number;
  greedy_full: number;
  ge_central: number;
  ge_full: number;
  ge_only_wins?: number;
  ge_only_wins_full?: number;
  greedy_only_wins_central?: number;
  greedy_only_wins_full?: number;
};

export type HappyGeAblationMetrics = {
  schema_version: number;
  phase: string;
  title: string;
  framing: string;
  network_depth: number;
  n: number;
  k: number;
  n_faces?: number;
  mean_face_count?: number;
  gate_c0?: {
    pass: boolean;
    p_erase: number;
    greedy_central: number;
    greedy_full: number;
    ge_central: number;
    ge_full: number;
  };
  gate_c2_0?: {
    pass: boolean;
    p_erase: number;
    greedy_central: number;
    greedy_full: number;
    ge_central: number;
    ge_full: number;
  };
  monte_carlo: {
    matched_samples: boolean;
    p_erase_values: number[];
    n_trials_per_point: number;
    seed: number;
    elapsed_sec: number;
    mean_face_count?: number;
    points: HappyGeAblationPoint[];
  };
  dominance?: {
    ge_rates_dominate_or_tie_greedy: boolean;
    greedy_only_wins_observed: boolean;
    note: string;
  };
  notes?: string[];
};

/** Phase C3 — uniform vs clustered k-matched × greedy vs GE */
export type HappyGePatternStressPoint = {
  mode: "uniform" | "clustered";
  k: number;
  n_trials: number;
  greedy_central: number;
  greedy_full: number;
  ge_central: number;
  ge_full: number;
  both_ok_central: number;
  greedy_only_central: number;
  ge_only_central: number;
  both_fail_central: number;
  both_ok_full?: number;
  greedy_only_full?: number;
  ge_only_full?: number;
  both_fail_full?: number;
  n: number;
  network_depth: number;
  trials: number;
  seed: number;
};

export type HappyGePatternStressMetrics = {
  schema_version: number;
  phase: string;
  title: string;
  framing: string;
  network_depth: number;
  n: number;
  k_bulk: number;
  k_values: number[];
  modes: string[];
  gate_c3_0: {
    pass: boolean;
    k?: number;
    greedy_central: number;
    greedy_full: number;
    ge_central: number;
    ge_full: number;
  };
  monte_carlo: {
    matched_samples: boolean;
    n_trials_per_cell: number;
    seed: number;
    elapsed_sec: number;
    points: HappyGePatternStressPoint[];
  };
  k4_highlight?: {
    k: number;
    uniform_greedy_central: number;
    uniform_ge_central: number;
    clustered_greedy_central: number;
    clustered_ge_central: number;
    pattern_gap_greedy_central: number;
    pattern_gap_ge_central: number;
    greedy_only_uniform?: number;
    greedy_only_clustered?: number;
    note: string;
  };
  dominance?: {
    greedy_only_wins_observed: boolean;
    note: string;
  };
  notes?: string[];
};

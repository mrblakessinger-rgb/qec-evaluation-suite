export type CodeFamily = "floquet_honeycomb" | "surface_static";

export type Phase = "R" | "G" | "B" | null;

export type NodePos = { id: number; x: number; y: number };

export type GaugeEdge = {
  id: string;
  u: number;
  v: number;
  phase: "R" | "G" | "B";
  label: string;
};

export type Lattice = {
  n: number;
  size: number;
  nodes: NodePos[];
  edges: GaugeEdge[];
  k: number;
  d: number;
};

export type ShotResult = {
  dataErrors: number[];
  detections: Array<{ edgeId: string; matchedTo?: string }>;
  logicalFail: boolean;
  decoderMs: number;
  detectionCount: number;
  seed: number;
};

export type McPoint = {
  p: number;
  pL: number;
  fails: number;
  shots: number;
  meanDecoderMs: number;
};

export type ThresholdSweep = {
  family: CodeFamily;
  points: McPoint[];
};

export const FAMILY_LABELS: Record<CodeFamily, string> = {
  floquet_honeycomb: "Floquet honeycomb (dynamic)",
  surface_static: "Static surface (browser)",
};

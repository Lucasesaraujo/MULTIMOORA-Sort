// Tipos espelhados de backend/app/schemas.py. Mantenha os dois em sincronia.
export type CriterionType = "benefit" | "cost";
export interface Criterion { name: string; type: CriterionType; weight: number; min: number; max: number }
export interface Row { name: string; values: number[] }
export interface Options { variant: "B" | "C"; delta: "common" | "literal"; rule: "paper" | "pairwise"; shift: number }
export interface Problem {
  name: string;
  criteria: Criterion[];
  alternatives: Row[];
  classes: string[];
  boundary_profiles: Row[];
  central_profiles: Row[];
  options: Options;
}
export interface RowResult {
  name: string; kind: "alternative" | "profile"; normalized: number[];
  y: number; z: number; u: number; rank_rs: number; rank_rp: number; rank_fmf: number;
  delta_star_by_lens: number[]; delta_star: number; delta: number;
}
export interface AlternativeResult {
  index: number; name: string; position: number; delta: number; delta_star: number;
  class_index: number; class_name: string; class_index_paper: number;
}
export interface PairComparison { profile: string; wins_alternative: number; wins_profile: number; lenses: number[]; diff_y: number }
export interface SolveResult {
  weights: number[]; reference_point: number[]; profiles_used: Row[]; profile_deltas: number[];
  rows: RowResult[]; alternatives: AlternativeResult[]; ranking: number[]; class_counts: number[];
  pairwise: PairComparison[][] | null;
  dominance: { rs: number[][]; rp: number[][]; fmf: number[][]; mu: number[][] } | null;
}
export interface Robustness {
  reversal: { rule: "paper" | "pairwise"; changes: number; scenarios: number; details: { scenario: string; alternative: string; before: number; after: number }[] }[];
  sensitivity: { shift: number; class_counts: number[] }[];
  reversal_skipped: boolean;
}
export interface Counterfactual {
  alternative: string; class_index: number; already_best: boolean;
  items: { criterion: string; current: number; target: number | null; target_class?: number | null }[];
  combined?: { criterion: string; current: number; target: number | null; target_class?: number | null }[] | null;
  combined_class?: number | null;
}
export interface WeightSensitivity {
  criterion: string;
  current_weight: number;
  steps: { weight: number; class_counts: number[] }[];
}
export interface PdaAssignment { alternative: number; class_index: number }
export interface PdaResult {
  weights: number[];
  profiles: Row[];
  predicted: number[];
  accuracy: number;
  baseline_accuracy: number;
  matches: number;
  total: number;
  confusion: number[][];
}
export interface Preset { id: string; name: string; note: string }
export interface CsvParse { problem: Problem; domain_inferred: boolean; generated_profiles: ("boundary" | "central")[] }

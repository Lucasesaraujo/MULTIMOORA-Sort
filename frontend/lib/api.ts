import type { Counterfactual, CsvParse, PdaAssignment, PdaResult, Problem, Robustness, SolveResult, WeightSensitivity } from "./types";

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function readError(r: Response): Promise<string> {
  try {
    const j = await r.json();
    if (typeof j.detail === "string") return j.detail;
    if (Array.isArray(j.detail) && j.detail[0]?.msg) return String(j.detail[0].msg).replace(/^Value error, /, "");
  } catch { /* corpo não é JSON */ }
  return `Erro ${r.status} ao falar com o servidor.`;
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(BASE + path, init);
  } catch {
    throw new ApiError("Servidor indisponível. No plano gratuito do Render ele pode levar até um minuto para acordar.", 0);
  }
  if (!r.ok) throw new ApiError(await readError(r), r.status);
  return r;
}

const post = (path: string, body: unknown, signal?: AbortSignal) =>
  call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

export const api = {
  // acorda o backend (o plano gratuito do Render dorme após 15 minutos sem tráfego)
  wake: () => { fetch(BASE + "/api/health").catch(() => { /* o erro aparece na primeira chamada real */ }); },
  solve: async (p: Problem, signal?: AbortSignal): Promise<SolveResult> => (await post("/api/solve", p, signal)).json(),
  robustness: async (p: Problem, signal?: AbortSignal): Promise<Robustness> => (await post("/api/robustness", p, signal)).json(),
  counterfactual: async (p: Problem, alternative: number, signal?: AbortSignal): Promise<Counterfactual> =>
    (await post("/api/counterfactual", { problem: p, alternative }, signal)).json(),
  weightSensitivity: async (p: Problem, criterion: number, signal?: AbortSignal): Promise<WeightSensitivity> =>
    (await post("/api/weight-sensitivity", { problem: p, criterion }, signal)).json(),
  pda: async (p: Problem, assignments: PdaAssignment[], learn: "weights" | "profiles" | "both", signal?: AbortSignal): Promise<PdaResult> =>
    (await post("/api/pda", { problem: p, assignments, learn }, signal)).json(),
  parseCsv: async (file: File): Promise<CsvParse> => {
    const fd = new FormData();
    fd.append("file", file);
    return (await call("/api/csv/parse", { method: "POST", body: fd })).json();
  },
  exportCsv: async (p: Problem, kind: "results" | "input"): Promise<Blob> => (await post(`/api/export/csv?kind=${kind}`, p)).blob(),
  exportPdf: async (p: Problem): Promise<Blob> => (await post("/api/export/pdf", p)).blob(),
};

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

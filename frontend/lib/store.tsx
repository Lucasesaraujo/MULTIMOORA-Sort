"use client";
// Estado compartilhado da área de trabalho: o problema (no formato do protótipo), o resultado da API,
// o desfazer, o aviso (toast) e os estados de carregamento e erro.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { clone, decodeScenario, fresh, isValidStoredState, migratePresetId, syncProfiles, toProblem, toRes, toRob, validate, type Res, type Rob, type St } from "./mm";

const KEY = "mmsort-v2";
export type Status = "loading" | "ok" | "error" | "invalid";
export interface Toast { id: number; msg: string; canUndo: boolean }
interface Async<T> { status: "idle" | "loading" | "ok" | "error"; data: T | null; err: string }

interface Ctx {
  ready: boolean;
  st: St;
  ver: number;            // muda quando as tabelas precisam ser remontadas (carregar, desfazer, incluir, remover)
  sel: number;
  setSel: (i: number) => void;
  R: Res | null;
  Rst: St;                // o problema exatamente como estava quando R foi calculado
  status: Status;
  err: string;            // erro da API
  warn: string;           // erros e avisos de validação, como no protótipo
  busy: boolean;          // recalculando com um resultado anterior na tela
  retry: () => void;
  edit: (fn: (s: St) => void) => void;                                   // digitação: sem desfazer, sem remontar
  change: (fn: (s: St) => void, opts?: { undo?: boolean; remount?: boolean; now?: boolean }) => void;
  load: (s: St, msg?: string) => void;
  remount: () => void;
  canUndo: boolean;
  undo: () => void;
  toast: Toast | null;
  say: (msg: string, canUndo?: boolean) => void;
  rob: Async<Rob>;
  setRobActive: (on: boolean) => void;
  retryRob: () => void;
}
const C = createContext<Ctx | null>(null);

const message = (e: unknown) => e instanceof ApiError ? e.message : e instanceof Error ? e.message : String(e);

export function ProblemProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [st, setSt] = useState<St>(() => fresh("hospitais-b"));
  const [ver, setVer] = useState(0);
  const [sel, setSel] = useState(-1);
  const [R, setR] = useState<Res | null>(null);
  const [Rst, setRst] = useState<St>(() => fresh("hospitais-b"));
  const [status, setStatus] = useState<Status>("loading");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [rob, setRob] = useState<Async<Rob>>({ status: "idle", data: null, err: "" });
  const [robActive, setRobActive] = useState(false);
  const [robTick, setRobTick] = useState(0);
  const undoStack = useRef<St[]>([]);
  const stRef = useRef(st); stRef.current = st;
  const hasR = useRef(false); hasR.current = !!R;
  const robForR = useRef<Res | null>(null);
  const delay = useRef(0);
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);

  /* carrega cenário por link (#c=...) ou o que ficou salvo neste navegador */
  useEffect(() => {
    api.wake();
    try {
      const hash = window.location.hash;
      if (hash.startsWith("#c=")) {
        const linked = decodeScenario(hash.slice(3));
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        if (linked) {
          syncProfiles(linked);
          stRef.current = linked;
          setSt(linked);
          setVer((v) => v + 1);
          setToast({ id: Date.now(), msg: "Cenário carregado pelo link.", canUndo: false });
          clearTimeout(toastT.current);
          toastT.current = setTimeout(() => setToast(null), 4200);
          setReady(true);
          return;
        }
      }
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && typeof s === "object" && typeof s.preset === "string") s.preset = migratePresetId(s.preset);
      if (isValidStoredState(s)) { stRef.current = s; setSt(s); setVer((v) => v + 1); }
    } catch { /* armazenamento indisponível */ }
    setReady(true);
  }, []);

  const say = useCallback((msg: string, undoable = false) => {
    setToast({ id: Date.now(), msg, canUndo: undoable });
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const pushUndo = () => { undoStack.current.push(clone(stRef.current)); if (undoStack.current.length > 30) undoStack.current.shift(); setCanUndo(true); };

  const edit = useCallback((fn: (s: St) => void) => {
    const s = clone(stRef.current); if (s.preset !== "custom") s.preset = "custom"; fn(s);
    delay.current = 140; stRef.current = s; setSt(s);
  }, []);
  const change = useCallback((fn: (s: St) => void, opts: { undo?: boolean; remount?: boolean; now?: boolean } = {}) => {
    if (opts.undo) pushUndo();
    const s = clone(stRef.current); fn(s); syncProfiles(s);
    delay.current = opts.now === false ? 140 : 0; stRef.current = s; setSt(s);
    if (opts.remount) setVer((v) => v + 1);
  }, []);
  const load = useCallback((s: St, msg?: string) => {
    pushUndo(); syncProfiles(s); delay.current = 0; stRef.current = s; setSt(s); setSel(-1); setVer((v) => v + 1);
    if (msg) say(msg, true);
  }, [say]);
  const remount = useCallback(() => setVer((v) => v + 1), []);
  const undo = useCallback(() => {
    const prev = undoStack.current.pop(); if (!prev) return;
    setCanUndo(undoStack.current.length > 0); delay.current = 0; stRef.current = prev; setSt(prev); setSel(-1); setVer((v) => v + 1);
    say("Alteração desfeita.");
  }, [say]);

  const v = useMemo(() => validate(st), [st]);
  const warn = [...v.e, ...v.w].join(" ");

  /* recálculo: salva, valida e chama a API (140 ms depois da digitação, como no protótipo) */
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sem armazenamento */ }
    if (v.e.length) { setR(null); setStatus("invalid"); setBusy(false); return; }
    const ctrl = new AbortController();
    const snap = st;
    const t = setTimeout(() => {
      setBusy(true);
      if (!hasR.current) setStatus("loading");
      api.solve(toProblem(snap), ctrl.signal)
        .then((s) => {
          const res = toRes(s);
          setR(res); setRst(snap); setStatus("ok"); setErr("");
          setSel((cur) => {
            if (cur >= 0 && cur < res.n) return cur;
            const f = res.order.find((i) => res.cls[i] !== 0); return f === undefined ? 0 : f;
          });
        })
        .catch((e) => { if (ctrl.signal.aborted) return; setStatus("error"); setErr(message(e)); })
        .finally(() => { if (!ctrl.signal.aborted) setBusy(false); });
    }, delay.current);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, ready, tick]);

  /* robustez: só enquanto a aba Robustez está ativa e R ainda não foi avaliado */
  useEffect(() => {
    if (!robActive || !R) return;
    if (robForR.current === R) return;
    const ctrl = new AbortController(), cur = Rst, resSnap = R;
    setRob({ status: "loading", data: null, err: "" });
    api.robustness(toProblem(cur), ctrl.signal)
      .then((x) => { robForR.current = resSnap; setRob({ status: "ok", data: toRob(x, cur), err: "" }); })
      .catch((e) => { if (!ctrl.signal.aborted) setRob({ status: "error", data: null, err: message(e) }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [R, robActive, robTick]);

  const retry = useCallback(() => { setStatus("loading"); setTick((t) => t + 1); }, []);
  const retryRob = useCallback(() => { robForR.current = null; setRobTick((n) => n + 1); }, []);

  const value: Ctx = { ready, st, ver, sel, setSel, R, Rst, status, err, warn, busy, retry, edit, change, load, remount, canUndo, undo, toast, say, rob, setRobActive, retryRob };
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useProblem() {
  const c = useContext(C);
  if (!c) throw new Error("useProblem fora do ProblemProvider");
  return c;
}

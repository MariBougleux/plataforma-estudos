/** Abrir as páginas da prática já filtradas (ex.: a partir da disciplina ou do caderno de erros). */
import { href, navigate } from "@/lib/router";
import type { ConfigSimulado } from "./types";

export type FiltroQuestoes = { disciplinaId?: string; assunto?: string };

let filtroPendente: FiltroQuestoes | null = null;
export function abrirQuestoesCom(f: FiltroQuestoes) {
  filtroPendente = f;
  navigate(href("questoes"));
}
export function takeFiltroQuestoes(): FiltroQuestoes | null {
  const f = filtroPendente;
  filtroPendente = null;
  return f;
}

let configPendente: Partial<ConfigSimulado> | null = null;
export function novoSimuladoCom(c: Partial<ConfigSimulado>) {
  configPendente = c;
  navigate(href("simulados"));
}
export function takeConfigSimulado(): Partial<ConfigSimulado> | null {
  const c = configPendente;
  configPendente = null;
  return c;
}

/** Texto corrido (sem Markdown) para listas. */
export const resumoTexto = (md: string, max = 220) => {
  const t = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`|~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/**
 * Indicadores de desempenho. Tudo é calculado na hora a partir do que está
 * registrado (respostas, simulados, sessões de estudo, revisões de flashcards,
 * apostilas): nenhum número é estimado ou inventado. Sem dados, o indicador
 * fica vazio.
 *
 * Percentual de acertos: certa vale 1, "em parte" vale 0,5, errada vale 0
 * (o mesmo peso dos simulados).
 */
import type { Apostila } from "@/lib/apostila/types";
import { ordemLeitura } from "@/lib/apostila/plan";
import { localDateOf } from "@/lib/dates";
import { diasEntre, inicioDaSemana, listaDeDias, somarDias } from "@/lib/agenda/datas";
import type { SessaoEstudo } from "@/lib/agenda/types";
import { ehDificil } from "@/lib/flashcards/fila";
import type { Baralho, Cartao, DiaRevisao } from "@/lib/flashcards/types";
import { PESO_RESULTADO } from "@/lib/pratica/registro";
import type { ErroCaderno, Historico, Resultado, Simulado } from "@/lib/pratica/types";

export const PERIODOS = [
  { id: "7", rotulo: "7 dias", dias: 7 },
  { id: "30", rotulo: "30 dias", dias: 30 },
  { id: "90", rotulo: "90 dias", dias: 90 },
  { id: "tudo", rotulo: "Tudo", dias: 0 },
] as const;
export type PeriodoId = (typeof PERIODOS)[number]["id"];

/** Mínimo de tentativas para um assunto entrar na lista de dificuldades. */
export const MIN_TENTATIVAS_ASSUNTO = 3;
export const LIMIAR_DIFICULDADE = 0.6;

export type Filtro = { de: string; ate: string; disciplinaId: string };

export function filtroDoPeriodo(periodo: PeriodoId, hoje: string, disciplinaId: string): Filtro {
  const p = PERIODOS.find((x) => x.id === periodo) ?? PERIODOS[1];
  return { de: p.dias ? somarDias(hoje, -(p.dias - 1)) : "", ate: hoje, disciplinaId };
}

const noPeriodo = (data: string, f: Filtro) => !!data && (!f.de || data >= f.de) && data <= f.ate;

export type TentativaPlana = { questaoId: string; disciplinaId: string; assunto: string; data: string; resultado: Resultado; segundos: number; simulado: boolean };

export function tentativas(hist: Historico[], f: Filtro): TentativaPlana[] {
  const out: TentativaPlana[] = [];
  for (const h of hist) {
    if (f.disciplinaId && h.disciplinaId !== f.disciplinaId) continue;
    for (const t of h.tentativas) {
      const data = localDateOf(t.em);
      if (!noPeriodo(data, f)) continue;
      out.push({ questaoId: h.id, disciplinaId: h.disciplinaId, assunto: h.assunto, data, resultado: t.resultado, segundos: t.segundos, simulado: !!t.simuladoId });
    }
  }
  return out;
}

export type Placar = { n: number; pontos: number; certas: number; parciais: number; erradas: number };
export const placarVazio = (): Placar => ({ n: 0, pontos: 0, certas: 0, parciais: 0, erradas: 0 });
export function somar(p: Placar, r: Resultado) {
  p.n++;
  p.pontos += PESO_RESULTADO[r];
  if (r === "certa") p.certas++;
  else if (r === "parcial") p.parciais++;
  else p.erradas++;
}
/** 0 a 1, ou null sem tentativas. */
export const taxa = (p: Placar) => (p.n ? p.pontos / p.n : null);

export function placar(lista: TentativaPlana[]): Placar {
  const p = placarVazio();
  for (const t of lista) somar(p, t.resultado);
  return p;
}

export function agrupar<K extends string>(lista: TentativaPlana[], chave: (t: TentativaPlana) => K): Map<K, Placar> {
  const m = new Map<K, Placar>();
  for (const t of lista) {
    const k = chave(t);
    const p = m.get(k) ?? placarVazio();
    somar(p, t.resultado);
    m.set(k, p);
  }
  return m;
}

/** Assuntos com mais dificuldade: acerto abaixo de 60% com pelo menos 3 tentativas, do pior para o melhor. */
export function assuntosDificeis(lista: TentativaPlana[]) {
  return [...agrupar(lista, (t) => `${t.disciplinaId}|${t.assunto}` as string)]
    .map(([k, p]) => ({ disciplinaId: k.split("|")[0], assunto: k.slice(k.indexOf("|") + 1), placar: p, taxa: taxa(p) ?? 0 }))
    .filter((a) => a.assunto && a.placar.n >= MIN_TENTATIVAS_ASSUNTO && a.taxa < LIMIAR_DIFICULDADE)
    .sort((a, b) => a.taxa - b.taxa || b.placar.n - a.placar.n);
}

export type PontoSerie = { chave: string; rotulo: string; de: string; ate: string; valor: number | null; n: number };

/**
 * Agrupa por dia (até 31 dias) ou por semana (domingo a sábado).
 * Para "Tudo", começa na primeira data com dados.
 */
export function baldes(f: Filtro, primeiraData: string): { de: string; ate: string }[] {
  const de = f.de || primeiraData || f.ate;
  if (diasEntre(de, f.ate) < 31) return listaDeDias(de, f.ate).map((d) => ({ de: d, ate: d }));
  const out: { de: string; ate: string }[] = [];
  for (let s = inicioDaSemana(de); s <= f.ate; s = somarDias(s, 7)) out.push({ de: s < de ? de : s, ate: somarDias(s, 6) > f.ate ? f.ate : somarDias(s, 6) });
  return out;
}

const rotuloData = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function evolucaoAcertos(lista: TentativaPlana[], f: Filtro): PontoSerie[] {
  const primeira = lista.reduce((m, t) => (!m || t.data < m ? t.data : m), "");
  if (!primeira) return [];
  return baldes(f, primeira).map((b) => {
    const p = placar(lista.filter((t) => t.data >= b.de && t.data <= b.ate));
    return { chave: b.de, rotulo: b.de === b.ate ? rotuloData(b.de) : `${rotuloData(b.de)}–${rotuloData(b.ate)}`, de: b.de, ate: b.ate, valor: taxa(p), n: p.n };
  });
}

export function sessoesDoFiltro(s: SessaoEstudo[], f: Filtro): SessaoEstudo[] {
  return s.filter((x) => x.fim && noPeriodo(localDateOf(x.inicio), f) && (!f.disciplinaId || x.disciplinaId === f.disciplinaId));
}

export function tempoPorBalde(s: SessaoEstudo[], f: Filtro): PontoSerie[] {
  const primeira = s.reduce((m, x) => (!m || localDateOf(x.inicio) < m ? localDateOf(x.inicio) : m), "");
  if (!primeira) return [];
  return baldes(f, primeira).map((b) => {
    const doBalde = s.filter((x) => {
      const d = localDateOf(x.inicio);
      return d >= b.de && d <= b.ate;
    });
    return { chave: b.de, rotulo: b.de === b.ate ? rotuloData(b.de) : `${rotuloData(b.de)}–${rotuloData(b.ate)}`, de: b.de, ate: b.ate, valor: doBalde.reduce((n, x) => n + x.minutos, 0), n: doBalde.length };
  });
}

// ---- Flashcards ----

export function flashcardsNoPeriodo(dias: DiaRevisao[], f: Filtro) {
  const lista = dias.filter((d) => noPeriodo(d.data, f));
  const revisados = lista.reduce((n, d) => n + d.revisados, 0);
  const errei = lista.reduce((n, d) => n + d.errei, 0);
  return {
    revisados,
    novos: lista.reduce((n, d) => n + d.novos, 0),
    lembrados: revisados ? (revisados - errei) / revisados : null,
    minutos: Math.round(lista.reduce((n, d) => n + d.segundos, 0) / 60),
    diasComRevisao: lista.filter((d) => d.revisados > 0).length,
  };
}

/** Cartões com mais dificuldade (esquecidos 3+ vezes ou dificuldade FSRS muito alta), dos mais esquecidos. */
export function cartoesDificeis(cartoes: Cartao[], baralhos: Baralho[], disciplinaId: string) {
  const ids = disciplinaId ? new Set(baralhos.filter((b) => b.disciplinaId === disciplinaId).map((b) => b.id)) : null;
  return cartoes
    .filter((c) => !c.suspenso && ehDificil(c) && (!ids || ids.has(c.baralhoId)))
    .sort((a, b) => b.agenda.lapses - a.agenda.lapses || b.agenda.difficulty - a.agenda.difficulty);
}

// ---- Apostilas ----

export function progressoApostilas(aps: Apostila[], disciplinaId: string) {
  return aps
    .filter((a) => !disciplinaId || a.disciplinaId === disciplinaId)
    .map((a) => {
      const prontas = ordemLeitura(a.etapas).filter((i) => i.etapa?.status === "feita");
      const estudadas = prontas.filter((i) => a.concluidas.includes(i.id)).length;
      return { apostila: a, prontas: prontas.length, estudadas, fracao: prontas.length ? estudadas / prontas.length : null };
    })
    .filter((x) => x.prontas > 0)
    .sort((a, b) => (b.apostila.ultimoAcesso || b.apostila.atualizadoEm).localeCompare(a.apostila.ultimoAcesso || a.apostila.atualizadoEm));
}

// ---- Simulados ----

export function historicoSimulados(sims: Simulado[], f: Filtro) {
  return sims
    .filter((s) => s.status === "finalizado" && s.resultado && noPeriodo(localDateOf(s.finalizadoEm), f))
    .filter((s) => !f.disciplinaId || s.config.disciplinaIds.includes(f.disciplinaId))
    .sort((a, b) => b.finalizadoEm.localeCompare(a.finalizadoEm));
}

// ---- Caderno de erros ----

export function errosPendentesPorAssunto(erros: ErroCaderno[], disciplinaId: string) {
  const m = new Map<string, { disciplinaId: string; assunto: string; n: number }>();
  for (const e of erros) {
    if (e.status !== "pendente" || (disciplinaId && e.disciplinaId !== disciplinaId)) continue;
    const k = `${e.disciplinaId}|${e.assunto}`;
    const r = m.get(k) ?? { disciplinaId: e.disciplinaId, assunto: e.assunto || "Sem assunto", n: 0 };
    r.n++;
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

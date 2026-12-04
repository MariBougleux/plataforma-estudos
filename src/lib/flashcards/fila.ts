/**
 * Quais cartões aparecem hoje e em que ordem.
 *
 * - Revisões (estado "Revisão") valem o dia inteiro em que vencem; as atrasadas também entram.
 * - Cartões aprendendo ou reaprendendo (passos de minutos) só aparecem quando chega a hora;
 *   se não sobrar mais nada, os que vencem nos próximos 20 minutos podem ser antecipados.
 * - Novos: até o limite diário (Configurar a revisão), na ordem em que foram criados,
 *   intercalados com as revisões (um novo a cada três revisões).
 */
import { todayLocal } from "@/lib/data/ids";
import { localDateOf } from "@/lib/dates";
import type { Baralho, Cartao, DiaRevisao } from "./types";

export const ANTECIPAR_MINUTOS = 20;

export type Escopo = { baralhoId?: string; disciplinaId?: string; assunto?: string };

export function noEscopo(c: Cartao, e: Escopo, baralhoDe: (id: string) => Baralho | undefined): boolean {
  if (e.baralhoId && c.baralhoId !== e.baralhoId) return false;
  if (e.disciplinaId && baralhoDe(c.baralhoId)?.disciplinaId !== e.disciplinaId) return false;
  if (e.assunto && c.assunto !== e.assunto) return false;
  return true;
}

const dataDe = (c: Cartao) => localDateOf(c.agenda.due);

/** Revisão ou passo de aprendizado que vence até o fim de hoje (inclui atrasados). */
export function venceHoje(c: Cartao, hoje = todayLocal()): boolean {
  return !c.suspenso && c.agenda.state !== 0 && dataDe(c) <= hoje;
}

/** Pronto para aparecer agora. */
export function disponivelAgora(c: Cartao, agora: Date, hoje = todayLocal()): boolean {
  if (c.suspenso) return false;
  if (c.agenda.state === 0) return true;
  if (c.agenda.state === 2) return dataDe(c) <= hoje;
  return new Date(c.agenda.due).getTime() <= agora.getTime();
}

/** Cartão com dificuldade de memorização: esquecido 3 vezes ou mais, ou com dificuldade FSRS muito alta. */
export const ehDificil = (c: Cartao) => c.agenda.state !== 0 && (c.agenda.lapses >= 3 || c.agenda.difficulty >= 9);

export function novosRestantesHoje(limite: number, dia: DiaRevisao | undefined): number {
  return Math.max(0, limite - (dia?.novos ?? 0));
}

export type Contagem = {
  total: number;
  /** Revisões e passos de aprendizado que vencem hoje. */
  paraHoje: number;
  /** Novos que entram hoje (respeitando o limite diário). */
  novosHoje: number;
  novos: number;
  aprendendo: number;
  suspensos: number;
  dificeis: number;
};

export function contar(lista: Cartao[], novosRestantes: number, hoje = todayLocal()): Contagem {
  const c: Contagem = { total: lista.length, paraHoje: 0, novosHoje: 0, novos: 0, aprendendo: 0, suspensos: 0, dificeis: 0 };
  for (const x of lista) {
    if (x.suspenso) {
      c.suspensos++;
      continue;
    }
    if (x.agenda.state === 0) c.novos++;
    if (x.agenda.state === 1 || x.agenda.state === 3) c.aprendendo++;
    if (venceHoje(x, hoje)) c.paraHoje++;
    if (ehDificil(x)) c.dificeis++;
  }
  c.novosHoje = Math.min(c.novos, novosRestantes);
  return c;
}

/** Cartões da sessão, na ordem: revisões vencidas (as mais atrasadas primeiro) intercaladas com os novos. */
export function montarFila(lista: Cartao[], novosRestantes: number, hoje = todayLocal()): string[] {
  const devidos = lista.filter((c) => venceHoje(c, hoje)).sort((a, b) => a.agenda.due.localeCompare(b.agenda.due));
  const novos = lista.filter((c) => !c.suspenso && c.agenda.state === 0).slice(0, Math.max(0, novosRestantes));
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < devidos.length || j < novos.length) {
    for (let k = 0; k < 3 && i < devidos.length; k++) out.push(devidos[i++].id);
    if (j < novos.length) out.push(novos[j++].id);
  }
  return out;
}

export type Escolha = { id: string | null; /** Sem cartão agora: quando o próximo passo de aprendizado vence. */ proximaEm: string | null; restantes: { novos: number; aprendendo: number; revisao: number } };

/** Próximo cartão da sessão. Os cartões já respondidos saem sozinhos (vencem em outro dia). */
export function escolherProximo(fila: string[], get: (id: string) => Cartao | undefined, agora: Date, hoje = todayLocal()): Escolha {
  const lista = fila.map(get).filter((c): c is Cartao => !!c && !c.suspenso);
  const aprendendo = lista.filter((c) => (c.agenda.state === 1 || c.agenda.state === 3) && dataDe(c) <= hoje).sort((a, b) => a.agenda.due.localeCompare(b.agenda.due));
  const restantes = {
    novos: lista.filter((c) => c.agenda.state === 0).length,
    aprendendo: aprendendo.length,
    revisao: lista.filter((c) => c.agenda.state === 2 && dataDe(c) <= hoje).length,
  };
  const t = agora.getTime();
  const vencido = aprendendo.find((c) => new Date(c.agenda.due).getTime() <= t);
  if (vencido) return { id: vencido.id, proximaEm: null, restantes };
  const daFila = lista.find((c) => c.agenda.state === 0 || (c.agenda.state === 2 && dataDe(c) <= hoje));
  if (daFila) return { id: daFila.id, proximaEm: null, restantes };
  const antecipavel = aprendendo.find((c) => new Date(c.agenda.due).getTime() <= t + ANTECIPAR_MINUTOS * 60_000);
  if (antecipavel) return { id: antecipavel.id, proximaEm: null, restantes };
  return { id: null, proximaEm: aprendendo[0]?.agenda.due ?? null, restantes };
}

/** Quantos cartões vencem em cada um dos próximos dias (os atrasados contam em hoje). */
export function previsaoPorDia(lista: Cartao[], dias: string[]): number[] {
  const out = dias.map(() => 0);
  if (!dias.length) return out;
  for (const c of lista) {
    if (c.suspenso || c.agenda.state === 0) continue;
    const d = dataDe(c);
    const i = d <= dias[0] ? 0 : dias.indexOf(d);
    if (i >= 0) out[i]++;
  }
  return out;
}

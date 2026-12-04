/**
 * Repetição espaçada com o FSRS (Free Spaced Repetition Scheduler), versão 6,
 * pela biblioteca aberta ts-fsrs (a mesma família de algoritmo usada no Anki).
 *
 * Como funciona, em resumo:
 * - Cada cartão tem uma "estabilidade" (S, em dias: o tempo até a chance de
 *   lembrar cair para 90%) e uma "dificuldade" (D, de 1 a 10).
 * - A chance de lembrar (recuperabilidade, R) cai com o tempo desde a última
 *   revisão, numa curva de esquecimento definida por S.
 * - A cada revisão, a nota (Errei, Difícil, Bom, Fácil) atualiza S e D; a próxima
 *   revisão é marcada para quando R chegar à retenção desejada (90% por padrão).
 * - Cartões novos e esquecidos passam por passos curtos (1 e 10 minutos; 10
 *   minutos ao reaprender) antes de ir para intervalos em dias.
 * - Intervalos de vários dias recebem uma pequena variação aleatória ("fuzz"),
 *   para os cartões criados juntos não vencerem sempre no mesmo dia.
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type FSRS } from "ts-fsrs";
import type { Agenda, Cartao, Estado, Nota, RegistroRevisao } from "./types";
import { MAX_REGISTROS } from "./types";

export const PASSOS_APRENDIZADO = ["1m", "10m"] as const;
export const PASSOS_REAPRENDIZADO = ["10m"] as const;
export const INTERVALO_MAXIMO_DIAS = 36500;

let cache: { retencao: number; f: FSRS } | null = null;

/** Agendador para a retenção desejada (de 0,70 a 0,97). */
export function agendador(retencao = 0.9): FSRS {
  const r = Math.min(0.97, Math.max(0.7, retencao));
  if (!cache || cache.retencao !== r)
    cache = {
      retencao: r,
      f: fsrs(
        generatorParameters({
          request_retention: r,
          maximum_interval: INTERVALO_MAXIMO_DIAS,
          enable_fuzz: true,
          enable_short_term: true,
          learning_steps: [...PASSOS_APRENDIZADO],
          relearning_steps: [...PASSOS_REAPRENDIZADO],
        }),
      ),
    };
  return cache.f;
}

export function agendaNova(agora = new Date()): Agenda {
  return deCard(createEmptyCard(agora));
}

export function paraCard(a: Agenda): Card {
  return {
    due: new Date(a.due),
    stability: a.stability,
    difficulty: a.difficulty,
    elapsed_days: 0,
    scheduled_days: a.scheduledDays,
    learning_steps: a.learningSteps,
    reps: a.reps,
    lapses: a.lapses,
    state: a.state,
    last_review: a.lastReview ? new Date(a.lastReview) : undefined,
  };
}

export function deCard(c: Card): Agenda {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number as Estado,
    lastReview: c.last_review ? c.last_review.toISOString() : "",
  };
}

export type Previsao = Record<Nota, Agenda>;

/** O que acontece com o cartão em cada nota (calculado na hora em que a resposta aparece). */
export function prever(a: Agenda, agora: Date, retencao: number): Previsao {
  const r = agendador(retencao).repeat(paraCard(a), agora);
  return { 1: deCard(r[Rating.Again].card), 2: deCard(r[Rating.Hard].card), 3: deCard(r[Rating.Good].card), 4: deCard(r[Rating.Easy].card) };
}

/** Novo estado do cartão depois da nota (usa a previsão já mostrada, se houver). */
export function avaliar(c: Cartao, nota: Nota, agora: Date, retencao: number, segundos: number, previsao?: Previsao): Pick<Cartao, "agenda" | "revisoes"> {
  const agenda = (previsao ?? prever(c.agenda, agora, retencao))[nota];
  const registro: RegistroRevisao = { em: agora.toISOString(), nota, estado: c.agenda.state, segundos: Math.max(0, Math.min(3600, Math.round(segundos))) };
  return { agenda, revisoes: [...c.revisoes, registro].slice(-MAX_REGISTROS) };
}

/** Volta o cartão a "novo" (recomeçar do zero). */
export function recomecar(agora = new Date()): Agenda {
  return agendaNova(agora);
}

/** Chance estimada de lembrar agora (0 a 1); null para cartões novos. */
export function chanceDeLembrar(a: Agenda, agora = new Date(), retencao = 0.9): number | null {
  if (a.state === 0 || !a.lastReview) return null;
  return agendador(retencao).get_retrievability(paraCard(a), agora, false);
}

/** Intervalo até a data, em texto curto: "1 min", "10 min", "2 h", "3 dias", "2 meses", "1,5 ano". */
export function intervaloTexto(ateIso: string, agora = new Date()): string {
  const min = Math.max(0, (new Date(ateIso).getTime() - agora.getTime()) / 60_000);
  if (min < 1) return "< 1 min";
  if (min < 60) return `${Math.round(min)} min`;
  const h = min / 60;
  if (h < 22) return `${Math.round(h)} h`;
  const d = Math.max(1, Math.round(h / 24));
  if (d < 31) return `${d} ${d === 1 ? "dia" : "dias"}`;
  const m = d / 30.4;
  if (m < 12) return `${Math.round(m)} ${Math.round(m) === 1 ? "mês" : "meses"}`;
  const anos = d / 365;
  return `${anos.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${anos < 2 ? "ano" : "anos"}`;
}

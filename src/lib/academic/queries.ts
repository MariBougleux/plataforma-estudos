/** Consultas derivadas da estrutura acadêmica (progresso, próximas datas…). */
import { todayLocal } from "@/lib/data/ids";
import type { Aula, Avaliacao, Disciplina, Periodo } from "./types";

/** "3 de 10 aulas estudadas" / "0 de 1 aula estudada". */
export function lessonCountLabel(done: number, total: number) {
  return `${done} de ${total} ${total === 1 ? "aula estudada" : "aulas estudadas"}`;
}

/** Fração de aulas estudadas (null quando não há aulas). */
export function lessonProgress(list: Aula[]): number | null {
  if (list.length === 0) return null;
  return list.filter((a) => a.status === "concluida").length / list.length;
}

export function subjectProgress(disciplinaId: string, allAulas: Aula[]) {
  return lessonProgress(allAulas.filter((a) => a.disciplinaId === disciplinaId));
}

/**
 * Períodos "atuais": os marcados como em andamento; se nenhum estiver, os que
 * incluem a data de hoje.
 */
export function currentPeriods(all: Periodo[], today = todayLocal()): Periodo[] {
  const running = all.filter((p) => p.status === "em-andamento");
  if (running.length) return running;
  return all.filter((p) => p.inicio && p.fim && p.inicio <= today && today <= p.fim);
}

/** Disciplinas ativas dos períodos atuais (ou todas as ativas, se não houver período atual). */
export function activeSubjects(allDisc: Disciplina[], allPer: Periodo[]): Disciplina[] {
  const current = new Set(currentPeriods(allPer).map((p) => p.id));
  const active = allDisc.filter((d) => !d.arquivada);
  return current.size ? active.filter((d) => current.has(d.periodoId)) : active;
}

export function upcoming(list: Avaliacao[], kinds: Avaliacao["tipo"][], today = todayLocal()) {
  return list
    .filter((a) => kinds.includes(a.tipo) && !a.concluida && a.data && a.data >= today)
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
}

/** Pendentes com data já passada. */
export function overdue(list: Avaliacao[], kinds: Avaliacao["tipo"][], today = todayLocal()) {
  return list.filter((a) => kinds.includes(a.tipo) && !a.concluida && a.data && a.data < today).sort((a, b) => a.data.localeCompare(b.data));
}

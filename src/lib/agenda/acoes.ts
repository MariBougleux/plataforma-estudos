/** Ações sobre um item do calendário, venha ele de onde vier. */
import { aulas, avaliacoes } from "@/lib/academic/store";
import { nowIso } from "@/lib/data/ids";
import { alternarConcluido } from "./store";
import { atividades } from "@/lib/extra/store";
import type { ItemAgenda } from "./types";

export const podeConcluir = (it: ItemAgenda) => it.fonte.tipo !== "flashcards";

export function alternarItem(it: ItemAgenda) {
  const f = it.fonte;
  if (f.tipo === "evento") alternarConcluido(f.evento, it.data);
  else if (f.tipo === "avaliacao") avaliacoes.update(f.id, { concluida: !it.concluido, atualizadoEm: nowIso() });
  else if (f.tipo === "aula") aulas.update(f.id, { status: it.concluido ? "pendente" : "concluida", atualizadoEm: nowIso() });
  else if (f.tipo === "extra") atividades.update(f.id, { concluido: !it.concluido, atualizadoEm: nowIso() });
}

export function rotuloConcluir(it: ItemAgenda): string {
  if (it.tipo === "prova") return it.concluido ? "Desmarcar: ainda não fiz" : "Marcar como feita";
  if (it.fonte.tipo === "avaliacao") return it.concluido ? "Desmarcar: ainda não entreguei" : "Marcar como entregue";
  if (it.fonte.tipo === "aula") return it.concluido ? "Marcar como a estudar" : "Marcar como estudada";
  if (it.fonte.tipo === "extra") return it.concluido ? "Desmarcar: ainda não aconteceu" : "Marcar como feito";
  return it.concluido ? "Desmarcar" : "Concluir";
}

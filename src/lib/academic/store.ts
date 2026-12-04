/**
 * Estrutura acadêmica, salva em data/users/<id>/acad/<coleção>.
 * Programa → Período → Disciplina → Unidade → Aula (+ avaliações e professores).
 */
import { createCollection } from "@/lib/data/collection";
import { bool, dateStr, idStr, num, oneOf, optNum, str, strList, timeStr, type Raw } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import {
  ASSESSMENT_TYPES,
  LESSON_STATUS,
  PERIOD_STATUS,
  PROGRAM_TYPES,
  SUBJECT_TONES,
  type Aula,
  type Avaliacao,
  type Disciplina,
  type Periodo,
  type Professor,
  type Programa,
  type Unidade,
} from "./types";
import { SUBJECT_ICON_KEYS } from "./icons";

const byOrder = (a: { ordem: number; criadoEm: string }, b: { ordem: number; criadoEm: string }) =>
  a.ordem - b.ordem || a.criadoEm.localeCompare(b.criadoEm);
const times = (r: Raw) => ({ criadoEm: str(r.criadoEm, 40) || nowIso(), atualizadoEm: str(r.atualizadoEm, 40) || nowIso() });

export const programas = createCollection<Programa>({
  group: "acad",
  name: "programas",
  compare: byOrder,
  sanitize: (id, r) => ({
    id,
    nome: str(r.nome, 120) || "Sem nome",
    tipo: oneOf(r.tipo, PROGRAM_TYPES, "graduacao"),
    instituicao: str(r.instituicao, 160),
    observacoes: str(r.observacoes, 4000),
    ordem: num(r.ordem),
    arquivado: bool(r.arquivado),
    ...times(r),
  }),
});

export const periodos = createCollection<Periodo>({
  group: "acad",
  name: "periodos",
  compare: byOrder,
  sanitize: (id, r) => {
    const programaId = idStr(r.programaId);
    if (!programaId) return null;
    return {
      id,
      programaId,
      nome: str(r.nome, 120) || "Sem nome",
      inicio: dateStr(r.inicio),
      fim: dateStr(r.fim),
      status: oneOf(r.status, PERIOD_STATUS, "planejado"),
      ordem: num(r.ordem),
      ...times(r),
    };
  },
});

export const disciplinas = createCollection<Disciplina>({
  group: "acad",
  name: "disciplinas",
  compare: byOrder,
  sanitize: (id, r) => {
    const periodoId = idStr(r.periodoId);
    if (!periodoId) return null;
    return {
      id,
      programaId: idStr(r.programaId),
      periodoId,
      nome: str(r.nome, 160) || "Sem nome",
      codigo: str(r.codigo, 40),
      cor: oneOf(r.cor, SUBJECT_TONES, "lilas"),
      icone: oneOf(r.icone, SUBJECT_ICON_KEYS, SUBJECT_ICON_KEYS[0]),
      cargaHoraria: optNum(r.cargaHoraria),
      professorIds: strList(r.professorIds, 30, 40),
      descricao: str(r.descricao, 8000),
      arquivada: bool(r.arquivada),
      ordem: num(r.ordem),
      ultimoAcesso: str(r.ultimoAcesso, 40),
      ...times(r),
    };
  },
});

export const professores = createCollection<Professor>({
  group: "acad",
  name: "professores",
  compare: (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
  sanitize: (id, r) => ({
    id,
    nome: str(r.nome, 120) || "Sem nome",
    contato: str(r.contato, 200),
    observacoes: str(r.observacoes, 2000),
    ...times(r),
  }),
});

export const unidades = createCollection<Unidade>({
  group: "acad",
  name: "unidades",
  compare: byOrder,
  sanitize: (id, r) => {
    const disciplinaId = idStr(r.disciplinaId);
    if (!disciplinaId) return null;
    return { id, disciplinaId, nome: str(r.nome, 160) || "Sem nome", descricao: str(r.descricao, 4000), ordem: num(r.ordem), ...times(r) };
  },
});

export const aulas = createCollection<Aula>({
  group: "acad",
  name: "aulas",
  compare: byOrder,
  sanitize: (id, r) => {
    const disciplinaId = idStr(r.disciplinaId);
    if (!disciplinaId) return null;
    return {
      id,
      disciplinaId,
      unidadeId: idStr(r.unidadeId),
      titulo: str(r.titulo, 200) || "Sem título",
      data: dateStr(r.data),
      assuntos: str(r.assuntos, 4000),
      status: oneOf(r.status, LESSON_STATUS, "pendente"),
      anotacoes: str(r.anotacoes, 60000),
      ordem: num(r.ordem),
      ...times(r),
    };
  },
});

export const avaliacoes = createCollection<Avaliacao>({
  group: "acad",
  name: "avaliacoes",
  compare: (a, b) => (a.data || "9999").localeCompare(b.data || "9999") || a.criadoEm.localeCompare(b.criadoEm),
  sanitize: (id, r) => {
    const disciplinaId = idStr(r.disciplinaId);
    if (!disciplinaId) return null;
    return {
      id,
      disciplinaId,
      tipo: oneOf(r.tipo, ASSESSMENT_TYPES, "prova"),
      titulo: str(r.titulo, 200) || "Sem título",
      data: dateStr(r.data),
      hora: timeStr(r.hora),
      conteudo: str(r.conteudo, 8000),
      peso: optNum(r.peso),
      nota: optNum(r.nota),
      notaMaxima: optNum(r.notaMaxima),
      concluida: bool(r.concluida),
      observacoes: str(r.observacoes, 4000),
      ...times(r),
    };
  },
});

/** Próximo número de ordem numa lista. */
export function nextOrder(items: { ordem: number }[]) {
  return items.reduce((m, i) => Math.max(m, i.ordem), 0) + 1;
}

/** Troca a posição de um item com o vizinho (para cima ou para baixo). */
export function moveItem<T extends { id: string; ordem: number }>(
  list: T[],
  id: string,
  dir: -1 | 1,
  save: (id: string, ordem: number) => void,
) {
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  // Renumera a lista inteira se houver ordens repetidas.
  const orders = list.map((x, k) => (new Set(list.map((y) => y.ordem)).size === list.length ? x.ordem : k + 1));
  [orders[i], orders[j]] = [orders[j], orders[i]];
  list.forEach((x, k) => {
    if (x.ordem !== orders[k]) save(x.id, orders[k]);
  });
}

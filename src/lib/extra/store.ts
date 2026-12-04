/** Coleções de extensão e pesquisa (data/users/<id>/extra/…), com leitura defensiva. */
import { useMemo } from "react";
import { createCollection } from "@/lib/data/collection";
import { bool, dateStr, idStr, num, oneOf, str, strList, timeStr, type Raw } from "@/lib/data/sanitize";
import { newId, nowIso } from "@/lib/data/ids";
import { somarDias } from "@/lib/agenda/datas";
import { PAPEIS_LIGA, SITUACOES_ETICA, SITUACOES_PROJETO, TIPOS_ATIVIDADE, type Atividade, type Liga, type OrigemAtividade, type Projeto } from "./types";

const iso = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(new Date(s).getTime()) ? s : "";
};
const https = (v: unknown) => {
  const s = str(v, 1000).trim();
  return /^https:\/\/[^\s]+$/i.test(s) ? s : "";
};

export function sanitizeLiga(id: string, r: Raw): Liga | null {
  const nome = str(r.nome, 160).trim();
  if (!nome) return null;
  return {
    id,
    nome,
    sigla: str(r.sigla, 30).trim(),
    papel: oneOf(r.papel, PAPEIS_LIGA, "membro"),
    papelOutro: str(r.papelOutro, 80).trim(),
    ingresso: dateStr(r.ingresso),
    termino: dateStr(r.termino),
    situacao: oneOf(r.situacao, ["ativa", "encerrada"] as const, "ativa"),
    descricao: str(r.descricao, 4000),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export function sanitizeProjeto(id: string, r: Raw): Projeto | null {
  const titulo = str(r.titulo, 300).trim();
  if (!titulo) return null;
  return {
    id,
    titulo,
    tema: str(r.tema, 300).trim(),
    orientador: str(r.orientador, 160).trim(),
    coorientador: str(r.coorientador, 160).trim(),
    modalidade: str(r.modalidade, 120).trim(),
    inicio: dateStr(r.inicio),
    termino: dateStr(r.termino),
    situacao: oneOf(r.situacao, SITUACOES_PROJETO, "planejado"),
    etica: oneOf(r.etica, SITUACOES_ETICA, ""),
    objetivo: str(r.objetivo, 4000),
    descricao: str(r.descricao, 8000),
    materialIds: strList(r.materialIds, 60, 40).filter((x) => idStr(x)),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export function sanitizeAtividade(id: string, r: Raw): Atividade | null {
  const origemId = idStr(r.origemId);
  const titulo = str(r.titulo, 300).trim();
  if (!origemId || !titulo) return null;
  return {
    id,
    origem: oneOf(r.origem, ["liga", "projeto"] as const, "liga"),
    origemId,
    tipo: oneOf(r.tipo, TIPOS_ATIVIDADE, "tarefa"),
    titulo,
    data: dateStr(r.data),
    hora: timeStr(r.hora),
    duracao: Math.max(0, Math.min(24 * 60, Math.round(num(r.duracao)))),
    local: str(r.local, 200),
    descricao: str(r.descricao, 8000),
    concluido: bool(r.concluido),
    presenca: oneOf(r.presenca, ["", "presente", "ausente"] as const, ""),
    horas: Math.max(0, Math.min(500, Math.round(num(r.horas) * 100) / 100)),
    link: https(r.link),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export const ligas = createCollection<Liga>({
  group: "extra",
  name: "ligas",
  sanitize: sanitizeLiga,
  compare: (a, b) => (a.situacao === b.situacao ? a.nome.localeCompare(b.nome, "pt-BR") : a.situacao === "ativa" ? -1 : 1),
});

export const projetos = createCollection<Projeto>({
  group: "extra",
  name: "projetos",
  sanitize: sanitizeProjeto,
  compare: (a, b) => (b.inicio || b.criadoEm).localeCompare(a.inicio || a.criadoEm),
});

export const atividades = createCollection<Atividade>({
  group: "extra",
  name: "atividades",
  sanitize: sanitizeAtividade,
  compare: (a, b) => (a.data || "9999").localeCompare(b.data || "9999") || a.hora.localeCompare(b.hora) || b.criadoEm.localeCompare(a.criadoEm),
});

export type NovaAtividade = Omit<Atividade, "id" | "criadoEm" | "atualizadoEm">;

/** Cria a atividade; com `repetirAte`, uma por semana até a data (no máximo 60), cada uma com a própria presença. */
export function criarAtividades(base: NovaAtividade, repetirAte = ""): string[] {
  const agora = nowIso();
  const datas = [base.data];
  if (base.data && repetirAte > base.data) {
    let d = somarDias(base.data, 7);
    while (d <= repetirAte && datas.length < 60) {
      datas.push(d);
      d = somarDias(d, 7);
    }
  }
  return datas.map((data) => atividades.add({ ...base, data, criadoEm: agora, atualizadoEm: agora }, newId()));
}

export const atividadesDe = (lista: Atividade[], origem: OrigemAtividade, origemId: string) => lista.filter((a) => a.origem === origem && a.origemId === origemId);

/** Exclui a liga ou o projeto e as atividades dele. */
export async function excluirOrigem(origem: OrigemAtividade, id: string) {
  await atividades.whenLoaded();
  for (const a of atividadesDe(atividades.all(), origem, id)) atividades.remove(a.id);
  if (origem === "liga") ligas.remove(id);
  else projetos.remove(id);
}

/** Carga horária registrada: encontros com presença (ou concluídos, se a presença não foi marcada) e ações. */
export function horasRegistradas(lista: Atividade[]): number {
  return lista.reduce((n, a) => (a.horas > 0 && a.presenca !== "ausente" && (a.presenca === "presente" || a.concluido) ? n + a.horas : n), 0);
}

export const horasTexto = (h: number) => `${h.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;

/** Atividades com o nome da liga (sigla, se houver) ou do projeto, para o cronograma e o painel. */
export function atividadesComContexto(lista: Atividade[], ls: Liga[], ps: Projeto[]): { a: Atividade; contexto: string }[] {
  const nomes = new Map<string, string>();
  for (const l of ls) nomes.set(`liga:${l.id}`, l.sigla || l.nome);
  for (const p of ps) nomes.set(`projeto:${p.id}`, p.titulo);
  return lista.flatMap((a) => {
    const contexto = nomes.get(`${a.origem}:${a.origemId}`);
    return contexto === undefined ? [] : [{ a, contexto }];
  });
}

/** Hook: as atividades já com contexto (lê as três coleções). */
export function useAtividadesComContexto() {
  const ats = atividades.useAll();
  const ls = ligas.useAll();
  const ps = projetos.useAll();
  return useMemo(() => atividadesComContexto(ats, ls, ps), [ats, ls, ps]);
}

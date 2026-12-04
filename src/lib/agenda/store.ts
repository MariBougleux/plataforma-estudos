/** Coleções do cronograma (data/users/<id>/agenda/…), com leitura defensiva. */
import { createCollection } from "@/lib/data/collection";
import { bool, dateStr, idStr, num, oneOf, str, timeStr, type Raw } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import { TIPOS_EVENTO, type Evento, type SessaoEstudo } from "./types";

const idOrEmpty = (v: unknown) => (v === "" ? "" : idStr(v));
const datas = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.map(dateStr).filter(Boolean))].slice(-max) : []);
const iso = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(new Date(s).getTime()) ? s : "";
};

export function sanitizeEvento(id: string, r: Raw): Evento | null {
  const data = dateStr(r.data);
  const titulo = str(r.titulo, 200).trim();
  if (!data || !titulo) return null;
  const repetirSemanal = bool(r.repetirSemanal);
  return {
    id,
    tipo: oneOf(r.tipo, TIPOS_EVENTO, "outro"),
    titulo,
    data,
    hora: timeStr(r.hora),
    duracao: Math.max(0, Math.min(24 * 60, Math.round(num(r.duracao)))),
    disciplinaId: idOrEmpty(r.disciplinaId),
    descricao: str(r.descricao, 4000),
    repetirSemanal,
    repetirAte: repetirSemanal ? dateStr(r.repetirAte) : "",
    excecoes: repetirSemanal ? datas(r.excecoes, 400) : [],
    concluidas: datas(r.concluidas, 400),
    origem: oneOf(r.origem, ["manual", "planejador"] as const, "manual"),
    motivo: str(r.motivo, 600),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export function sanitizeSessao(id: string, r: Raw): SessaoEstudo | null {
  const inicio = iso(r.inicio);
  if (!inicio) return null;
  return {
    id,
    inicio,
    fim: iso(r.fim),
    minutos: Math.max(0, Math.min(24 * 60, Math.round(num(r.minutos)))),
    disciplinaId: idOrEmpty(r.disciplinaId),
    eventoId: idOrEmpty(r.eventoId),
    descricao: str(r.descricao, 600),
    origem: oneOf(r.origem, ["cronometro", "manual"] as const, "manual"),
    criadoEm: iso(r.criadoEm) || nowIso(),
  };
}

export const eventos = createCollection<Evento>({
  group: "agenda",
  name: "eventos",
  sanitize: sanitizeEvento,
  compare: (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora),
});

export const sessoes = createCollection<SessaoEstudo>({
  group: "agenda",
  name: "sessoes",
  sanitize: sanitizeSessao,
  compare: (a, b) => a.inicio.localeCompare(b.inicio),
});

export type DadosEvento = Omit<Evento, "id" | "criadoEm" | "atualizadoEm" | "excecoes" | "concluidas" | "origem" | "motivo"> &
  Partial<Pick<Evento, "origem" | "motivo" | "concluidas">>;

export function criarEvento(d: DadosEvento): string {
  const agora = nowIso();
  return eventos.add({ excecoes: [], concluidas: [], origem: "manual", motivo: "", ...d, criadoEm: agora, atualizadoEm: agora });
}

/** Marca (ou desmarca) uma ocorrência como concluída. */
export function alternarConcluido(ev: Evento, data: string) {
  const atual = eventos.get(ev.id) ?? ev;
  const feitas = atual.concluidas.includes(data) ? atual.concluidas.filter((d) => d !== data) : [...atual.concluidas, data];
  eventos.update(ev.id, { concluidas: feitas, atualizadoEm: nowIso() });
}

/** Tira só um dia de um compromisso que se repete. */
export function pularOcorrencia(ev: Evento, data: string) {
  const atual = eventos.get(ev.id) ?? ev;
  eventos.update(ev.id, { excecoes: [...atual.excecoes, data], atualizadoEm: nowIso() });
}

// ---- Cronômetro ----

export function cronometroAtivo(lista: SessaoEstudo[]): SessaoEstudo | undefined {
  return lista.find((s) => !s.fim);
}

export function iniciarCronometro(disciplinaId: string, eventoId = "", descricao = ""): string {
  const agora = nowIso();
  return sessoes.add({ inicio: agora, fim: "", minutos: 0, disciplinaId, eventoId, descricao, origem: "cronometro", criadoEm: agora });
}

export const minutosDesde = (inicioIso: string, agora = new Date()) => Math.max(0, Math.round((agora.getTime() - new Date(inicioIso).getTime()) / 60_000));

export function encerrarCronometro(s: SessaoEstudo, minutos: number, descricao: string, disciplinaId: string) {
  sessoes.update(s.id, { fim: nowIso(), minutos: Math.max(0, Math.min(24 * 60, Math.round(minutos))), descricao: descricao.trim(), disciplinaId });
}

export function registrarTempo(d: { data: string; hora?: string; minutos: number; disciplinaId: string; descricao: string; eventoId?: string }): string {
  const [y, m, dia] = d.data.split("-").map(Number);
  const [h, min] = (d.hora || "12:00").split(":").map(Number);
  const inicio = new Date(y, m - 1, dia, h, min);
  const fim = new Date(inicio.getTime() + d.minutos * 60_000);
  return sessoes.add({
    inicio: inicio.toISOString(),
    fim: fim.toISOString(),
    minutos: Math.max(1, Math.min(24 * 60, Math.round(d.minutos))),
    disciplinaId: d.disciplinaId,
    eventoId: d.eventoId ?? "",
    descricao: d.descricao.trim(),
    origem: "manual",
    criadoEm: nowIso(),
  });
}

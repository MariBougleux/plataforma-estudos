import { createCollection } from "@/lib/data/collection";
import { idStr, oneOf, str, strList, type Raw } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import { LIMITES_TUTOR, MODOS_TUTOR, type Conversa, type Mensagem } from "./types";

const iso = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(new Date(s).getTime()) ? s : "";
};

function sanitizeMensagem(v: unknown): Mensagem | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Raw;
  const papel = oneOf(r.papel, ["estudante", "tutor"] as const, "estudante");
  const texto = str(r.texto, papel === "tutor" ? LIMITES_TUTOR.resposta : LIMITES_TUTOR.pergunta);
  if (!texto.trim()) return null;
  return { papel, texto, modo: oneOf(r.modo, MODOS_TUTOR, "duvida"), em: iso(r.em) || nowIso() };
}

export function sanitizeConversa(id: string, r: Raw): Conversa | null {
  const mensagens = Array.isArray(r.mensagens) ? r.mensagens.map(sanitizeMensagem).filter((m): m is Mensagem => !!m).slice(-LIMITES_TUTOR.mensagens) : [];
  return {
    id,
    titulo: str(r.titulo, 120).trim() || "Conversa",
    disciplinaId: r.disciplinaId === "" ? "" : idStr(r.disciplinaId),
    materialIds: strList(r.materialIds, 30, 40).filter((x) => /^[a-z0-9]{6,40}$/.test(x)),
    fontes: oneOf(r.fontes, ["materiais", "materiais-e-geral"] as const, "materiais-e-geral"),
    externaNome: str(r.externaNome, 200),
    externaTexto: str(r.externaTexto, LIMITES_TUTOR.externa),
    mensagens,
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export const conversas = createCollection<Conversa>({
  group: "tutor",
  name: "conversas",
  sanitize: sanitizeConversa,
  compare: (a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm),
});

export const tamanhoConversa = (c: Conversa) => c.externaTexto.length + c.mensagens.reduce((n, m) => n + m.texto.length + 60, 0);
export const conversaCheia = (c: Conversa) => tamanhoConversa(c) >= LIMITES_TUTOR.conversa || c.mensagens.length >= LIMITES_TUTOR.mensagens;

export function acrescentar(id: string, m: Mensagem) {
  const c = conversas.get(id);
  if (!c) return;
  conversas.update(id, { mensagens: [...c.mensagens, m], atualizadoEm: nowIso() });
}

/** Título a partir da primeira pergunta. */
export const tituloDe = (texto: string) => {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length > 70 ? t.slice(0, 67).trimEnd() + "…" : t || "Conversa";
};

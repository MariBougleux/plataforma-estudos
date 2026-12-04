/**
 * Leva as questões geradas numa apostila para o banco de questões.
 * O id vem do conteúdo (apostila + enunciado): importar de novo não duplica,
 * e uma questão gerada de novo (texto diferente) entra como questão nova.
 */
import { nowIso } from "@/lib/data/ids";
import type { Apostila, DadosSecao, Secao } from "@/lib/apostila/types";
import { questoes } from "./store";
import type { Questao } from "./types";

/** Código curto e estável a partir de um texto (dois hashes FNV-1a de 32 bits). */
export function codigoDe(texto: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return a.toString(36).padStart(7, "0") + b.toString(36).padStart(7, "0");
}

const ABCD = ["A", "B", "C", "D"] as const;
const normal = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

type Nova = Omit<Questao, "id">;

/** Questões (ainda sem id) contidas numa seção de apostila. */
export function questoesDaSecao(ap: Apostila, s: Secao): { id: string; q: Nova }[] {
  const d: DadosSecao | null = s.dados;
  if (!d) return [];
  const base = {
    disciplinaId: ap.disciplinaId,
    subassunto: "",
    origem: "apostila" as const,
    apostilaId: ap.id,
    favorita: false,
    criadoEm: nowIso(),
    atualizadoEm: nowIso(),
  };
  const id = (enunciado: string) => `ap${codigoDe(`${ap.id}|${normal(enunciado)}`)}`;
  if (d.tipo === "objetivas")
    return d.questoes.map((q) => ({
      id: id(q.enunciado),
      q: {
        ...base,
        tipo: "objetiva",
        assunto: q.assunto,
        dificuldade: q.dificuldade,
        enunciado: q.enunciado,
        alternativas: ABCD.map((l) => q.alternativas[l]),
        correta: ABCD.indexOf(q.correta),
        justificativas: ABCD.map((l) => q.justificativas[l] ?? ""),
        perguntas: [],
        respostaModelo: "",
        criterios: [],
        comentario: "",
        fonte: q.fonte,
      },
    }));
  if (d.tipo === "discursivas")
    return d.questoes.map((q) => ({
      id: id(q.enunciado),
      q: {
        ...base,
        tipo: "discursiva",
        assunto: q.assunto,
        dificuldade: "media",
        enunciado: q.enunciado,
        alternativas: [],
        correta: -1,
        justificativas: [],
        perguntas: [],
        respostaModelo: q.respostaModelo,
        criterios: q.criterios,
        comentario: "",
        fonte: q.fonte,
      },
    }));
  if (d.tipo === "casos-avaliativos")
    return d.casos.map((c) => ({
      id: id(`${c.titulo}\n${c.apresentacao}`),
      q: {
        ...base,
        tipo: "caso",
        assunto: "",
        dificuldade: "dificil",
        enunciado: c.titulo ? `**${c.titulo}**\n\n${c.apresentacao}` : c.apresentacao,
        alternativas: [],
        correta: -1,
        justificativas: [],
        perguntas: c.perguntas,
        respostaModelo: c.resolucao,
        criterios: [],
        comentario: "",
        fonte: c.fonte,
      },
    }));
  return [];
}

/** Questões da seção sem repetir o mesmo id (mesmo texto). */
function unicas(ap: Apostila, s: Secao) {
  const vistos = new Set<string>();
  return questoesDaSecao(ap, s).filter(({ id }) => !vistos.has(id) && !!vistos.add(id));
}

/** Quantas questões da seção ainda não estão no banco. */
export function faltamImportar(ap: Apostila, s: Secao): number {
  return unicas(ap, s).filter(({ id }) => !questoes.get(id)).length;
}

export const totalDaSecao = (ap: Apostila, s: Secao) => unicas(ap, s).length;

/** Importa as que faltam; devolve quantas entraram. */
export function importarSecao(ap: Apostila, s: Secao): number {
  let n = 0;
  for (const { id, q } of unicas(ap, s)) {
    if (questoes.get(id)) continue;
    questoes.add(q, id);
    n++;
  }
  return n;
}

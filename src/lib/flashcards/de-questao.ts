/** Rascunho de cartão a partir de uma questão do banco (a estudante revisa antes de salvar). */
import { LETRAS, type Questao } from "@/lib/pratica/types";
import type { DadosCartao } from "./store";
import { LIMITES } from "./types";

const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function rascunhoDeQuestao(q: Questao): Partial<DadosCartao> {
  let frente = q.enunciado.trim();
  let verso = "";
  if (q.tipo === "objetiva") {
    const certa = q.alternativas[q.correta] ?? "";
    const just = q.justificativas[q.correta]?.trim();
    verso = [`**${LETRAS[q.correta]})** ${certa}`, just, q.comentario.trim()].filter(Boolean).join("\n\n");
  } else if (q.tipo === "caso") {
    frente = [frente, q.perguntas.map((p, i) => `${i + 1}. ${p}`).join("\n")].filter(Boolean).join("\n\n");
    verso = q.respostaModelo.trim();
  } else {
    verso = [q.respostaModelo.trim(), q.criterios.length ? q.criterios.map((c) => `- ${c}`).join("\n") : ""].filter(Boolean).join("\n\n");
  }
  return {
    assunto: q.assunto,
    frente: corta(frente, LIMITES.frente),
    verso: corta(verso || q.comentario.trim() || "(escreva a resposta)", LIMITES.verso),
    fonte: q.fonte,
    origem: "questao",
    questaoId: q.id,
  };
}

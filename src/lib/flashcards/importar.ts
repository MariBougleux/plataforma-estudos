/**
 * Leva os flashcards gerados numa apostila para um baralho com repetição espaçada.
 * O id vem do conteúdo (apostila + frente): importar de novo não duplica.
 */
import { codigoDe, nowIso } from "@/lib/data/ids";
import type { Apostila, Secao } from "@/lib/apostila/types";
import { baralhos, cartoes, criarBaralho, criarCartao, type DadosCartao } from "./store";

const normal = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export function cartoesDaSecao(ap: Apostila, s: Secao): { id: string; c: Omit<DadosCartao, "baralhoId"> }[] {
  if (s.dados?.tipo !== "flashcards") return [];
  const vistos = new Set<string>();
  const base = Date.now();
  return s.dados.cartoes
    .map((c, i) => ({
      id: `fc${codigoDe(`${ap.id}|${normal(c.frente)}`)}`,
      c: {
        assunto: c.assunto,
        frente: c.frente,
        verso: c.verso,
        imagemFrente: "",
        imagemVerso: "",
        fonte: c.fonte,
        origem: "apostila" as const,
        apostilaId: ap.id,
        // Mantém a ordem da apostila na hora de apresentar os novos.
        criadoEm: new Date(base + i).toISOString(),
      },
    }))
    .filter(({ id }) => !vistos.has(id) && !!vistos.add(id));
}

export const totalCartoesDaSecao = (ap: Apostila, s: Secao) => cartoesDaSecao(ap, s).length;
export const faltamCartoes = (ap: Apostila, s: Secao) => cartoesDaSecao(ap, s).filter(({ id }) => !cartoes.get(id)).length;

/** Baralho da apostila (criado na primeira importação). */
export function baralhoDaApostila(ap: Apostila): string {
  const b = baralhos.all().find((x) => x.apostilaId === ap.id);
  if (b) return b.id;
  return criarBaralho({ nome: ap.titulo.slice(0, 120), disciplinaId: ap.disciplinaId, descricao: "Cartões trazidos da apostila.", apostilaId: ap.id });
}

/** Importa os que faltam; devolve quantos entraram. */
export function importarCartoes(ap: Apostila, s: Secao): number {
  const faltam = cartoesDaSecao(ap, s).filter(({ id }) => !cartoes.get(id));
  if (!faltam.length) return 0;
  const baralhoId = baralhoDaApostila(ap);
  for (const { id, c } of faltam) criarCartao({ ...c, baralhoId }, id);
  baralhos.update(baralhoId, { atualizadoEm: nowIso() });
  return faltam.length;
}

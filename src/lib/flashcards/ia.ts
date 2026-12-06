/** Gerar flashcards com a IA, a partir dos materiais escolhidos, direto num baralho. */
import { askJson, type ModelTier } from "@/platform/ai";
import { montarPrompt } from "@/lib/ai/montar";
import { tierFor } from "@/lib/preferences/store";
import { disciplinas } from "@/lib/academic/store";
import { carregarFontes, listaMateriais, recortar } from "@/lib/apostila/sources";
import { baralhos, cartoes, criarCartao } from "./store";
import { LIMITES } from "./types";

export const MAX_CARTOES_IA = 30;

export type PedidoCartoes = {
  baralhoId: string;
  assunto: string;
  quantidade: number;
  materialIds: string[];
  orientacao: string;
};

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Gera e grava os cartões; devolve os ids criados. */
export async function gerarCartoes(p: PedidoCartoes, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<string[]> {
  const b = baralhos.get(p.baralhoId);
  if (!b) throw new Error("Escolha um baralho.");
  const quantidade = Math.max(1, Math.min(MAX_CARTOES_IA, p.quantidade));
  const { fontes } = p.materialIds.length ? await carregarFontes(p.materialIds) : { fontes: [] };
  const existentes = cartoes
    .all()
    .filter((c) => c.baralhoId === b.id)
    .slice(-40)
    .map((c) => c.frente.replace(/\s+/g, " ").slice(0, 120))
    .filter(Boolean);
  const disciplina = disciplinas.get(b.disciplinaId)?.nome ?? "";
  const tarefa = `Elabore exatamente ${quantidade} flashcards para o baralho "${b.nome}"${p.assunto ? ` sobre "${p.assunto}"` : ""}, para revisão com repetição espaçada.
Um conceito por cartão. Na frente, uma pergunta objetiva e específica; no verso, a resposta curta e precisa (definições, critérios, valores, diferenças, condutas e procedimentos da área do curso). Evite perguntas de sim ou não e respostas longas.
${fontes.length ? "Baseie-se nos materiais acima e cite a fonte de cada cartão." : 'Não há materiais anexados: use conhecimento geral de nível universitário, deixe "fonte" vazio e termine o verso com "(complementar — sem referência verificada)".'}
${existentes.length ? `Não repita estes cartões que já existem no baralho:\n${existentes.map((e, i) => `${i + 1}. ${e}`).join("\n")}\n` : ""}Formato:
{ "cartoes": [{ "frente": "pergunta", "verso": "resposta", "assunto": "título do assunto", "fonte": "[fonte: NOME, p. N] ou vazio" }] }`;
  const prompt = await montarPrompt({
    json: true,
    fontes: fontes.length ? recortar(fontes).texto : undefined,
    contexto: [
      disciplina ? `- Disciplina: ${disciplina}` : "",
      `- Baralho: ${b.nome}`,
      fontes.length ? `- Materiais:\n${listaMateriais(fontes)}` : "",
      p.orientacao.trim() ? `- Orientação da estudante: ${p.orientacao.trim()}` : "",
    ],
    tarefa,
  });
  const bruto = await askJson<{ cartoes?: unknown[] }>(prompt, { tier: tierFor("extras") as ModelTier, signal: o.signal, onText: o.onText, cache: false });
  const lista = Array.isArray(bruto?.cartoes) ? bruto.cartoes.slice(0, quantidade) : [];
  const ids: string[] = [];
  const base = Date.now();
  for (const [i, item] of lista.entries()) {
    const r = (item ?? {}) as Record<string, unknown>;
    const frente = texto(r.frente, LIMITES.frente);
    const verso = texto(r.verso, LIMITES.verso);
    if (!frente || !verso) continue;
    ids.push(
      criarCartao({
        baralhoId: b.id,
        assunto: texto(r.assunto, LIMITES.assunto) || p.assunto,
        frente,
        verso,
        imagemFrente: "",
        imagemVerso: "",
        fonte: texto(r.fonte, LIMITES.fonte),
        origem: "ia",
        // Na revisão, os novos aparecem na ordem em que a IA os escreveu.
        criadoEm: new Date(base + i).toISOString(),
      }),
    );
  }
  if (!ids.length) throw { code: "invalid_json", message: "sem cartões" };
  return ids;
}

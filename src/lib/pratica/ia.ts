/**
 * IA na prática: gerar questões para o banco, corrigir respostas escritas e
 * explicar erros. Toda chamada leva o prompt de estudo e as regras da plataforma.
 */
import { ask, askJson, type ModelTier } from "@/platform/ai";
import { PLATFORM_RULES, FORMAT_RULES } from "@/lib/ai/platform-rules";
import { whenStudyPromptReady } from "@/lib/ai/study-prompt-store";
import { tierFor } from "@/lib/preferences/store";
import { disciplinas } from "@/lib/academic/store";
import { JSON_RULE, TITULO_MATERIAIS } from "@/lib/apostila/prompts";
import { carregarFontes, listaMateriais, recortar } from "@/lib/apostila/sources";
import { sanitizeQuestao, questoes } from "./store";
import { DIFICULDADE_LABEL, LETRAS, RESULTADOS, TIPO_QUESTAO_LABEL, type Dificuldade, type Questao, type Resultado, type TipoQuestao } from "./types";

type Partes = { json: boolean; fontes?: string; contexto: string[]; tarefa: string };

async function montar(p: Partes): Promise<string> {
  const prompt = await whenStudyPromptReady();
  return [
    "PROMPT DE ESTUDO (definido pela estudante)",
    prompt.content.trim(),
    "",
    PLATFORM_RULES,
    "",
    p.json ? JSON_RULE : FORMAT_RULES,
    "",
    ...(p.fontes !== undefined ? [TITULO_MATERIAIS, p.fontes || "(nenhum texto disponível)", ""] : []),
    "CONTEXTO",
    ...p.contexto.filter(Boolean),
    "",
    "TAREFA",
    p.tarefa.trim(),
  ].join("\n");
}

const nomeDisciplina = (id: string) => disciplinas.get(id)?.nome ?? "";

// ---- Gerar questões para o banco ----

export type PedidoQuestoes = {
  disciplinaId: string;
  assunto: string;
  tipo: TipoQuestao;
  quantidade: number;
  dificuldade: Dificuldade | "variada";
  materialIds: string[];
  orientacao: string;
};

const FORMATO: Record<TipoQuestao, string> = {
  objetiva: `{ "questoes": [{ "enunciado": "…", "alternativas": ["texto da A", "texto da B", "texto da C", "texto da D"], "correta": 1, "justificativas": ["por que A está certa ou errada", "…", "…", "…"], "comentario": "explicação geral, curta", "assunto": "…", "subassunto": "…", "dificuldade": "facil | media | dificil", "fonte": "[fonte: NOME, p. N] ou vazio" }] }
("correta" é o índice da alternativa certa, começando em 0.)`,
  discursiva: `{ "questoes": [{ "enunciado": "…", "respostaModelo": "resposta completa, em Markdown", "criterios": ["o que uma boa resposta precisa conter"], "assunto": "…", "subassunto": "…", "dificuldade": "facil | media | dificil", "fonte": "[fonte: NOME, p. N] ou vazio" }] }`,
  caso: `{ "questoes": [{ "enunciado": "apresentação do caso FICTÍCIO em Markdown: identificação (só idade, sexo, profissão, contexto), queixa, HMA, antecedentes, sinais vitais, exame físico, exames", "perguntas": ["3 a 5 perguntas"], "respostaModelo": "resolução de cada pergunta, em Markdown", "assunto": "…", "subassunto": "…", "dificuldade": "facil | media | dificil", "fonte": "[fonte: NOME, p. N] ou vazio" }] }`,
};

/** Gera questões e grava no banco; devolve os ids criados. */
export async function gerarQuestoes(p: PedidoQuestoes, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<string[]> {
  const { fontes } = p.materialIds.length ? await carregarFontes(p.materialIds) : { fontes: [] };
  const existentes = questoes
    .all()
    .filter((q) => q.tipo === p.tipo && (!p.disciplinaId || q.disciplinaId === p.disciplinaId) && (!p.assunto || q.assunto === p.assunto))
    .slice(0, 25)
    .map((q) => q.enunciado.replace(/\s+/g, " ").slice(0, 140));
  const tarefa = `Elabore exatamente ${p.quantidade} ${p.quantidade === 1 ? "questão inédita" : "questões inéditas"} do tipo ${TIPO_QUESTAO_LABEL[p.tipo].toLowerCase()} para o banco de questões${p.assunto ? ` sobre "${p.assunto}"` : ""}.
${p.dificuldade === "variada" ? "Varie a dificuldade entre fácil, média e difícil." : `Dificuldade: ${DIFICULDADE_LABEL[p.dificuldade].toLowerCase()}.`}
${p.tipo === "objetiva" ? "Quatro alternativas, apenas uma correta, distratores plausíveis; varie a posição da correta. Exija conhecimento teórico, interpretação e raciocínio clínico." : p.tipo === "discursiva" ? "Exija explicações aprofundadas, justificativas, diagnósticos de Enfermagem, intervenções e condutas." : "Casos completos e coerentes, avaliando interpretação, prioridades, diagnósticos de Enfermagem e intervenções."}
${fontes.length ? "Baseie-se nos materiais acima e cite a fonte." : "Não há materiais anexados: use conhecimento geral de nível universitário e deixe \"fonte\" vazio; no comentário, avise que o conteúdo é complementar (sem referência verificada)."}
${existentes.length ? `Não repita estas questões que já existem no banco:\n${existentes.map((e, i) => `${i + 1}. ${e}`).join("\n")}\n` : ""}Formato:
${FORMATO[p.tipo]}`;
  const prompt = await montar({
    json: true,
    fontes: fontes.length ? recortar(fontes).texto : undefined,
    contexto: [
      nomeDisciplina(p.disciplinaId) ? `- Disciplina: ${nomeDisciplina(p.disciplinaId)}` : "",
      fontes.length ? `- Materiais:\n${listaMateriais(fontes)}` : "",
      p.orientacao.trim() ? `- Orientação da estudante: ${p.orientacao.trim()}` : "",
    ],
    tarefa,
  });
  const bruto = await askJson<{ questoes?: unknown[] }>(prompt, { tier: tierFor("questoes") as ModelTier, signal: o.signal, onText: o.onText, cache: false });
  const lista = Array.isArray(bruto?.questoes) ? bruto.questoes.slice(0, p.quantidade) : [];
  const ids: string[] = [];
  // A primeira gerada fica no topo da lista (mais recente).
  const base = Date.now();
  for (const [i, item] of lista.entries()) {
    const r = (item ?? {}) as Record<string, unknown>;
    const em = new Date(base - i).toISOString();
    const q = sanitizeQuestao("tmp", {
      ...r,
      tipo: p.tipo,
      disciplinaId: p.disciplinaId,
      assunto: String(r.assunto ?? "") || p.assunto,
      origem: "ia",
      criadoEm: em,
      atualizadoEm: em,
    });
    if (!q) continue;
    const { id: _tmp, ...dados } = q;
    void _tmp;
    ids.push(questoes.add(dados));
  }
  if (!ids.length) throw { code: "invalid_json", message: "sem questões" };
  return ids;
}

// ---- Correção de resposta escrita ----

export type Correcao = { resultado: Resultado; texto: string };

export async function corrigirResposta(q: Questao, resposta: string, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<Correcao> {
  const prompt = await montar({
    json: true,
    contexto: [nomeDisciplina(q.disciplinaId) ? `- Disciplina: ${nomeDisciplina(q.disciplinaId)}` : "", q.assunto ? `- Assunto: ${q.assunto}` : ""],
    tarefa: `Corrija a resposta da estudante a esta ${q.tipo === "caso" ? "questão de caso clínico" : "questão discursiva"}, como um professor exigente e encorajador.
${q.tipo === "caso" ? "CASO" : "ENUNCIADO"}:
${q.enunciado}
${q.perguntas.length ? `PERGUNTAS:\n${q.perguntas.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n` : ""}${q.respostaModelo ? `RESPOSTA-MODELO (referência):\n${q.respostaModelo}\n` : ""}${q.criterios.length ? `CRITÉRIOS:\n${q.criterios.map((c) => `- ${c}`).join("\n")}\n` : ""}
RESPOSTA DA ESTUDANTE:
${resposta.slice(0, 6000)}

Avalie: o que está certo, o que falta, o que está errado ou impreciso e como melhorar. Seja específica e curta (até 250 palavras).
Formato: { "resultado": "certa | parcial | errada", "correcao": "texto em Markdown" }`,
  });
  const r = await askJson<{ resultado?: string; correcao?: string }>(prompt, { tier: tierFor("correcao") as ModelTier, signal: o.signal, onText: o.onText, cache: false });
  const resultado = (RESULTADOS as readonly string[]).includes(String(r?.resultado)) ? (r.resultado as Resultado) : "parcial";
  return { resultado, texto: String(r?.correcao ?? "").slice(0, 3000) };
}

// ---- Explicação de erro ----

export async function explicarErro(q: Questao, escolhida: number, texto: string, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<string> {
  const objetiva = q.tipo === "objetiva";
  const prompt = await montar({
    json: false,
    contexto: [nomeDisciplina(q.disciplinaId) ? `- Disciplina: ${nomeDisciplina(q.disciplinaId)}` : "", q.assunto ? `- Assunto: ${q.assunto}` : ""],
    tarefa: `Explique o erro da estudante nesta questão, para ela não errar de novo.
ENUNCIADO:
${q.enunciado}
${objetiva ? `ALTERNATIVAS:\n${q.alternativas.map((a, i) => `${LETRAS[i]}) ${a}`).join("\n")}\nCORRETA: ${LETRAS[q.correta]}\nMARCADA PELA ESTUDANTE: ${escolhida >= 0 ? LETRAS[escolhida] : "em branco"}` : `${q.respostaModelo ? `RESPOSTA-MODELO:\n${q.respostaModelo}\n` : ""}RESPOSTA DA ESTUDANTE:\n${texto.slice(0, 4000)}`}
${q.comentario ? `COMENTÁRIO DO GABARITO:\n${q.comentario}\n` : ""}
Em até 250 palavras: ${objetiva ? "por que a alternativa marcada parece certa e por que está errada; por que a correta está certa;" : "o que faltou ou está errado na resposta;"} o conceito que precisa ser revisto; e uma dica para lembrar (quadro > [!DICA]). Sem introdução.`,
  });
  const r = await ask(prompt, { tier: tierFor("correcao") as ModelTier, signal: o.signal, onText: o.onText, cache: false });
  return r.text.trim().slice(0, 8000);
}

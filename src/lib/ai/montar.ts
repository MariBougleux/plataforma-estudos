/**
 * Monta o texto de uma chamada avulsa à IA (prática, flashcards, tutor), na
 * mesma ordem das apostilas: prompt de estudo, regras da plataforma, perfil, formato,
 * materiais, contexto e, por último, a tarefa.
 */
import { FORMAT_RULES, PLATFORM_RULES } from "./platform-rules";
import { whenStudyPromptReady } from "./study-prompt-store";
import { perfilDaEstudante } from "./perfil";
import { JSON_RULE, TITULO_MATERIAIS } from "@/lib/apostila/prompts";

export type PartesPrompt = {
  json: boolean;
  /** Texto dos materiais; undefined = a chamada não usa materiais. */
  fontes?: string;
  contexto: string[];
  tarefa: string;
};

export async function montarPrompt(p: PartesPrompt): Promise<string> {
  const prompt = await whenStudyPromptReady();
  return [
    "PROMPT DE ESTUDO (definido pela estudante)",
    prompt.content.trim(),
    "",
    PLATFORM_RULES,
    "",
    ...(perfilDaEstudante() ? [perfilDaEstudante(), ""] : []),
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

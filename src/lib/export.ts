/**
 * Exportação de todos os dados cadastrados, num arquivo JSON.
 * Os arquivos enviados (PDF, imagens, vídeos) não entram: cada um é baixado pela Biblioteca.
 */
import { aulas, avaliacoes, disciplinas, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import type { Preferences } from "@/lib/preferences/types";
import type { StudyPromptVersion } from "@/lib/ai/study-prompt-store";
import { apostilas, carregarSub } from "@/lib/apostila/store";
import type { Anotacao, Secao, VersaoSecao } from "@/lib/apostila/types";

const COLLECTIONS = { programas, periodos, disciplinas, professores, unidades, aulas, avaliacoes, materiais, apostilas };

export async function buildExport(prefs: Preferences, prompt: { active: number; versions: StudyPromptVersion[] }) {
  const cols = Object.values(COLLECTIONS);
  await Promise.all(cols.map((c) => c.whenLoaded()));
  await Promise.all(cols.map((c) => c.flush()));
  const notLoaded = Object.entries(COLLECTIONS)
    .filter(([, c]) => !c.loaded())
    .map(([n]) => n);
  if (notLoaded.length) throw new Error("Seus dados ainda não terminaram de carregar. Tente de novo em alguns segundos.");
  // Conteúdo de cada apostila (uma de cada vez).
  const conteudoApostilas = [];
  for (const a of apostilas.all()) {
    const [secoes, anotacoes, versoes] = await Promise.all([
      carregarSub<Secao>(a.id, "secoes"),
      carregarSub<Anotacao>(a.id, "anotacoes"),
      carregarSub<VersaoSecao>(a.id, "versoes"),
    ]);
    conteudoApostilas.push({ ...a, secoes, anotacoes, versoesAnteriores: versoes });
  }
  return {
    formato: "plataforma-estudos/v3",
    exportadoEm: new Date().toISOString(),
    observacao:
      "Os arquivos enviados (PDF, imagens, vídeos) não estão neste arquivo; baixe cada um pela Biblioteca. Anotações, links, todos os cadastros e as apostilas (com seções, grifos e versões anteriores) estão incluídos.",
    preferencias: prefs,
    promptDeEstudo: { versaoAtiva: prompt.active, versoes: prompt.versions },
    academico: {
      cursos: programas.all(),
      periodos: periodos.all(),
      disciplinas: disciplinas.all(),
      professores: professores.all(),
      unidades: unidades.all(),
      aulas: aulas.all(),
      avaliacoes: avaliacoes.all(),
    },
    biblioteca: { materiais: materiais.all() },
    estudosComIa: { apostilas: conteudoApostilas },
  };
}

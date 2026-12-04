/**
 * Exportação de todos os dados cadastrados, num arquivo JSON.
 * Os arquivos enviados (PDF, imagens, vídeos) não entram: cada um é baixado pela Biblioteca.
 */
import { aulas, avaliacoes, disciplinas, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import type { Preferences } from "@/lib/preferences/types";
import type { StudyPromptVersion } from "@/lib/ai/study-prompt-store";

const COLLECTIONS = { programas, periodos, disciplinas, professores, unidades, aulas, avaliacoes, materiais };

export async function buildExport(prefs: Preferences, prompt: { active: number; versions: StudyPromptVersion[] }) {
  const cols = Object.values(COLLECTIONS);
  await Promise.all(cols.map((c) => c.whenLoaded()));
  await Promise.all(cols.map((c) => c.flush()));
  const notLoaded = Object.entries(COLLECTIONS)
    .filter(([, c]) => !c.loaded())
    .map(([n]) => n);
  if (notLoaded.length) throw new Error("Seus dados ainda não terminaram de carregar. Tente de novo em alguns segundos.");
  return {
    formato: "plataforma-estudos/v2",
    exportadoEm: new Date().toISOString(),
    observacao:
      "Os arquivos enviados (PDF, imagens, vídeos) não estão neste arquivo; baixe cada um pela Biblioteca. Anotações, links e todos os cadastros estão incluídos.",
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
  };
}

/**
 * Importação de um backup exportado pela plataforma (formatos v1 a v7).
 *
 * - Cada item passa pela mesma validação de quando é criado na plataforma
 *   (o `sanitize` de cada coleção); o que não passa é contado e ignorado.
 * - Nada é apagado. Itens com o mesmo id de um que já existe: "manter" deixa o
 *   atual; "substituir" troca pelo do backup.
 * - Os arquivos enviados (PDF, imagens) não estão no backup: o material importado
 *   só abre o arquivo se ele ainda estiver guardado nesta plataforma.
 */
import type { Collection, Entity } from "@/lib/data/collection";
import type { Raw } from "@/lib/data/sanitize";
import { aulas, avaliacoes, disciplinas, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { acquire, apostilas, release } from "@/lib/apostila/store";
import { erros, historicos, questoes, simulados } from "@/lib/pratica/store";
import { baralhos, cartoes, dias } from "@/lib/flashcards/store";
import { eventos, sessoes } from "@/lib/agenda/store";
import { conversas } from "@/lib/tutor/store";
import { atividades, ligas, projetos } from "@/lib/extra/store";
import { sanitizePreferences, updatePreferences } from "@/lib/preferences/store";
import { activateStudyPromptVersion, getStudyPromptVersions, saveStudyPrompt, whenStudyPromptReady, BUILT_IN_PROMPT_VERSIONS, MAX_PROMPT_CHARS } from "@/lib/ai/study-prompt-store";
import { getAssets } from "@/platform/assets";

export const FORMATO_ATUAL = 7;
export const MAX_BACKUP_BYTES = 60 * 1024 * 1024;
const ID_OK = /^[A-Za-z0-9_-]{1,64}$/;

type Col = Collection<Entity>;
type Parte = { chave: string; rotulo: string; col: Col; itens: Raw[] };

export type PlanoImportacao = {
  versao: number;
  exportadoEm: string;
  partes: Parte[];
  apostilas: Raw[];
  preferencias: Raw | null;
  /** Versões do prompt criadas pela pessoa (as da plataforma já existem). */
  prompts: { content: string; note: string; ativa: boolean }[];
  total: number;
};

const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === "object" && !Array.isArray(x)) : []);
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});

/** Lê e confere o arquivo. Lança um erro com explicação em português. */
export function lerBackup(texto: string): PlanoImportacao {
  let j: Raw;
  try {
    j = obj(JSON.parse(texto));
  } catch {
    throw new Error("Este arquivo não é um JSON válido. Escolha o arquivo baixado em “Exportar (JSON)”.");
  }
  const m = /^plataforma-estudos\/v(\d+)$/.exec(String(j.formato ?? ""));
  if (!m) throw new Error("Este arquivo não é um backup desta plataforma (falta a identificação do formato).");
  const versao = Number(m[1]);
  if (versao > FORMATO_ATUAL) throw new Error(`Este backup é de uma versão mais nova da plataforma (formato v${versao}). Atualize a página e tente de novo.`);

  const acad = obj(j.academico);
  const prat = obj(j.pratica);
  const flash = obj(j.flashcards);
  const crono = obj(j.cronograma);
  const ext = obj(j.extensaoEPesquisa);
  const partes: Parte[] = [
    { chave: "cursos", rotulo: "Cursos", col: programas as unknown as Col, itens: arr(acad.cursos) },
    { chave: "periodos", rotulo: "Semestres", col: periodos as unknown as Col, itens: arr(acad.periodos) },
    { chave: "disciplinas", rotulo: "Disciplinas", col: disciplinas as unknown as Col, itens: arr(acad.disciplinas) },
    { chave: "professores", rotulo: "Professores", col: professores as unknown as Col, itens: arr(acad.professores) },
    { chave: "unidades", rotulo: "Unidades", col: unidades as unknown as Col, itens: arr(acad.unidades) },
    { chave: "aulas", rotulo: "Aulas", col: aulas as unknown as Col, itens: arr(acad.aulas) },
    { chave: "avaliacoes", rotulo: "Avaliações", col: avaliacoes as unknown as Col, itens: arr(acad.avaliacoes) },
    { chave: "materiais", rotulo: "Materiais da biblioteca", col: materiais as unknown as Col, itens: arr(obj(j.biblioteca).materiais) },
    { chave: "questoes", rotulo: "Questões", col: questoes as unknown as Col, itens: arr(prat.questoes) },
    { chave: "historicos", rotulo: "Históricos de respostas", col: historicos as unknown as Col, itens: arr(prat.historicoDeRespostas) },
    { chave: "simulados", rotulo: "Simulados", col: simulados as unknown as Col, itens: arr(prat.simulados) },
    { chave: "erros", rotulo: "Caderno de erros", col: erros as unknown as Col, itens: arr(prat.cadernoDeErros) },
    { chave: "baralhos", rotulo: "Baralhos", col: baralhos as unknown as Col, itens: arr(flash.baralhos) },
    { chave: "cartoes", rotulo: "Flashcards", col: cartoes as unknown as Col, itens: arr(flash.cartoes) },
    { chave: "dias", rotulo: "Dias de revisão", col: dias as unknown as Col, itens: arr(flash.diasDeRevisao) },
    { chave: "eventos", rotulo: "Compromissos do cronograma", col: eventos as unknown as Col, itens: arr(crono.eventos) },
    { chave: "sessoes", rotulo: "Registros de tempo de estudo", col: sessoes as unknown as Col, itens: arr(crono.sessoesDeEstudo) },
    { chave: "conversas", rotulo: "Conversas com o tutor", col: conversas as unknown as Col, itens: arr(obj(j.tutor).conversas) },
    { chave: "ligas", rotulo: "Ligas acadêmicas", col: ligas as unknown as Col, itens: arr(ext.ligas) },
    { chave: "projetos", rotulo: "Projetos de iniciação científica", col: projetos as unknown as Col, itens: arr(ext.projetos) },
    { chave: "atividades", rotulo: "Atividades de ligas e pesquisa", col: atividades as unknown as Col, itens: arr(ext.atividades) },
  ];
  const listaApostilas = arr(obj(j.estudosComIa).apostilas);

  const pd = obj(j.promptDeEstudo);
  const ativa = Number(pd.versaoAtiva);
  const prompts = arr(pd.versoes)
    .filter((v) => Number(v.version) > BUILT_IN_PROMPT_VERSIONS && typeof v.content === "string" && v.content.trim() && v.content.length <= MAX_PROMPT_CHARS)
    .map((v) => ({ content: String(v.content), note: typeof v.note === "string" ? v.note.slice(0, 200) : "", ativa: Number(v.version) === ativa }));

  const preferencias = j.preferencias && typeof j.preferencias === "object" ? obj(j.preferencias) : null;
  const total = partes.reduce((n, p) => n + p.itens.length, 0) + listaApostilas.length;
  return { versao, exportadoEm: typeof j.exportadoEm === "string" ? j.exportadoEm : "", partes, apostilas: listaApostilas, preferencias, prompts, total };
}

export type OpcoesImportacao = { iguais: "manter" | "substituir"; preferencias: boolean; prompt: boolean };
export type LinhaResultado = { rotulo: string; novos: number; substituidos: number; mantidos: number; invalidos: number };
export type ResultadoImportacao = { linhas: LinhaResultado[]; arquivosAusentes: number; imagensAusentes: number; promptsNovos: number; preferencias: boolean };

function semId(r: Raw): Raw {
  const { id: _id, ...resto } = r;
  void _id;
  return resto;
}

/** Grava um item; devolve o que aconteceu com ele. */
function gravar(col: Col, r: Raw, iguais: OpcoesImportacao["iguais"]): keyof Omit<LinhaResultado, "rotulo"> {
  const id = typeof r.id === "string" ? r.id : "";
  if (!ID_OK.test(id)) return "invalidos";
  const existe = !!col.get(id);
  if (existe && iguais === "manter") return "mantidos";
  try {
    col.add(semId(r) as Omit<Entity, "id">, id);
    return existe ? "substituidos" : "novos";
  } catch {
    return "invalidos";
  }
}

const linhaVazia = (rotulo: string): LinhaResultado => ({ rotulo, novos: 0, substituidos: 0, mantidos: 0, invalidos: 0 });

export async function importarBackup(plano: PlanoImportacao, op: OpcoesImportacao, progresso?: (texto: string) => void): Promise<ResultadoImportacao> {
  const cols = [...plano.partes.map((p) => p.col), apostilas as unknown as Col];
  progresso?.("Carregando os dados atuais…");
  await Promise.all(cols.map((c) => c.whenLoaded()));
  const naoCarregou = cols.some((c) => !c.loaded());
  if (naoCarregou) throw new Error("Seus dados ainda não terminaram de carregar. Tente de novo em alguns segundos.");

  const linhas: LinhaResultado[] = [];
  for (const p of plano.partes) {
    if (!p.itens.length) continue;
    progresso?.(`Importando: ${p.rotulo.toLowerCase()}…`);
    const l = linhaVazia(p.rotulo);
    for (const r of p.itens) l[gravar(p.col, r, op.iguais)]++;
    linhas.push(l);
  }

  // Apostilas: o documento e, depois, seções, grifos/notas e versões anteriores.
  if (plano.apostilas.length) {
    const l = linhaVazia("Apostilas");
    const subs = linhaVazia("Seções, notas e versões das apostilas");
    for (const [i, a] of plano.apostilas.entries()) {
      progresso?.(`Importando apostilas (${i + 1} de ${plano.apostilas.length})…`);
      const { secoes, anotacoes, versoesAnteriores, ...doc } = a;
      const r = gravar(apostilas as unknown as Col, doc, op.iguais);
      l[r]++;
      if (r !== "novos" && r !== "substituidos") continue;
      const id = String(a.id);
      for (const [sub, itens] of [
        ["secoes", arr(secoes)],
        ["anotacoes", arr(anotacoes)],
        ["versoes", arr(versoesAnteriores)],
      ] as const) {
        if (!itens.length) continue;
        const col = acquire<Entity>(id, sub);
        try {
          await col.whenLoaded();
          for (const it of itens) subs[gravar(col, it, op.iguais)]++;
          await col.flush();
        } finally {
          release(id, sub);
        }
      }
    }
    linhas.push(l);
    if (subs.novos + subs.substituidos + subs.mantidos + subs.invalidos) linhas.push(subs);
  }

  let promptsNovos = 0;
  if (op.prompt && plano.prompts.length) {
    progresso?.("Importando o prompt de estudo…");
    const atual = await whenStudyPromptReady();
    const existentes = new Set<string>(getStudyPromptVersions().map((v) => v.content));
    let ativarDepois = 0;
    for (const v of plano.prompts) {
      if (existentes.has(v.content)) continue;
      const n = await saveStudyPrompt(v.content, v.note || "Importada de um backup");
      existentes.add(v.content);
      promptsNovos++;
      if (v.ativa) ativarDepois = n;
    }
    // Salvar ativa a versão salva: volta para a que estava ativa, a não ser que a do backup fosse a ativa lá.
    if (promptsNovos) await activateStudyPromptVersion(ativarDepois || atual.version);
  }

  if (op.preferencias && plano.preferencias) {
    updatePreferences(sanitizePreferences(plano.preferencias));
  }

  progresso?.("Salvando…");
  await Promise.all(cols.map((c) => c.flush()));

  // Arquivos que não estão mais guardados (o backup não leva os arquivos).
  let arquivosAusentes = 0;
  let imagensAusentes = 0;
  const assets = await getAssets();
  if (assets) {
    try {
      const ids = new Set((await assets.list()).assets.map((x) => x.id));
      const matIds = new Set(plano.partes.find((p) => p.chave === "materiais")?.itens.map((r) => String(r.id)) ?? []);
      for (const m of materiais.all()) if (matIds.has(m.id) && m.assetId && !ids.has(m.assetId)) arquivosAusentes++;
      const cartIds = new Set(plano.partes.find((p) => p.chave === "cartoes")?.itens.map((r) => String(r.id)) ?? []);
      for (const c of cartoes.all())
        if (cartIds.has(c.id)) for (const img of [c.imagemFrente, c.imagemVerso]) if (img && !ids.has(img)) imagensAusentes++;
    } catch {
      // Sem a lista de arquivos não dá para conferir; segue sem o aviso.
    }
  }
  return { linhas, arquivosAusentes, imagensAusentes, promptsNovos, preferencias: op.preferencias && !!plano.preferencias };
}

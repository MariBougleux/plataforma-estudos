/** Coleções da prática (data/users/<id>/pratica/…), com leitura defensiva de cada documento. */
import { createCollection } from "@/lib/data/collection";
import { bool, idStr, num, oneOf, str, strList, type Raw } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import {
  DIFICULDADES,
  FILTROS_SELECAO,
  MAX_ALTERNATIVAS,
  MAX_QUESTOES_SIMULADO,
  MAX_TENTATIVAS,
  MODOS_RESPOSTA,
  MODOS_SIMULADO,
  MOTIVOS_ERRO,
  ORIGENS_QUESTAO,
  RESULTADOS,
  TIPOS_QUESTAO,
  type ConfigSimulado,
  type ErroCaderno,
  type Historico,
  type Questao,
  type RespostaSimulado,
  type Simulado,
  type Tentativa,
} from "./types";

const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const texts = (v: unknown, maxItems: number, maxLen: number) => arr(v, maxItems).map((x) => str(x, maxLen));
const idOrEmpty = (v: unknown) => (v === "" ? "" : idStr(v));
/** Ids de questão: os da plataforma ou os importados das apostilas ("ap" + código). */
export const questaoIdValido = (v: unknown): string => (typeof v === "string" && /^[a-z0-9]{6,40}$/.test(v) ? v : "");

export function sanitizeQuestao(id: string, r: Raw): Questao | null {
  const tipo = oneOf(r.tipo, TIPOS_QUESTAO, "objetiva");
  const enunciado = str(r.enunciado, 12000);
  if (!enunciado.trim()) return null;
  const alternativas = tipo === "objetiva" ? texts(r.alternativas, MAX_ALTERNATIVAS, 2000) : [];
  if (tipo === "objetiva" && alternativas.filter(Boolean).length < 2) return null;
  const correta = tipo === "objetiva" ? Math.min(Math.max(0, Math.trunc(num(r.correta))), alternativas.length - 1) : -1;
  return {
    id,
    tipo,
    disciplinaId: idOrEmpty(r.disciplinaId),
    assunto: str(r.assunto, 200),
    subassunto: str(r.subassunto, 200),
    dificuldade: oneOf(r.dificuldade, DIFICULDADES, "media"),
    enunciado,
    alternativas,
    correta,
    justificativas: tipo === "objetiva" ? texts(r.justificativas, MAX_ALTERNATIVAS, 3000) : [],
    perguntas: tipo === "caso" ? strList(r.perguntas, 12, 1500) : [],
    respostaModelo: tipo === "objetiva" ? "" : str(r.respostaModelo, 20000),
    criterios: tipo === "discursiva" ? strList(r.criterios, 15, 600) : [],
    comentario: str(r.comentario, 12000),
    fonte: str(r.fonte, 300),
    origem: oneOf(r.origem, ORIGENS_QUESTAO, "manual"),
    apostilaId: idOrEmpty(r.apostilaId),
    favorita: bool(r.favorita),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
    atualizadoEm: str(r.atualizadoEm, 40) || nowIso(),
  };
}

function sanitizeTentativa(v: unknown, completa: boolean): Tentativa | null {
  const t = obj(v);
  const em = str(t.em, 40);
  if (!em) return null;
  return {
    em,
    escolhida: Math.trunc(num(t.escolhida, -1)),
    resultado: oneOf(t.resultado, RESULTADOS, "errada"),
    modo: oneOf(t.modo, MODOS_RESPOSTA, "avulsa"),
    simuladoId: idOrEmpty(t.simuladoId),
    segundos: Math.max(0, Math.round(num(t.segundos))),
    // Texto e correção só nas tentativas mais recentes, para o documento não passar do limite do banco.
    texto: completa ? str(t.texto, 3000) : "",
    correcaoIa: completa ? str(t.correcaoIa, 3000) : "",
  };
}

/** Mantém as últimas tentativas; só as 10 mais recentes guardam o texto escrito. */
export function limitarTentativas(lista: unknown[]): Tentativa[] {
  const ultimas = lista.slice(-MAX_TENTATIVAS);
  return ultimas.map((t, i) => sanitizeTentativa(t, i >= ultimas.length - 10)).filter((t): t is Tentativa => !!t);
}

export function sanitizeHistorico(id: string, r: Raw): Historico | null {
  const tentativas = limitarTentativas(arr(r.tentativas, MAX_TENTATIVAS * 2));
  return {
    id,
    disciplinaId: idOrEmpty(r.disciplinaId),
    assunto: str(r.assunto, 200),
    tipo: oneOf(r.tipo, TIPOS_QUESTAO, "objetiva"),
    tentativas,
    ultimaEm: str(r.ultimaEm, 40) || tentativas[tentativas.length - 1]?.em || "",
  };
}

export function sanitizeErro(id: string, r: Raw): ErroCaderno | null {
  return {
    id,
    disciplinaId: idOrEmpty(r.disciplinaId),
    assunto: str(r.assunto, 200),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
    ultimaEm: str(r.ultimaEm, 40) || nowIso(),
    vezesErrada: Math.max(1, Math.round(num(r.vezesErrada, 1))),
    ultimaEscolhida: Math.trunc(num(r.ultimaEscolhida, -1)),
    ultimoTexto: str(r.ultimoTexto, 3000),
    motivo: r.motivo === "" ? "" : oneOf(r.motivo, MOTIVOS_ERRO, "outro"),
    anotacao: str(r.anotacao, 4000),
    explicacaoIa: str(r.explicacaoIa, 8000),
    status: oneOf(r.status, ["pendente", "dominada"] as const, "pendente"),
    acertosSeguidos: Math.max(0, Math.round(num(r.acertosSeguidos))),
  };
}

export function sanitizeConfig(v: unknown): ConfigSimulado {
  const c = obj(v);
  return {
    disciplinaIds: strList(c.disciplinaIds, 100, 40).filter((x) => idStr(x)),
    assuntos: strList(c.assuntos, 100, 200),
    tipos: strList(c.tipos, 3, 20).filter((t): t is ConfigSimulado["tipos"][number] => (TIPOS_QUESTAO as readonly string[]).includes(t)),
    dificuldades: strList(c.dificuldades, 3, 20).filter((t): t is ConfigSimulado["dificuldades"][number] => (DIFICULDADES as readonly string[]).includes(t)),
    filtro: oneOf(c.filtro, FILTROS_SELECAO, "todas"),
    quantidade: Math.min(MAX_QUESTOES_SIMULADO, Math.max(1, Math.round(num(c.quantidade, 10)))),
    minutos: Math.min(600, Math.max(0, Math.round(num(c.minutos)))),
    embaralharQuestoes: bool(c.embaralharQuestoes),
    embaralharAlternativas: bool(c.embaralharAlternativas),
    modo: oneOf(c.modo, MODOS_SIMULADO, "estudo"),
  };
}

/** Tamanho máximo de cada resposta escrita, para o simulado caber num documento do banco. */
export const limiteTextoResposta = (nQuestoes: number) => Math.min(4000, Math.floor(150_000 / Math.max(1, nQuestoes)));

function sanitizeResposta(v: unknown, maxTexto: number): RespostaSimulado {
  const r = obj(v);
  return {
    escolhida: Math.trunc(num(r.escolhida, -1)),
    texto: str(r.texto, maxTexto),
    resultado: r.resultado === "" ? "" : oneOf(r.resultado, RESULTADOS, "errada"),
    conferida: bool(r.conferida),
    segundos: Math.max(0, Math.round(num(r.segundos))),
    em: str(r.em, 40),
  };
}

export function sanitizeSimulado(id: string, r: Raw): Simulado | null {
  const questaoIds = strList(r.questaoIds, MAX_QUESTOES_SIMULADO, 40).filter((x) => questaoIdValido(x));
  if (!questaoIds.length) return null;
  const ids = new Set(questaoIds);
  const ordemAlternativas: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(obj(r.ordemAlternativas))) {
    if (ids.has(k)) ordemAlternativas[k] = arr(v, MAX_ALTERNATIVAS).map((n) => Math.trunc(num(n)));
  }
  const respostas: Record<string, RespostaSimulado> = {};
  const maxTexto = limiteTextoResposta(questaoIds.length);
  for (const [k, v] of Object.entries(obj(r.respostas))) if (ids.has(k)) respostas[k] = sanitizeResposta(v, maxTexto);
  const res = obj(r.resultado);
  return {
    id,
    titulo: str(r.titulo, 160) || "Simulado",
    config: sanitizeConfig(r.config),
    questaoIds,
    ordemAlternativas,
    respostas,
    atual: Math.min(questaoIds.length - 1, Math.max(0, Math.trunc(num(r.atual)))),
    status: oneOf(r.status, ["andamento", "finalizado"] as const, "andamento"),
    segundos: Math.max(0, Math.round(num(r.segundos))),
    tempoEsgotado: bool(r.tempoEsgotado),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
    finalizadoEm: str(r.finalizadoEm, 40),
    resultado:
      r.resultado && typeof r.resultado === "object"
        ? { certas: num(res.certas), parciais: num(res.parciais), erradas: num(res.erradas), emBranco: num(res.emBranco), nota: num(res.nota) }
        : null,
    origemId: idOrEmpty(r.origemId),
  };
}

const maisRecente = <T extends { atualizadoEm?: string; criadoEm: string }>(a: T, b: T) => (b.atualizadoEm ?? b.criadoEm).localeCompare(a.atualizadoEm ?? a.criadoEm);

export const questoes = createCollection<Questao>({ group: "pratica", name: "questoes", sanitize: sanitizeQuestao, compare: (a, b) => b.criadoEm.localeCompare(a.criadoEm) });
export const historicos = createCollection<Historico>({ group: "pratica", name: "historico", sanitize: sanitizeHistorico });
export const erros = createCollection<ErroCaderno>({ group: "pratica", name: "erros", sanitize: sanitizeErro, compare: (a, b) => b.ultimaEm.localeCompare(a.ultimaEm) });
export const simulados = createCollection<Simulado>({ group: "pratica", name: "simulados", sanitize: sanitizeSimulado, compare: maisRecente });

/** Apaga a questão e a entrada do caderno; o histórico fica para as estatísticas. */
export function excluirQuestao(id: string) {
  if (erros.get(id)) erros.remove(id);
  questoes.remove(id);
}

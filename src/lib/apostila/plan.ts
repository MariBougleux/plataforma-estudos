/**
 * Plano da apostila: quais etapas existem e em que ordem.
 * A ordem das etapas é a ordem de leitura das seções.
 */
import type { AiTask } from "@/lib/preferences/types";
import type { Material } from "@/lib/library/types";
import { CONTEUDOS, type Assunto, type Conteudo, type Etapa, type TipoEtapa } from "./types";

const TITULOS: Partial<Record<TipoEtapa, string>> = {
  analise: "Análise dos materiais",
  teoria: "Desenvolvimento teórico",
  tabelas: "Tabelas comparativas",
  casos: "Casos clínicos comentados",
  estrategia: "Estratégia para provas",
  atualizacao: "Atualização científica",
  revisao: "Revisão final",
  discursivas: "Questões discursivas",
  "casos-avaliativos": "Casos clínicos avaliativos",
  resumo: "Resumo rápido",
  mapa: "Mapa mental",
  fluxogramas: "Fluxogramas",
  flashcards: "Flashcards",
  vespera: "Revisão de véspera",
  checklist: "Checklist de estudo",
};

const etapa = (id: string, tipo: TipoEtapa, titulo = TITULOS[tipo] ?? tipo): Etapa => ({ id, tipo, titulo, status: "pendente", erro: "" });

/** Material que precisa ser lido pela IA (escaneado ou imagem) antes da análise. */
export function precisaLeitura(m: Material): boolean {
  if (m.tipo === "pdf") return !!m.assetId && m.textoStatus === "sem-texto";
  if (m.tipo === "imagem") return !!m.assetId && !m.textoAssetId && m.contentType !== "image/svg+xml";
  return false;
}

/** Material que a IA consegue usar (com texto, ou que pode ser lido por ela). */
export function utilizavel(m: Material): boolean {
  if (m.tipo === "nota") return !!m.conteudo.trim();
  if (m.textoAssetId && m.textoStatus === "ok") return true;
  return precisaLeitura(m);
}

export function etapasIniciais(conteudos: Conteudo[], materiais: Material[]): Etapa[] {
  const quer = new Set(conteudos);
  const out: Etapa[] = [];
  for (const m of materiais) if (precisaLeitura(m)) out.push({ ...etapa(`leitura-${m.id}`, "leitura", `Leitura pela IA: ${m.titulo}`), materialIds: [m.id] });
  out.push(etapa("analise", "analise"));
  // A teoria vira uma etapa por assunto depois da análise.
  if (quer.has("teoria")) out.push(etapa("teoria", "teoria"));
  for (const t of ["tabelas", "casos", "estrategia", "atualizacao", "revisao"] as const) if (quer.has(t)) out.push(etapa(t, t));
  if (quer.has("objetivas")) {
    out.push({ ...etapa("objetivas-1", "objetivas", "Questões de múltipla escolha (1 a 10)"), parte: 1 });
    out.push({ ...etapa("objetivas-2", "objetivas", "Questões de múltipla escolha (11 a 20)"), parte: 2 });
  }
  for (const t of ["discursivas", "casos-avaliativos"] as const) if (quer.has(t)) out.push(etapa(t, t));
  for (const t of ["resumo", "mapa", "fluxogramas", "flashcards", "vespera", "checklist"] as const) if (quer.has(t)) out.push(etapa(t, t));
  return out;
}

/** Troca a etapa "teoria" por uma etapa por assunto. */
export function expandirTeoria(etapas: Etapa[], assuntos: Assunto[]): Etapa[] {
  const i = etapas.findIndex((e) => e.id === "teoria");
  if (i < 0) return etapas;
  const novas = assuntos.map((a, k) => ({ ...etapa(`teoria-${k + 1}`, "teoria", a.titulo), assunto: a }));
  return [...etapas.slice(0, i), ...novas, ...etapas.slice(i + 1)];
}

/** Acrescenta etapas de teoria (assuntos novos) depois da última existente. */
export function inserirTeoria(etapas: Etapa[], assuntos: Assunto[]): Etapa[] {
  const usados = etapas.filter((e) => e.id.startsWith("teoria-")).map((e) => Number(e.id.slice(7)) || 0);
  let n = Math.max(0, ...usados);
  const novas = assuntos.map((a) => ({ ...etapa(`teoria-${++n}`, "teoria", a.titulo), assunto: a }));
  let fim = -1;
  etapas.forEach((e, i) => (e.tipo === "teoria" || e.tipo === "analise" ? (fim = i) : null));
  return [...etapas.slice(0, fim + 1), ...novas, ...etapas.slice(fim + 1)];
}

/** Etapas que viram seção da apostila (leitura, incorporação e complemento não). */
export const geraSecao = (e: Etapa) => !["leitura", "incorporacao", "complemento"].includes(e.tipo) && e.id !== "teoria";

/** Nível do modelo usado em cada tipo de etapa (configurável em Configurações). */
export function tarefaDe(tipo: TipoEtapa): AiTask {
  switch (tipo) {
    case "leitura":
      return "leitura";
    case "analise":
    case "incorporacao":
      return "analise";
    case "objetivas":
    case "discursivas":
    case "casos-avaliativos":
      return "questoes";
    case "resumo":
    case "mapa":
    case "fluxogramas":
    case "flashcards":
    case "vespera":
    case "checklist":
      return "extras";
    default:
      return "teoria";
  }
}

export const tituloConteudo = (c: Conteudo) => CONTEUDOS.find((x) => x.id === c)?.rotulo ?? c;

export function progresso(etapas: Etapa[]) {
  const total = etapas.length;
  const feitas = etapas.filter((e) => e.status === "feita").length;
  const erros = etapas.filter((e) => e.status === "erro").length;
  return { total, feitas, erros, fracao: total ? feitas / total : 0 };
}

export type ItemLeitura = { id: string; titulo: string; etapa?: Etapa };
const QUESTOES: TipoEtapa[] = ["objetivas", "discursivas", "casos-avaliativos"];
export const GABARITO_ID = "gabarito";

/** Seções na ordem de leitura, com o gabarito comentado logo depois da última seção de questões. */
export function ordemLeitura(etapas: Etapa[]): ItemLeitura[] {
  let ultimaQuestao = -1;
  etapas.forEach((e, i) => (QUESTOES.includes(e.tipo) ? (ultimaQuestao = i) : null));
  const out: ItemLeitura[] = [];
  etapas.forEach((e, i) => {
    if (geraSecao(e) || e.id === "teoria") out.push({ id: e.id, titulo: e.id === "teoria" ? "Desenvolvimento teórico (depois da análise)" : e.titulo, etapa: e });
    if (i === ultimaQuestao) out.push({ id: GABARITO_ID, titulo: "Gabarito comentado" });
  });
  return out;
}

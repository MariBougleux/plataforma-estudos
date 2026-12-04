/** Coleções dos flashcards (data/users/<id>/flash/…), com leitura defensiva de cada documento. */
import { createCollection } from "@/lib/data/collection";
import { bool, idStr, num, oneOf, str, type Raw } from "@/lib/data/sanitize";
import { localDateOf } from "@/lib/dates";
import { nowIso, todayLocal } from "@/lib/data/ids";
import { sortPt } from "@/lib/text";
import { deleteAsset } from "@/platform/assets";
import { agendaNova } from "./fsrs";
import { ESTADOS, LIMITES, MAX_REGISTROS, NOTAS, ORIGENS_CARTAO, type Agenda, type Baralho, type Cartao, type DiaRevisao, type Nota, type RegistroRevisao } from "./types";

const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const idOrEmpty = (v: unknown) => (v === "" ? "" : idStr(v));
const umDe = <T extends number>(v: unknown, opcoes: readonly T[], padrao: T): T => (opcoes.includes(v as T) ? (v as T) : padrao);
const iso = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(new Date(s).getTime()) ? s : "";
};
/** Ids de arquivo (assets) são códigos longos; só letras, números, - e _. */
const assetId = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(v) ? v : "");

export function sanitizeAgenda(v: unknown): Agenda {
  const a = obj(v);
  const due = iso(a.due);
  if (!due) return agendaNova();
  return {
    due,
    stability: Math.max(0, num(a.stability)),
    difficulty: Math.min(10, Math.max(0, num(a.difficulty))),
    scheduledDays: Math.max(0, Math.round(num(a.scheduledDays))),
    learningSteps: Math.max(0, Math.round(num(a.learningSteps))),
    reps: Math.max(0, Math.round(num(a.reps))),
    lapses: Math.max(0, Math.round(num(a.lapses))),
    state: umDe(a.state, ESTADOS, 0),
    lastReview: iso(a.lastReview),
  };
}

function sanitizeRegistro(v: unknown): RegistroRevisao | null {
  const r = obj(v);
  const em = iso(r.em);
  if (!em) return null;
  return { em, nota: umDe(r.nota, NOTAS, 3), estado: umDe(r.estado, ESTADOS, 0), segundos: Math.max(0, Math.round(num(r.segundos))) };
}

export function sanitizeBaralho(id: string, r: Raw): Baralho | null {
  return {
    id,
    nome: str(r.nome, 120).trim() || "Baralho sem nome",
    disciplinaId: idOrEmpty(r.disciplinaId),
    descricao: str(r.descricao, 1000),
    apostilaId: idOrEmpty(r.apostilaId),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export function sanitizeCartao(id: string, r: Raw): Cartao | null {
  const frente = str(r.frente, LIMITES.frente);
  const verso = str(r.verso, LIMITES.verso);
  const imagemFrente = assetId(r.imagemFrente);
  const imagemVerso = assetId(r.imagemVerso);
  const baralhoId = idStr(r.baralhoId);
  if (!baralhoId || (!frente.trim() && !imagemFrente) || (!verso.trim() && !imagemVerso)) return null;
  return {
    id,
    baralhoId,
    assunto: str(r.assunto, LIMITES.assunto),
    frente,
    verso,
    imagemFrente,
    imagemVerso,
    fonte: str(r.fonte, LIMITES.fonte),
    origem: oneOf(r.origem, ORIGENS_CARTAO, "manual"),
    apostilaId: idOrEmpty(r.apostilaId),
    questaoId: typeof r.questaoId === "string" && /^[a-z0-9]{6,40}$/.test(r.questaoId) ? r.questaoId : "",
    suspenso: bool(r.suspenso),
    agenda: sanitizeAgenda(r.agenda),
    revisoes: (Array.isArray(r.revisoes) ? r.revisoes.slice(-MAX_REGISTROS) : []).map(sanitizeRegistro).filter((x): x is RegistroRevisao => !!x),
    criadoEm: iso(r.criadoEm) || nowIso(),
    atualizadoEm: iso(r.atualizadoEm) || nowIso(),
  };
}

export function sanitizeDia(id: string, r: Raw): DiaRevisao | null {
  const m = /^d(\d{4})(\d{2})(\d{2})$/.exec(id);
  if (!m) return null;
  const n = (v: unknown) => Math.max(0, Math.round(num(v)));
  return {
    id,
    data: `${m[1]}-${m[2]}-${m[3]}`,
    revisados: n(r.revisados),
    novos: n(r.novos),
    errei: n(r.errei),
    dificil: n(r.dificil),
    bom: n(r.bom),
    facil: n(r.facil),
    segundos: n(r.segundos),
  };
}

export const baralhos = createCollection<Baralho>({
  group: "flash",
  name: "baralhos",
  sanitize: sanitizeBaralho,
  compare: (a, b) => sortPt(a.nome, b.nome),
});

/** Em ordem de criação: os novos aparecem na revisão na ordem em que foram criados. */
export const cartoes = createCollection<Cartao>({
  group: "flash",
  name: "cartoes",
  sanitize: sanitizeCartao,
  compare: (a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id),
});

export const dias = createCollection<DiaRevisao>({
  group: "flash",
  name: "dias",
  sanitize: sanitizeDia,
  compare: (a, b) => a.data.localeCompare(b.data),
});

// ---- Ações ----

export type NovoBaralho = Pick<Baralho, "nome" | "disciplinaId" | "descricao"> & { apostilaId?: string };

export function criarBaralho(b: NovoBaralho): string {
  const agora = nowIso();
  return baralhos.add({ apostilaId: "", ...b, criadoEm: agora, atualizadoEm: agora });
}

export type DadosCartao = Pick<Cartao, "baralhoId" | "assunto" | "frente" | "verso" | "imagemFrente" | "imagemVerso" | "fonte"> &
  Partial<Pick<Cartao, "origem" | "apostilaId" | "questaoId" | "criadoEm">>;

export function criarCartao(d: DadosCartao, id?: string): string {
  const agora = nowIso();
  return cartoes.add(
    {
      origem: "manual",
      apostilaId: "",
      questaoId: "",
      suspenso: false,
      agenda: agendaNova(),
      revisoes: [],
      criadoEm: agora,
      ...d,
      atualizadoEm: agora,
    },
    id,
  );
}

export function editarCartao(id: string, d: Partial<DadosCartao>) {
  const antes = cartoes.get(id);
  if (!antes) return;
  cartoes.update(id, { ...d, atualizadoEm: nowIso() });
  // Imagem trocada ou removida: apaga o arquivo antigo.
  for (const k of ["imagemFrente", "imagemVerso"] as const) if (d[k] !== undefined && antes[k] && antes[k] !== d[k]) void deleteAsset(antes[k]);
}

export function excluirCartao(id: string) {
  const c = cartoes.get(id);
  if (!c) return;
  cartoes.remove(id);
  void deleteAsset(c.imagemFrente);
  void deleteAsset(c.imagemVerso);
}

/** Exclui o baralho e todos os cartões dele; devolve quantos cartões saíram. */
export function excluirBaralho(id: string): number {
  const lista = cartoes.all().filter((c) => c.baralhoId === id);
  for (const c of lista) excluirCartao(c.id);
  baralhos.remove(id);
  return lista.length;
}

export const diaId = (data: string) => `d${data.replace(/-/g, "")}`;

const CAMPO_NOTA: Record<Nota, "errei" | "dificil" | "bom" | "facil"> = { 1: "errei", 2: "dificil", 3: "bom", 4: "facil" };

/** Soma (ou desconta, ao desfazer) uma revisão no resumo do dia. */
export function registrarNoDia(r: { em: string; nota: Nota; novo: boolean; segundos: number }, sinal: 1 | -1 = 1) {
  const data = localDateOf(r.em) || todayLocal();
  const id = diaId(data);
  const atual = dias.get(id);
  const base: Omit<DiaRevisao, "id"> = atual ?? { data, revisados: 0, novos: 0, errei: 0, dificil: 0, bom: 0, facil: 0, segundos: 0 };
  const campo = CAMPO_NOTA[r.nota];
  const prox = {
    ...base,
    revisados: Math.max(0, base.revisados + sinal),
    novos: Math.max(0, base.novos + (r.novo ? sinal : 0)),
    [campo]: Math.max(0, base[campo] + sinal),
    segundos: Math.max(0, base.segundos + sinal * Math.min(120, r.segundos)),
  };
  if (atual) dias.update(id, prox);
  else if (sinal > 0) dias.add(prox, id);
}

/** Resumo de hoje (para o limite de novos). */
export function useDiaDeHoje(): DiaRevisao | undefined {
  return dias.useItem(diaId(todayLocal()));
}

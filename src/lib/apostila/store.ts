/**
 * Apostilas: lista sempre carregada (documentos pequenos) e, para cada
 * apostila aberta, as subcoleções de seções, anotações e versões — abertas só
 * enquanto uma tela (ou a geração) usa, para não manter tudo em memória.
 */
import { useEffect, useMemo } from "react";
import { createCollection, type Collection, type Entity } from "@/lib/data/collection";
import { bool, idStr, num, oneOf, str, strList, type Raw } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import {
  CONTEUDO_IDS,
  CORES_GRIFO,
  MAX_ORIENTACAO_CHARS,
  MAX_SECAO_CHARS,
  ORIGENS,
  STATUS_APOSTILA,
  STATUS_ETAPA,
  TIPOS_ETAPA,
  type Analise,
  type Anotacao,
  type Apostila,
  type Assunto,
  type DadosSecao,
  type Etapa,
  type Secao,
  type VersaoSecao,
} from "./types";

const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const etapaId = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{1,60}$/.test(v) ? v : "");
const paginas = (v: unknown) => arr(v, 400).filter((n): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) < 100_000);

export function sanitizeAssunto(v: unknown): Assunto | null {
  const r = obj(v);
  const titulo = str(r.titulo, 200).trim();
  if (!titulo) return null;
  return {
    titulo,
    descricao: str(r.descricao, 1000),
    prioridade: oneOf(r.prioridade, ["alta", "media", "baixa"] as const, "media"),
    fontes: arr(r.fontes, 30)
      .map((f) => ({ materialId: idStr(obj(f).materialId), paginas: paginas(obj(f).paginas) }))
      .filter((f) => f.materialId),
  };
}

function sanitizeEtapa(v: unknown): Etapa | null {
  const r = obj(v);
  const id = etapaId(r.id);
  if (!id) return null;
  const e: Etapa = {
    id,
    tipo: oneOf(r.tipo, TIPOS_ETAPA, "resumo"),
    titulo: str(r.titulo, 200) || "Etapa",
    status: oneOf(r.status, STATUS_ETAPA, "pendente"),
    erro: str(r.erro, 500),
  };
  const assunto = r.assunto ? sanitizeAssunto(r.assunto) : null;
  if (assunto) e.assunto = assunto;
  if (Array.isArray(r.materialIds)) e.materialIds = strList(r.materialIds, 50, 40).filter((x) => idStr(x));
  if (etapaId(r.alvo)) e.alvo = etapaId(r.alvo);
  if (Number.isInteger(r.parte)) e.parte = r.parte as number;
  if (r.refazer === true) e.refazer = true;
  if (str(r.aviso, 500)) e.aviso = str(r.aviso, 500);
  if (str(r.feitaEm, 40)) e.feitaEm = str(r.feitaEm, 40);
  return e;
}

function sanitizeAnalise(v: unknown): Analise | null {
  if (!v || typeof v !== "object") return null;
  const r = obj(v);
  return {
    visaoGeral: str(r.visaoGeral, 3000),
    materiais: arr(r.materiais, 50)
      .map((m) => {
        const o = obj(m);
        return {
          materialId: idStr(o.materialId),
          legibilidade: oneOf(o.legibilidade, ["boa", "parcial", "ruim"] as const, "boa"),
          observacao: str(o.observacao, 600),
        };
      })
      .filter((m) => m.materialId),
    assuntos: arr(r.assuntos, 40).map(sanitizeAssunto).filter((a): a is Assunto => !!a),
  };
}

export const apostilas = createCollection<Apostila>({
  group: "ia",
  name: "apostilas",
  compare: (a, b) => (b.ultimoAcesso || b.criadoEm).localeCompare(a.ultimoAcesso || a.criadoEm),
  sanitize: (id, r) => {
    const exec = obj(r.execucao);
    return {
      id,
      titulo: str(r.titulo, 200) || "Apostila sem título",
      disciplinaId: idStr(r.disciplinaId),
      materialIds: strList(r.materialIds, 50, 40).filter((x) => idStr(x)),
      conteudos: strList(r.conteudos, 30, 40).filter((c): c is (typeof CONTEUDO_IDS)[number] => (CONTEUDO_IDS as string[]).includes(c)),
      orientacao: str(r.orientacao, MAX_ORIENTACAO_CHARS),
      status: oneOf(r.status, STATUS_APOSTILA, "rascunho"),
      etapas: arr(r.etapas, 120).map(sanitizeEtapa).filter((e): e is Etapa => !!e),
      analise: sanitizeAnalise(r.analise),
      promptVersao: num(r.promptVersao),
      concluidas: strList(r.concluidas, 200, 60),
      secoesFavoritas: strList(r.secoesFavoritas, 200, 60),
      favorito: bool(r.favorito),
      ultimoAcesso: str(r.ultimoAcesso, 40),
      ultimaSecao: etapaId(r.ultimaSecao),
      execucao: typeof exec.aba === "string" && typeof exec.em === "string" ? { aba: exec.aba.slice(0, 40), em: exec.em.slice(0, 40) } : null,
      criadoEm: str(r.criadoEm, 40) || nowIso(),
      atualizadoEm: str(r.atualizadoEm, 40) || nowIso(),
    };
  },
});

// ---- Conteúdo das seções ----

const ABCD = ["A", "B", "C", "D"] as const;
const abcd = (v: unknown, max: number) => {
  const r = obj(v);
  return { A: str(r.A, max), B: str(r.B, max), C: str(r.C, max), D: str(r.D, max) };
};

export function sanitizeDados(v: unknown): DadosSecao | null {
  const r = obj(v);
  switch (r.tipo) {
    case "objetivas":
      return {
        tipo: "objetivas",
        inicio: Math.max(1, num(r.inicio, 1)),
        questoes: arr(r.questoes, 40)
          .map((q) => {
            const o = obj(q);
            return {
              enunciado: str(o.enunciado, 4000),
              alternativas: abcd(o.alternativas, 1500),
              correta: oneOf(o.correta, ABCD, "A"),
              justificativas: abcd(o.justificativas, 2500),
              assunto: str(o.assunto, 200),
              dificuldade: oneOf(o.dificuldade, ["facil", "media", "dificil"] as const, "media"),
              fonte: str(o.fonte, 300),
            };
          })
          .filter((q) => q.enunciado && q.alternativas.A && q.alternativas.B),
      };
    case "discursivas":
      return {
        tipo: "discursivas",
        questoes: arr(r.questoes, 20)
          .map((q) => {
            const o = obj(q);
            return {
              enunciado: str(o.enunciado, 4000),
              respostaModelo: str(o.respostaModelo, 12000),
              criterios: strList(o.criterios, 15, 600),
              assunto: str(o.assunto, 200),
              fonte: str(o.fonte, 300),
            };
          })
          .filter((q) => q.enunciado),
      };
    case "casos-avaliativos":
      return {
        tipo: "casos-avaliativos",
        casos: arr(r.casos, 20)
          .map((c) => {
            const o = obj(c);
            return {
              titulo: str(o.titulo, 200),
              apresentacao: str(o.apresentacao, 12000),
              perguntas: strList(o.perguntas, 12, 1500),
              resolucao: str(o.resolucao, 20000),
              fonte: str(o.fonte, 300),
            };
          })
          .filter((c) => c.apresentacao),
      };
    case "flashcards":
      return {
        tipo: "flashcards",
        cartoes: arr(r.cartoes, 200)
          .map((c) => {
            const o = obj(c);
            return { frente: str(o.frente, 1000), verso: str(o.verso, 3000), assunto: str(o.assunto, 200), fonte: str(o.fonte, 300) };
          })
          .filter((c) => c.frente && c.verso),
      };
    default:
      return null;
  }
}

const sanitizeSecao = (id: string, r: Raw): Secao => ({
  id,
  titulo: str(r.titulo, 200) || "Seção",
  tipo: oneOf(r.tipo, TIPOS_ETAPA, "resumo"),
  markdown: str(r.markdown, MAX_SECAO_CHARS),
  dados: sanitizeDados(r.dados),
  origem: oneOf(r.origem, ORIGENS, "materiais"),
  aviso: str(r.aviso, 500),
  geradoEm: str(r.geradoEm, 40),
  editadoEm: str(r.editadoEm, 40),
});

const sanitizeAnotacao = (id: string, r: Raw): Anotacao | null => {
  const secaoId = etapaId(r.secaoId);
  const citacao = str(r.citacao, 2000);
  if (!secaoId || !citacao) return null;
  return {
    id,
    secaoId,
    cor: oneOf(r.cor, CORES_GRIFO, "amarelo"),
    citacao,
    antes: str(r.antes, 64),
    depois: str(r.depois, 64),
    inicio: num(r.inicio),
    nota: str(r.nota, 5000),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
    atualizadoEm: str(r.atualizadoEm, 40) || nowIso(),
  };
};

const sanitizeVersao = (id: string, r: Raw): VersaoSecao | null => {
  const secaoId = etapaId(r.secaoId);
  if (!secaoId) return null;
  return {
    id,
    secaoId,
    titulo: str(r.titulo, 200),
    markdown: str(r.markdown, MAX_SECAO_CHARS),
    dados: sanitizeDados(r.dados),
    motivo: oneOf(r.motivo, ["edicao", "regeneracao", "complemento", "restauracao"] as const, "edicao"),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
  };
};

// ---- Subcoleções abertas sob demanda ----

type Sub = "secoes" | "anotacoes" | "versoes";
const open = new Map<string, { col: Collection<Entity>; refs: number; timer?: ReturnType<typeof setTimeout> }>();

function make(apostilaId: string, sub: Sub): Collection<Entity> {
  const path = ["apostilas", apostilaId, sub];
  if (sub === "secoes") return createCollection<Secao>({ group: "ia", name: sub, path, sanitize: sanitizeSecao }) as unknown as Collection<Entity>;
  if (sub === "anotacoes")
    return createCollection<Anotacao>({
      group: "ia",
      name: sub,
      path,
      sanitize: sanitizeAnotacao,
      compare: (a, b) => a.secaoId.localeCompare(b.secaoId) || a.inicio - b.inicio,
    }) as unknown as Collection<Entity>;
  return createCollection<VersaoSecao>({ group: "ia", name: sub, path, sanitize: sanitizeVersao, compare: (a, b) => b.criadoEm.localeCompare(a.criadoEm) }) as unknown as Collection<Entity>;
}

/** Pega uma subcoleção (e a mantém aberta até `release`). */
export function acquire<T extends Entity>(apostilaId: string, sub: Sub): Collection<T> {
  const key = `${apostilaId}/${sub}`;
  let entry = open.get(key);
  if (!entry) {
    entry = { col: make(apostilaId, sub), refs: 0 };
    open.set(key, entry);
  }
  clearTimeout(entry.timer);
  entry.refs++;
  return entry.col as unknown as Collection<T>;
}

export function release(apostilaId: string, sub: Sub) {
  const key = `${apostilaId}/${sub}`;
  const entry = open.get(key);
  if (!entry) return;
  entry.refs--;
  if (entry.refs <= 0) {
    // Espera um pouco: quem sai e volta logo não recarrega tudo.
    entry.timer = setTimeout(() => {
      if (entry.refs > 0) return;
      open.delete(key);
      void entry.col.stop();
    }, 20_000);
  }
}

/** Abre a subcoleção enquanto o componente estiver na tela. */
export function useSub<T extends Entity>(apostilaId: string, sub: Sub): Collection<T> {
  // Pega na renderização (para ler na hora) e garante a liberação ao sair.
  const col = peek<T>(apostilaId, sub);
  useEffect(() => {
    acquire(apostilaId, sub);
    return () => release(apostilaId, sub);
  }, [apostilaId, sub]);
  return col;
}

/** Pega sem segurar: a coleção some sozinha se ninguém a adquirir em 20 s. */
function peek<T extends Entity>(apostilaId: string, sub: Sub): Collection<T> {
  const col = acquire<T>(apostilaId, sub);
  release(apostilaId, sub);
  return col;
}

export function useSecoes(apostilaId: string): { secoes: Map<string, Secao>; loaded: boolean; col: Collection<Secao> } {
  const col = useSub<Secao>(apostilaId, "secoes");
  const list = col.useAll();
  const loaded = col.useLoaded();
  const secoes = useMemo(() => new Map(list.map((s) => [s.id, s])), [list]);
  return { secoes, loaded, col };
}

/** Leitura única de uma subcoleção (busca, exportação), sem manter aberta. */
export async function carregarSub<T extends Entity>(apostilaId: string, sub: Sub): Promise<T[]> {
  const col = acquire<T>(apostilaId, sub);
  try {
    await col.whenLoaded();
    if (!col.loaded()) throw new Error("A apostila ainda não terminou de carregar.");
    return col.all();
  } finally {
    release(apostilaId, sub);
  }
}

export const loadSecoes = (apostilaId: string) => carregarSub<Secao>(apostilaId, "secoes");

/** Remove a apostila e tudo o que pertence a ela. */
export async function deleteApostila(id: string) {
  const subs: Sub[] = ["secoes", "anotacoes", "versoes"];
  for (const sub of subs) {
    const col = acquire<Entity>(id, sub);
    try {
      await col.whenLoaded();
      for (const item of col.all()) col.remove(item.id);
      await col.flush();
    } finally {
      release(id, sub);
    }
  }
  apostilas.remove(id);
}

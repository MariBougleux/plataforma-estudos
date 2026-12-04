/**
 * Execução da geração: uma etapa por vez, nesta aba.
 *
 * - Cada etapa concluída é salva na hora (seção da apostila).
 * - "Pausar" termina a etapa atual e para; "Parar" interrompe já (a etapa
 *   interrompida volta a ficar pendente).
 * - "Continuar" retoma das etapas que faltam, inclusive as que deram erro.
 *   Nada é repetido automaticamente: erros param ou pulam a etapa, e a pessoa
 *   decide quando tentar de novo.
 * - Só uma aba gera cada apostila por vez (marca com sinal de vida no banco).
 */
import { useSyncExternalStore } from "react";
import { ask, askJson, aiErrorMessage, isAiError, isPermanentAiError, type ModelTier } from "@/platform/ai";
import { newId, nowIso } from "@/lib/data/ids";
import { tierFor } from "@/lib/preferences/store";
import { whenStudyPromptReady } from "@/lib/ai/study-prompt-store";
import { disciplinas } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { lerComIa } from "@/lib/library/ocr";
import type { Collection } from "@/lib/data/collection";
import { acquire, apostilas, release, sanitizeAssunto, sanitizeDados } from "./store";
import { expandirTeoria, geraSecao, inserirTeoria, progresso, tarefaDe } from "./plan";
import {
  montar,
  tarefaAnalise,
  tarefaCasosAvaliativos,
  tarefaComplemento,
  tarefaDiscursivas,
  tarefaFlashcards,
  tarefaIncorporacao,
  tarefaJuntarAnalises,
  tarefaObjetivas,
  tarefaSecao,
  tarefaTeoria,
  TITULO_MATERIAIS,
  TITULO_SECOES,
  type Contexto,
} from "./prompts";
import { bytesTotais, carregarFontes, dividir, listaMateriais, ORCAMENTO_FONTES, recortar, type Fonte } from "./sources";
import { analiseMd, dadosMd } from "./render-md";
import { MAX_SECAO_CHARS, type Analise, type Apostila, type Assunto, type DadosSecao, type Etapa, type Secao, type VersaoSecao } from "./types";

/** Identifica esta aba (para a marca de "gerando"). */
const ABA = newId();
const SINAL_MS = 30_000;
const SINAL_VALIDO_MS = 90_000;

export type Fase = "parado" | "executando" | "pausando" | "parando";
export type EstadoGeracao = {
  apostilaId: string | null;
  etapaId: string | null;
  fase: Fase;
  /** O que está acontecendo agora (ex.: "trecho 2 de 3"). */
  detalhe: string;
  /** Texto recebido até agora na etapa atual. */
  parcial: string;
  inicioEtapa: number;
  /** Motivo da última parada por erro, e a apostila a que se refere. */
  erro: string;
  erroApostila: string;
};

let estado: EstadoGeracao = { apostilaId: null, etapaId: null, fase: "parado", detalhe: "", parcial: "", inicioEtapa: 0, erro: "", erroApostila: "" };
const ouvintes = new Set<() => void>();
function set(patch: Partial<EstadoGeracao>) {
  estado = { ...estado, ...patch };
  ouvintes.forEach((l) => l());
}
export function useGeracao(): EstadoGeracao {
  return useSyncExternalStore(
    (l) => {
      ouvintes.add(l);
      return () => ouvintes.delete(l);
    },
    () => estado,
  );
}
export const estadoGeracao = () => estado;

let controle: AbortController | null = null;
let pausaPedida = false;

/** Termina a etapa atual e para. */
export function pausar() {
  if (estado.fase !== "executando") return;
  pausaPedida = true;
  set({ fase: "pausando" });
}

/** Interrompe agora (a etapa em andamento volta a ficar pendente). */
export function parar() {
  if (estado.fase === "parado") return;
  pausaPedida = true;
  set({ fase: "parando" });
  controle?.abort();
}

/** Outra aba (ou aparelho) está gerando esta apostila agora? */
export function ocupadaEmOutraAba(ap: Apostila): boolean {
  return !!ap.execucao && ap.execucao.aba !== ABA && Date.now() - Date.parse(ap.execucao.em) < SINAL_VALIDO_MS;
}

// ---- Erros ----

/** Erros que param a geração inteira (insistir não adiantaria agora). */
const PARA_TUDO = new Set(["rate_limited", "session_expired", "upstream_error", "cancelled"]);
const paraTudo = (e: unknown) => !isAiError(e) || PARA_TUDO.has(e.code) || isPermanentAiError(e);
const mensagem = (e: unknown) => aiErrorMessage(e);

class Falha extends Error {}

// ---- Atualizações no banco ----

function apostila(id: string): Apostila {
  const ap = apostilas.get(id);
  if (!ap) throw new Falha("A apostila foi excluída.");
  return ap;
}

function mudarEtapa(aid: string, eid: string, patch: Partial<Etapa>) {
  const ap = apostila(aid);
  apostilas.update(aid, { etapas: ap.etapas.map((e) => (e.id === eid ? { ...e, ...patch } : e)), atualizadoEm: nowIso() });
}

type Cols = { secoes: Collection<Secao>; versoes: Collection<VersaoSecao> };

/** Salva a seção, guardando antes a versão anterior (se houver). */
export function salvarSecao(cols: Cols, id: string, dados: Omit<Secao, "id">, motivo: VersaoSecao["motivo"]) {
  const atual = cols.secoes.get(id);
  if (atual && (atual.markdown || atual.dados)) {
    cols.versoes.add({ secaoId: id, titulo: atual.titulo, markdown: atual.markdown, dados: atual.dados, motivo, criadoEm: nowIso() });
  }
  cols.secoes.add(dados, id);
}

// ---- Execução ----

type Run = {
  aid: string;
  cols: Cols;
  fontes: Fonte[] | null;
  ctx: Contexto;
  sinal: AbortSignal;
};

function contexto(ap: Apostila, promptEstudo: string, fontes: Fonte[]): Contexto {
  return {
    promptEstudo,
    disciplina: disciplinas.get(ap.disciplinaId)?.nome ?? "",
    titulo: ap.titulo,
    orientacao: ap.orientacao,
    materiais: listaMateriais(fontes),
    assuntos: ap.analise?.assuntos ?? [],
    visaoGeral: ap.analise?.visaoGeral ?? "",
  };
}

let ultimoAviso = 0;
const opcoes = (r: Run, e: Etapa) => ({
  tier: tierFor(tarefaDe(e.tipo)) as ModelTier,
  signal: r.sinal,
  ...(e.refazer ? { cache: false } : {}),
  onText: (t: string) => {
    // Atualiza a tela no máximo 4 vezes por segundo.
    const agora = Date.now();
    if (agora - ultimoAviso > 250) {
      ultimoAviso = agora;
      set({ parcial: t });
    }
  },
});

async function fontesDe(r: Run): Promise<Fonte[]> {
  if (!r.fontes) {
    const { fontes } = await carregarFontes(apostila(r.aid).materialIds);
    r.fontes = fontes;
    r.ctx = { ...r.ctx, materiais: listaMateriais(fontes) };
  }
  return r.fontes;
}

const porCodigo = (fontes: Fonte[]) => new Map(fontes.map((f) => [f.codigo, f.material.id]));
const porMaterial = (fontes: Fonte[]) => new Map(fontes.map((f) => [f.material.id, f.codigo]));

/** Converte as referências "M1, páginas…" devolvidas pela IA em ids de material. */
function assuntosDaIa(lista: unknown, fontes: Fonte[]): Assunto[] {
  const codigos = porCodigo(fontes);
  return (Array.isArray(lista) ? lista : [])
    .map((a) => {
      const r = (a ?? {}) as Record<string, unknown>;
      const fs = (Array.isArray(r.fontes) ? r.fontes : []).map((f) => {
        const o = (f ?? {}) as Record<string, unknown>;
        return { materialId: codigos.get(String(o.codigo ?? "").trim().toUpperCase()) ?? "", paginas: o.paginas };
      });
      return sanitizeAssunto({ ...r, fontes: fs });
    })
    .filter((a): a is Assunto => !!a);
}

/** Texto-base das etapas que tratam da apostila inteira: os materiais, se couberem; senão as seções de teoria já geradas. */
async function baseGlobal(r: Run): Promise<{ titulo: string; texto: string; nota: string }> {
  const fontes = await fontesDe(r);
  if (bytesTotais(fontes) <= ORCAMENTO_FONTES) return { titulo: TITULO_MATERIAIS, texto: recortar(fontes).texto, nota: "" };
  const ap = apostila(r.aid);
  const teoria = ap.etapas.filter((e) => e.tipo === "teoria" && e.status === "feita").map((e) => r.cols.secoes.get(e.id)?.markdown ?? "").filter(Boolean);
  if (teoria.length) {
    let texto = "";
    for (const t of teoria) {
      if (texto.length + t.length > ORCAMENTO_FONTES * 0.9) {
        texto += "\n\n[… seções seguintes omitidas por limite de tamanho]";
        break;
      }
      texto += (texto ? "\n\n" : "") + t;
    }
    return { titulo: TITULO_SECOES, texto, nota: "" };
  }
  const rec = recortar(fontes);
  return {
    titulo: TITULO_MATERIAIS,
    texto: rec.texto,
    nota: rec.omitidas.length ? `\nObservação: por limite de tamanho, ficaram de fora desta etapa: ${rec.omitidas.join("; ")}.` : "",
  };
}

function limitar(md: string) {
  return md.length > MAX_SECAO_CHARS ? md.slice(0, MAX_SECAO_CHARS) + "\n\n> [!ATENCAO] Texto cortado: passou do tamanho máximo de uma seção." : md;
}

/** Tira cercas de código que às vezes envolvem a resposta inteira. */
function limparMd(t: string) {
  const m = /^\s*```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i.exec(t);
  return (m ? m[1] : t).trim();
}

const AVISO_CORTE = "A resposta atingiu o limite de tamanho e pode estar incompleta no final. Use “Gerar de novo” ou peça um foco menor.";

async function executarEtapa(r: Run, e: Etapa): Promise<void> {
  const base = { tipo: e.tipo, titulo: e.titulo, aviso: "", geradoEm: nowIso(), editadoEm: "", origem: "materiais" as const };
  const motivo: VersaoSecao["motivo"] = "regeneracao";

  switch (e.tipo) {
    case "leitura": {
      const m = materiais.get(e.materialIds?.[0] ?? "");
      if (!m) throw new Falha("O material foi excluído da biblioteca.");
      await lerComIa(m, {
        tier: tierFor("leitura") as ModelTier,
        signal: r.sinal,
        onProgress: (p) => set({ detalhe: p.total ? `${p.mensagem} (${p.feitas} de ${p.total} páginas lidas)` : p.mensagem }),
      });
      r.fontes = null; // o texto mudou
      return;
    }

    case "analise": {
      const fontes = await fontesDe(r);
      if (!fontes.length) throw new Falha("Nenhum dos materiais escolhidos tem texto para a IA ler. Leia os escaneados com a IA ou escolha outros materiais.");
      type Inventario = { titulo?: string; visaoGeral?: string; materiais?: { codigo?: string; legibilidade?: string; observacao?: string }[]; assuntos?: unknown[] };
      let inv: Inventario;
      if (bytesTotais(fontes) <= ORCAMENTO_FONTES) {
        inv = await askJson<Inventario>(montar(r.ctx, { json: true, fontesTitulo: TITULO_MATERIAIS, fontes: recortar(fontes).texto, tarefa: tarefaAnalise(), comAssuntos: false }), opcoes(r, e));
      } else {
        const blocos = dividir(fontes);
        const parciais: Inventario[] = [];
        for (let k = 0; k < blocos.length; k++) {
          set({ detalhe: `Analisando o trecho ${k + 1} de ${blocos.length} dos materiais…`, parcial: "" });
          parciais.push(
            await askJson<Inventario>(
              montar(r.ctx, { json: true, fontesTitulo: TITULO_MATERIAIS, fontes: blocos[k], tarefa: tarefaAnalise({ k: k + 1, total: blocos.length }), comAssuntos: false }),
              opcoes(r, e),
            ),
          );
        }
        set({ detalhe: "Juntando a análise dos trechos…", parcial: "" });
        inv = await askJson<Inventario>(montar(r.ctx, { json: true, fontesTitulo: "", fontes: "", tarefa: tarefaJuntarAnalises(JSON.stringify(parciais)), comAssuntos: false }), opcoes(r, e));
      }
      const assuntos = assuntosDaIa(inv?.assuntos, fontes).slice(0, 15);
      if (!assuntos.length) throw new Falha("A análise não identificou assuntos nos materiais.");
      const codigos = porCodigo(fontes);
      const analise: Analise = {
        visaoGeral: String(inv?.visaoGeral ?? "").slice(0, 3000),
        materiais: (Array.isArray(inv?.materiais) ? inv.materiais : [])
          .map((m) => ({
            materialId: codigos.get(String(m?.codigo ?? "").trim().toUpperCase()) ?? "",
            legibilidade: (["boa", "parcial", "ruim"].includes(String(m?.legibilidade)) ? m?.legibilidade : "boa") as Analise["materiais"][number]["legibilidade"],
            observacao: String(m?.observacao ?? "").slice(0, 600),
          }))
          .filter((m) => m.materialId),
        assuntos,
      };
      const nomes = new Map(fontes.map((f) => [f.material.id, f.nome]));
      salvarSecao(r.cols, e.id, { ...base, markdown: analiseMd(analise, nomes), dados: null }, motivo);
      const ap = apostila(r.aid);
      const titulo = ap.titulo === "Apostila sem título" && inv?.titulo ? String(inv.titulo).slice(0, 120) : ap.titulo;
      apostilas.update(r.aid, { analise, titulo, etapas: expandirTeoria(ap.etapas, assuntos), atualizadoEm: nowIso() });
      r.ctx = { ...r.ctx, titulo, assuntos, visaoGeral: analise.visaoGeral };
      return;
    }

    case "teoria": {
      if (!e.assunto) throw new Falha("Esta etapa depende da análise dos materiais, que ainda não foi feita.");
      const fontes = await fontesDe(r);
      const codigos = porMaterial(fontes);
      const paginasPor = new Map<string, number[]>();
      for (const f of e.assunto.fontes) {
        const c = codigos.get(f.materialId);
        if (c) paginasPor.set(c, [...(paginasPor.get(c) ?? []), ...f.paginas]);
      }
      let rec = recortar(fontes, ORCAMENTO_FONTES, paginasPor.size ? paginasPor : undefined);
      if (!rec.texto) rec = recortar(fontes);
      const nota = rec.omitidas.length ? `\nObservação: por limite de tamanho, ficaram de fora desta etapa: ${rec.omitidas.join("; ")}. Diga isso numa linha ao final.` : "";
      const res = await ask(montar(r.ctx, { json: false, fontesTitulo: TITULO_MATERIAIS, fontes: rec.texto, tarefa: tarefaTeoria(e.assunto, nota) }), opcoes(r, e));
      salvarSecao(r.cols, e.id, { ...base, markdown: limitar(limparMd(res.text)), dados: null, aviso: res.truncated ? AVISO_CORTE : "" }, motivo);
      return;
    }

    case "objetivas":
    case "discursivas":
    case "casos-avaliativos":
    case "flashcards": {
      const b = await baseGlobal(r);
      let tarefa: string;
      if (e.tipo === "objetivas") {
        const anteriores = e.parte === 2 ? (r.cols.secoes.get("objetivas-1")?.dados as Extract<DadosSecao, { tipo: "objetivas" }> | undefined)?.questoes.map((q) => q.enunciado) ?? [] : [];
        tarefa = tarefaObjetivas(e.parte ?? 1, anteriores);
      } else tarefa = e.tipo === "discursivas" ? tarefaDiscursivas() : e.tipo === "casos-avaliativos" ? tarefaCasosAvaliativos() : tarefaFlashcards();
      set({ detalhe: "Recebendo as respostas em formato estruturado…" });
      const bruto = await askJson<Record<string, unknown>>(montar(r.ctx, { json: true, fontesTitulo: b.titulo, fontes: b.texto, tarefa: tarefa + b.nota }), opcoes(r, e));
      const dados = sanitizeDados({ ...bruto, tipo: e.tipo, inicio: e.parte === 2 ? 11 : 1 });
      const vazio =
        !dados ||
        (dados.tipo === "objetivas" && !dados.questoes.length) ||
        (dados.tipo === "discursivas" && !dados.questoes.length) ||
        (dados.tipo === "casos-avaliativos" && !dados.casos.length) ||
        (dados.tipo === "flashcards" && !dados.cartoes.length);
      if (vazio || !dados) throw { code: "invalid_json", message: "sem itens" };
      salvarSecao(r.cols, e.id, { ...base, markdown: limitar(dadosMd(e.titulo, dados)), dados }, motivo);
      return;
    }

    case "incorporacao": {
      const fontes = await fontesDe(r);
      const codigos = porMaterial(fontes);
      const novos = new Map<string, number[]>();
      for (const id of e.materialIds ?? []) {
        const c = codigos.get(id);
        if (c) novos.set(c, []);
      }
      if (!novos.size) throw new Falha("Os materiais novos não têm texto para a IA ler.");
      const ap = apostila(r.aid);
      const existentes = ap.etapas.filter((x) => x.tipo === "teoria" && x.assunto).map((x) => ({ id: x.id, titulo: x.titulo }));
      const rec = recortar(fontes, ORCAMENTO_FONTES, novos);
      const bruto = await askJson<{ assuntos?: unknown[] }>(
        montar(r.ctx, { json: true, fontesTitulo: TITULO_MATERIAIS, fontes: rec.texto, tarefa: tarefaIncorporacao(existentes) }),
        opcoes(r, e),
      );
      const lista = Array.isArray(bruto?.assuntos) ? bruto.assuntos : [];
      const ids = new Set(existentes.map((x) => x.id));
      const complementos: Etapa[] = [];
      const novosAssuntos: Assunto[] = [];
      // Item por item, para a seção de destino continuar junto do seu assunto mesmo se algum item vier inválido.
      lista.forEach((item) => {
        const a = assuntosDaIa([item], fontes)[0];
        if (!a) return;
        const alvo = String((item as Record<string, unknown> | undefined)?.secaoExistente ?? "").trim();
        if (ids.has(alvo)) {
          complementos.push({ id: `complemento-${newId().slice(0, 8)}`, tipo: "complemento", titulo: `Acréscimos: ${existentes.find((x) => x.id === alvo)?.titulo ?? a.titulo}`, status: "pendente", erro: "", alvo, assunto: a });
        } else novosAssuntos.push(a);
      });
      const atual = apostila(r.aid);
      let etapas = atual.etapas;
      const pos = etapas.findIndex((x) => x.id === e.id);
      etapas = [...etapas.slice(0, pos + 1), ...complementos, ...etapas.slice(pos + 1)];
      if (novosAssuntos.length) etapas = inserirTeoria(etapas, novosAssuntos);
      apostilas.update(r.aid, {
        etapas,
        analise: atual.analise ? { ...atual.analise, assuntos: [...atual.analise.assuntos, ...novosAssuntos] } : atual.analise,
        atualizadoEm: nowIso(),
      });
      r.ctx = { ...r.ctx, assuntos: [...r.ctx.assuntos, ...novosAssuntos] };
      return;
    }

    case "complemento": {
      const alvo = r.cols.secoes.get(e.alvo ?? "");
      if (!alvo || !e.assunto) throw new Falha("A seção que receberia o acréscimo não existe mais.");
      const fontes = await fontesDe(r);
      const codigos = porMaterial(fontes);
      const paginasPor = new Map<string, number[]>();
      for (const f of e.assunto.fontes) {
        const c = codigos.get(f.materialId);
        if (c) paginasPor.set(c, [...(paginasPor.get(c) ?? []), ...f.paginas]);
      }
      const rec = recortar(fontes, Math.floor(ORCAMENTO_FONTES * 0.55), paginasPor.size ? paginasPor : undefined);
      const atual = alvo.markdown.length > 60_000 ? alvo.markdown.slice(0, 60_000) + "\n[… seção cortada aqui por tamanho]" : alvo.markdown;
      const res = await ask(montar(r.ctx, { json: false, fontesTitulo: TITULO_MATERIAIS, fontes: rec.texto, tarefa: tarefaComplemento(e, atual) }), opcoes(r, e));
      salvarSecao(r.cols, alvo.id, { ...alvo, markdown: limitar(`${alvo.markdown.trimEnd()}\n\n${limparMd(res.text)}`), editadoEm: nowIso() }, "complemento");
      return;
    }

    default: {
      // Seções em Markdown que tratam da apostila inteira (itens 6 a 10 e extras).
      const b = await baseGlobal(r);
      const res = await ask(montar(r.ctx, { json: false, fontesTitulo: b.titulo, fontes: b.texto, tarefa: tarefaSecao(e.tipo, r.ctx) + b.nota }), opcoes(r, e));
      salvarSecao(
        r.cols,
        e.id,
        { ...base, origem: e.tipo === "atualizacao" ? "complementar" : "materiais", markdown: limitar(limparMd(res.text)), dados: null, aviso: res.truncated ? AVISO_CORTE : "" },
        motivo,
      );
    }
  }
}

const aoSair = (ev: BeforeUnloadEvent) => {
  ev.preventDefault();
};

/** Gera (ou continua gerando) as etapas que faltam. */
export async function gerar(aid: string): Promise<void> {
  if (estado.fase !== "parado") throw new Error(estado.apostilaId === aid ? "Esta apostila já está sendo gerada." : "Já há uma apostila sendo gerada nesta aba. Pause-a antes de começar outra.");
  await apostilas.whenLoaded();
  const ap0 = apostila(aid);
  if (ocupadaEmOutraAba(ap0)) throw new Error("Esta apostila está sendo gerada em outra aba ou aparelho. Feche a outra aba (ou espere ela terminar) e tente de novo.");

  controle = new AbortController();
  pausaPedida = false;
  set({ apostilaId: aid, etapaId: null, fase: "executando", detalhe: "Preparando…", parcial: "", erro: "", erroApostila: "" });
  window.addEventListener("beforeunload", aoSair);

  const cols: Cols = { secoes: acquire<Secao>(aid, "secoes"), versoes: acquire<VersaoSecao>(aid, "versoes") };
  const marcar = () => {
    if (apostilas.get(aid)) apostilas.update(aid, { execucao: { aba: ABA, em: nowIso() } });
  };
  marcar();
  const sinal = setInterval(marcar, SINAL_MS);
  let erroGeral = "";
  try {
    const prompt = await whenStudyPromptReady();
    await Promise.all([cols.secoes.whenLoaded(), cols.versoes.whenLoaded(), materiais.whenLoaded(), disciplinas.whenLoaded()]);
    apostilas.update(aid, { status: "gerando", promptVersao: prompt.version, atualizadoEm: nowIso() });
    const r: Run = { aid, cols, fontes: null, ctx: contexto(apostila(aid), prompt.content, []), sinal: controle.signal };

    const tentadas = new Set<string>();
    for (;;) {
      if (pausaPedida) break;
      const ap = apostila(aid);
      let e = ap.etapas.find((x) => x.status !== "feita" && !tentadas.has(x.id));
      if (!e) break;
      tentadas.add(e.id);
      if (e.id === "teoria") {
        // Teoria ainda sem assuntos: precisa da análise.
        if (ap.analise?.assuntos.length) {
          apostilas.update(aid, { etapas: expandirTeoria(ap.etapas, ap.analise.assuntos) });
          tentadas.delete(e.id);
          continue;
        }
        mudarEtapa(aid, e.id, { status: "erro", erro: "Depende da análise dos materiais." });
        continue;
      }
      set({ etapaId: e.id, detalhe: "", parcial: "", inicioEtapa: Date.now() });
      mudarEtapa(aid, e.id, { status: "gerando", erro: "" });
      e = { ...e, status: "gerando" };
      try {
        await executarEtapa(r, e);
        if (apostilas.get(aid)) {
          const aviso = r.cols.secoes.get(e.id)?.aviso;
          mudarEtapa(aid, e.id, { status: "feita", erro: "", refazer: undefined, feitaEm: nowIso(), aviso: aviso || undefined });
        }
      } catch (err) {
        if (!apostilas.get(aid)) break;
        if (isAiError(err) && err.code === "cancelled") {
          mudarEtapa(aid, e.id, { status: "pendente", erro: "" });
          break;
        }
        const msg = err instanceof Falha ? err.message : mensagem(err);
        mudarEtapa(aid, e.id, { status: "erro", erro: msg });
        // Sem a análise, nada mais pode ser feito; erros gerais param tudo.
        if (e.tipo === "analise" || (!(err instanceof Falha) && paraTudo(err))) {
          erroGeral = msg;
          break;
        }
      }
    }
  } catch (err) {
    erroGeral = err instanceof Error ? err.message : mensagem(err);
  } finally {
    clearInterval(sinal);
    window.removeEventListener("beforeunload", aoSair);
    const ap = apostilas.get(aid);
    if (ap) {
      // Etapa que ficou "gerando" (falha inesperada) volta a pendente.
      const etapas = ap.etapas.map((x) => (x.status === "gerando" ? { ...x, status: "pendente" as const } : x));
      const p = progresso(etapas);
      apostilas.update(aid, { etapas, execucao: null, status: p.feitas === p.total ? "concluida" : erroGeral ? "erro" : "pausada", atualizadoEm: nowIso() });
    }
    await Promise.all([cols.secoes.flush(), cols.versoes.flush(), apostilas.flush()]).catch(() => undefined);
    release(aid, "secoes");
    release(aid, "versoes");
    controle = null;
    pausaPedida = false;
    set({ apostilaId: null, etapaId: null, fase: "parado", detalhe: "", parcial: "", erro: erroGeral, erroApostila: erroGeral ? aid : "" });
  }
}

/** Marca etapas para gerar de novo (sem reaproveitar respostas anteriores) e começa. */
export async function regerar(aid: string, etapaIds: string[]) {
  const ap = apostila(aid);
  apostilas.update(aid, {
    etapas: ap.etapas.map((e) => (etapaIds.includes(e.id) && geraSecao(e) ? { ...e, status: "pendente", erro: "", refazer: true } : e)),
  });
  await gerar(aid);
}

/** Acrescenta materiais à apostila: análise dos novos, acréscimos às seções e assuntos novos. */
export async function incorporar(aid: string, materialIds: string[]) {
  const ap = apostila(aid);
  const novos = materialIds.filter((id) => !ap.materialIds.includes(id));
  if (!novos.length) return;
  const leituras: Etapa[] = novos
    .map((id) => materiais.get(id))
    .filter((m): m is NonNullable<typeof m> => !!m && ((m.tipo === "pdf" && m.textoStatus === "sem-texto") || (m.tipo === "imagem" && !m.textoAssetId)))
    .map((m) => ({ id: `leitura-${m.id}`, tipo: "leitura", titulo: `Leitura pela IA: ${m.titulo}`, status: "pendente", erro: "", materialIds: [m.id] }));
  const etapa: Etapa = { id: `incorporacao-${newId().slice(0, 8)}`, tipo: "incorporacao", titulo: `Incorporar ${novos.length === 1 ? "1 material novo" : `${novos.length} materiais novos`}`, status: "pendente", erro: "", materialIds: novos };
  const sem = ap.etapas.filter((e) => !leituras.some((l) => l.id === e.id));
  // Entram logo depois da teoria, antes das seções que tratam da apostila inteira.
  let fim = -1;
  sem.forEach((e, i) => (["teoria", "analise", "leitura", "incorporacao", "complemento"].includes(e.tipo) ? (fim = i) : null));
  apostilas.update(aid, {
    materialIds: [...ap.materialIds, ...novos],
    etapas: [...sem.slice(0, fim + 1), ...leituras, etapa, ...sem.slice(fim + 1)],
    atualizadoEm: nowIso(),
  });
  await gerar(aid);
}

/** Começa sem esperar; um erro ao começar aparece no painel da apostila. */
export function iniciar(aid: string, acao: () => Promise<void> = () => gerar(aid)) {
  acao().catch((e: unknown) => set({ erro: e instanceof Error ? e.message : mensagem(e), erroApostila: aid }));
}

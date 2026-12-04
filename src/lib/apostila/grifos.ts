/**
 * Grifos e busca dentro da apostila, com a CSS Custom Highlight API: o texto
 * é marcado pelo navegador, sem mexer nos elementos que o React montou.
 *
 * Cada grifo guarda o trecho, um pedaço do texto antes e depois e a posição
 * aproximada; assim ele é reencontrado mesmo se a seção for editada (se o
 * trecho sumir, o grifo continua na lista de anotações como "não encontrado").
 */
import type { Anotacao, CorGrifo } from "./types";

export const highlightsDisponiveis = () => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

/** Diagramas e botões não entram no texto grifável. */
const FORA = "[data-diagrama], [data-sem-grifo]";

type Mapa = { texto: string; nos: { no: Text; inicio: number }[] };

export function mapaDeTexto(raiz: Element): Mapa {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest(FORA) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nos: Mapa["nos"] = [];
  let texto = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    nos.push({ no: n as Text, inicio: texto.length });
    texto += (n as Text).data;
  }
  return { texto, nos };
}

/** Posição no texto da seção de um ponto (nó + deslocamento) do DOM. */
export function posicao(mapa: Mapa, no: Node, desloc: number): number | null {
  if (no.nodeType === Node.TEXT_NODE) {
    const item = mapa.nos.find((x) => x.no === no);
    return item ? item.inicio + desloc : null;
  }
  // Ponto entre elementos: usa o primeiro texto depois dele.
  const alvo = no.childNodes[desloc] ?? null;
  for (const x of mapa.nos) {
    if (!alvo) {
      if (no.contains(x.no)) continue;
      if (no.compareDocumentPosition(x.no) & Node.DOCUMENT_POSITION_FOLLOWING) return x.inicio;
    } else if (alvo === x.no || alvo.contains(x.no) || alvo.compareDocumentPosition(x.no) & Node.DOCUMENT_POSITION_FOLLOWING) return x.inicio;
  }
  return mapa.texto.length;
}

export function intervalo(mapa: Mapa, ini: number, fim: number): Range | null {
  const achar = (pos: number, fimDeNo: boolean) => {
    for (let i = 0; i < mapa.nos.length; i++) {
      const { no, inicio } = mapa.nos[i];
      const f = inicio + no.data.length;
      if (pos < f || (fimDeNo && pos === f) || (i === mapa.nos.length - 1 && pos === f)) return { no, off: pos - inicio };
    }
    return null;
  };
  const a = achar(ini, false);
  const b = achar(fim, true);
  if (!a || !b) return null;
  const r = document.createRange();
  r.setStart(a.no, a.off);
  r.setEnd(b.no, b.off);
  return r;
}

const CONTEXTO = 32;

/** Dados de um grifo novo a partir da seleção atual (ou null se não der). */
export function grifoDaSelecao(raiz: Element, range: Range): Pick<Anotacao, "citacao" | "antes" | "depois" | "inicio"> | null {
  if (!raiz.contains(range.startContainer) || !raiz.contains(range.endContainer)) return null;
  const mapa = mapaDeTexto(raiz);
  const ini = posicao(mapa, range.startContainer, range.startOffset);
  const fim = posicao(mapa, range.endContainer, range.endOffset);
  if (ini === null || fim === null || fim <= ini) return null;
  // Tira espaços nas pontas.
  let a = ini;
  let b = fim;
  while (a < b && /\s/.test(mapa.texto[a])) a++;
  while (b > a && /\s/.test(mapa.texto[b - 1])) b--;
  if (b - a < 1 || b - a > 2000) return null;
  return { citacao: mapa.texto.slice(a, b), antes: mapa.texto.slice(Math.max(0, a - CONTEXTO), a), depois: mapa.texto.slice(b, b + CONTEXTO), inicio: a };
}

/** Onde está o grifo no texto atual (a ocorrência que melhor bate com o contexto). */
export function localizar(texto: string, g: Pick<Anotacao, "citacao" | "antes" | "depois" | "inicio">): [number, number] | null {
  let melhor: { pos: number; nota: number } | null = null;
  for (let at = texto.indexOf(g.citacao); at !== -1; at = texto.indexOf(g.citacao, at + 1)) {
    let nota = 0;
    if (g.antes && texto.slice(Math.max(0, at - g.antes.length), at) === g.antes) nota += 2;
    if (g.depois && texto.slice(at + g.citacao.length, at + g.citacao.length + g.depois.length) === g.depois) nota += 2;
    nota -= Math.min(1, Math.abs(at - g.inicio) / 5000);
    if (!melhor || nota > melhor.nota) melhor = { pos: at, nota };
  }
  return melhor ? [melhor.pos, melhor.pos + g.citacao.length] : null;
}

export type GrifoNaTela = { id: string; range: Range };

/** Aplica todos os grifos; devolve onde cada um ficou (para clicar e para "ir até"). */
export function aplicarGrifos(raizes: Map<string, Element>, anotacoes: Anotacao[]): { naTela: GrifoNaTela[]; perdidos: Set<string> } {
  const naTela: GrifoNaTela[] = [];
  const perdidos = new Set<string>();
  const porCor = new Map<CorGrifo, Range[]>();
  const mapas = new Map<string, Mapa>();
  for (const g of anotacoes) {
    const raiz = raizes.get(g.secaoId);
    if (!raiz) continue;
    let mapa = mapas.get(g.secaoId);
    if (!mapa) mapas.set(g.secaoId, (mapa = mapaDeTexto(raiz)));
    const pos = localizar(mapa.texto, g);
    const r = pos && intervalo(mapa, pos[0], pos[1]);
    if (!r) {
      perdidos.add(g.id);
      continue;
    }
    naTela.push({ id: g.id, range: r });
    porCor.set(g.cor, [...(porCor.get(g.cor) ?? []), r]);
  }
  if (highlightsDisponiveis()) {
    for (const cor of ["amarelo", "rosa", "verde", "azul"] as const) {
      const rs = porCor.get(cor) ?? [];
      if (rs.length) CSS.highlights.set(`grifo-${cor}`, new Highlight(...rs));
      else CSS.highlights.delete(`grifo-${cor}`);
    }
  }
  return { naTela, perdidos };
}

export function limparGrifos() {
  if (!highlightsDisponiveis()) return;
  for (const cor of ["amarelo", "rosa", "verde", "azul"]) CSS.highlights.delete(`grifo-${cor}`);
  CSS.highlights.delete("busca-apostila");
  CSS.highlights.delete("busca-apostila-atual");
}

/** Ranges visíveis com o termo buscado (sem acentos, sem maiúsculas). */
export function buscarNaApostila(raizes: Element[], termo: string, fold: (s: string) => { folded: string; map: number[] }): Range[] {
  const t = fold(termo.trim()).folded;
  if (t.length < 2) return [];
  const out: Range[] = [];
  for (const raiz of raizes) {
    const mapa = mapaDeTexto(raiz);
    const { folded, map } = fold(mapa.texto);
    for (let at = folded.indexOf(t); at !== -1 && out.length < 500; at = folded.indexOf(t, at + t.length)) {
      const r = intervalo(mapa, map[at], map[at + t.length - 1] + 1);
      if (r && r.getClientRects().length) out.push(r);
    }
  }
  return out;
}

export function marcarBusca(ranges: Range[], atual: number) {
  if (!highlightsDisponiveis()) return;
  if (ranges.length) CSS.highlights.set("busca-apostila", new Highlight(...ranges));
  else CSS.highlights.delete("busca-apostila");
  const r = ranges[atual];
  if (r) CSS.highlights.set("busca-apostila-atual", new Highlight(r));
  else CSS.highlights.delete("busca-apostila-atual");
}

/** Rola a página até um trecho (deixando espaço para a barra superior). */
export function rolarAte(r: Range) {
  const rect = r.getBoundingClientRect();
  if (!rect.height && !rect.width) return;
  window.scrollTo({ top: window.scrollY + rect.top - 140, behavior: "smooth" });
}

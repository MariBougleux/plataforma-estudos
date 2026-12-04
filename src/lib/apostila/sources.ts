/**
 * Texto dos materiais, preparado para ser enviado à IA: cada material ganha um
 * código (M1, M2…) e cada página é marcada como [p. N] ou [slide N], para que
 * a IA cite a origem e devolva as páginas de cada assunto.
 */
import { byteLength } from "@/platform/ai";
import { materiais } from "@/lib/library/store";
import { loadExtractedText } from "@/lib/library/upload";
import { MATERIAL_KIND_LABELS, type Material } from "@/lib/library/types";

/** Quanto texto de material cabe numa chamada (o limite total é 256 KiB). */
export const ORCAMENTO_FONTES = 150_000;

export type Fonte = {
  codigo: string;
  material: Material;
  /** Nome usado nas citações [fonte: NOME, p. N]. */
  nome: string;
  rotulo: "p." | "slide" | "imagem" | "texto";
  paginas: { n: number; texto: string }[];
};

export const nomeCitacao = (m: Material) => (m.arquivoNome || m.titulo).replace(/[[\]]/g, "");

/** Carrega o texto dos materiais, na ordem dada. Materiais sem texto voltam em `semTexto`. */
export async function carregarFontes(materialIds: string[]): Promise<{ fontes: Fonte[]; semTexto: Material[] }> {
  await materiais.whenLoaded();
  const fontes: Fonte[] = [];
  const semTexto: Material[] = [];
  let i = 0;
  for (const id of materialIds) {
    const m = materiais.get(id);
    if (!m) continue;
    const codigo = `M${++i}`;
    if (m.tipo === "nota") {
      if (m.conteudo.trim()) fontes.push({ codigo, material: m, nome: nomeCitacao(m), rotulo: "texto", paginas: [{ n: 1, texto: m.conteudo }] });
      else semTexto.push(m);
      continue;
    }
    const t = await loadExtractedText(m);
    const paginas = (t?.paginas ?? []).filter((p) => p.texto.trim());
    if (!paginas.length) {
      semTexto.push(m);
      continue;
    }
    const rotulo = t?.rotulo === "Slide" ? "slide" : m.tipo === "imagem" ? "imagem" : m.tipo === "texto" ? "texto" : "p.";
    fontes.push({ codigo, material: m, nome: nomeCitacao(m), rotulo, paginas });
  }
  return { fontes, semTexto };
}

const marca = (f: Fonte, n: number) => (f.rotulo === "slide" ? `[slide ${n}]` : f.rotulo === "p." ? `[p. ${n}]` : f.paginas.length > 1 ? `[parte ${n}]` : "");

function cabecalho(f: Fonte) {
  const tipo = MATERIAL_KIND_LABELS[f.material.tipo];
  const total = f.rotulo === "slide" ? `${f.paginas.length} slides` : f.rotulo === "p." ? `${f.material.paginas || f.paginas.length} páginas` : "";
  return `=== ${f.codigo}: "${f.nome}" (${tipo}${total ? `, ${total}` : ""}) ===`;
}

/** Lista curta dos materiais (para o contexto de cada etapa). */
export function listaMateriais(fontes: Fonte[]): string {
  return fontes.map((f) => `- ${f.codigo} = "${f.nome}"${f.material.titulo !== f.nome ? ` (${f.material.titulo})` : ""}`).join("\n");
}

export type Recorte = { texto: string; bytes: number; cortado: boolean; omitidas: string[] };

/**
 * Monta o texto dos materiais dentro do orçamento. `paginasPor` limita as
 * páginas de cada material (por código); sem ele, vai tudo o que couber.
 */
export function recortar(fontes: Fonte[], orcamento = ORCAMENTO_FONTES, paginasPor?: Map<string, number[]>): Recorte {
  const partes: string[] = [];
  const omitidas: string[] = [];
  let bytes = 0;
  let cortado = false;
  for (const f of fontes) {
    const quer = paginasPor?.get(f.codigo);
    if (paginasPor && !quer) continue;
    const paginas = quer?.length ? f.paginas.filter((p) => quer.includes(p.n)) : f.paginas;
    if (!paginas.length) continue;
    const head = cabecalho(f);
    let bloco = head + "\n";
    let dentro = 0;
    for (const p of paginas) {
      const trecho = `${marca(f, p.n)}\n${p.texto.trim()}\n\n`;
      const b = byteLength(trecho);
      if (bytes + byteLength(bloco) + b > orcamento) {
        cortado = true;
        const resto = paginas.slice(paginas.indexOf(p));
        omitidas.push(`${f.codigo}: ${f.rotulo === "slide" ? "slides" : "páginas"} ${resto[0].n}–${resto[resto.length - 1].n}`);
        break;
      }
      bloco += trecho;
      dentro++;
    }
    if (dentro) {
      partes.push(bloco.trimEnd());
      bytes += byteLength(bloco);
    }
    if (cortado) {
      // Registra também os materiais seguintes que ficaram de fora.
      for (const g of fontes.slice(fontes.indexOf(f) + 1)) if (!paginasPor || paginasPor.has(g.codigo)) omitidas.push(`${g.codigo}: inteiro`);
      break;
    }
  }
  return { texto: partes.join("\n\n"), bytes, cortado, omitidas };
}

/** Divide todo o texto em blocos que cabem numa chamada cada (para a análise de materiais grandes). */
export function dividir(fontes: Fonte[], orcamento = ORCAMENTO_FONTES): string[] {
  const blocos: string[] = [];
  let atual = "";
  let atualBytes = 0;
  for (const f of fontes) {
    const head = cabecalho(f) + "\n";
    let abertoNeste = false;
    for (const p of f.paginas) {
      // Uma página enorme sozinha é cortada para caber.
      let texto = p.texto.trim();
      if (byteLength(texto) > orcamento - 2000) texto = texto.slice(0, Math.floor((orcamento - 2000) / 2)) + "\n[… página cortada por ser muito longa]";
      const trecho = `${marca(f, p.n)}\n${texto}\n\n`;
      const b = byteLength(trecho) + (abertoNeste ? 0 : byteLength(head));
      if (atualBytes + b > orcamento && atual) {
        blocos.push(atual.trimEnd());
        atual = "";
        atualBytes = 0;
        abertoNeste = false;
      }
      if (!abertoNeste) {
        atual += (atual ? "\n" : "") + head;
        atualBytes += byteLength(head);
        abertoNeste = true;
      }
      atual += trecho;
      atualBytes += byteLength(trecho);
    }
  }
  if (atual.trim()) blocos.push(atual.trimEnd());
  return blocos;
}

export const bytesTotais = (fontes: Fonte[]) => fontes.reduce((s, f) => s + f.paginas.reduce((t, p) => t + byteLength(p.texto) + 12, 0) + 80, 0);

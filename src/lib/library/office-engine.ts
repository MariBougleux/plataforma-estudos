/**
 * Extração de texto de arquivos do Word (.docx) e do PowerPoint (.pptx).
 * Esses formatos não podem ser guardados no claude.ai, então só o texto fica.
 */
import { strFromU8, unzipSync, type Unzipped } from "fflate";
import type { ExtractedText } from "./types";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";

/** Abre o .docx/.pptx (um zip) e descompacta só os arquivos pedidos. */
function openZip(data: ArrayBuffer, want: (name: string) => boolean): Unzipped {
  try {
    // Partes de texto passam de poucos MB só em arquivos estranhos: ignoradas acima de 50 MB.
    return unzipSync(new Uint8Array(data), { filter: (f) => want(f.name) && f.originalSize < 50 * 1024 * 1024 });
  } catch {
    throw new Error("Arquivo corrompido ou em formato inesperado.");
  }
}

function parseXml(text: string) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Arquivo corrompido ou em formato inesperado.");
  return doc;
}

export async function extractDocx(data: ArrayBuffer): Promise<ExtractedText> {
  const files = openZip(data, (n) => n === "word/document.xml");
  const file = files["word/document.xml"];
  if (!file) throw new Error("Não parece ser um arquivo do Word (.docx).");
  const doc = parseXml(strFromU8(file));
  const lines: string[] = [];
  for (const p of Array.from(doc.getElementsByTagNameNS(W, "p"))) {
    let line = "";
    for (const node of Array.from(p.getElementsByTagNameNS(W, "*"))) {
      if (node.localName === "t") line += node.textContent ?? "";
      else if (node.localName === "tab") line += "\t";
      else if (node.localName === "br") line += "\n";
    }
    lines.push(line);
  }
  const texto = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { versao: 1, rotulo: "Documento", paginas: [{ n: 1, texto }] };
}

function slideText(doc: Document) {
  return Array.from(doc.getElementsByTagNameNS(A, "p"))
    .map((p) =>
      Array.from(p.getElementsByTagNameNS(A, "t"))
        .map((t) => t.textContent ?? "")
        .join(""),
    )
    .filter((l) => l.trim())
    .join("\n");
}

export async function extractPptx(data: ArrayBuffer): Promise<ExtractedText> {
  const files = openZip(data, (n) => /^ppt\/(slides|notesSlides)\/(_rels\/)?[^/]+\.xml(\.rels)?$/.test(n));
  const read = (name: string) => (files[name] ? strFromU8(files[name]) : null);
  const slides = Object.keys(files)
    .map((name) => ({ name, n: Number(/^ppt\/slides\/slide(\d+)\.xml$/.exec(name)?.[1]) }))
    .filter((s) => Number.isFinite(s.n) && s.n > 0)
    .sort((a, b) => a.n - b.n);
  if (!slides.length) throw new Error("Não parece ser um arquivo do PowerPoint (.pptx).");
  const paginas: ExtractedText["paginas"] = [];
  for (const [i, s] of slides.entries()) {
    let texto = slideText(parseXml(read(s.name)!));
    // Notas do apresentador, quando houver.
    const rels = read(`ppt/slides/_rels/slide${s.n}.xml.rels`);
    if (rels) {
      const target = /Type="[^"]*\/notesSlide"[^>]*Target="\.\.\/notesSlides\/([^"]+)"|Target="\.\.\/notesSlides\/([^"]+)"[^>]*Type="[^"]*\/notesSlide"/.exec(
        rels,
      );
      const notesName = target?.[1] ?? target?.[2];
      const notes = notesName ? read(`ppt/notesSlides/${notesName}`) : null;
      if (notes) {
        const noteText = slideText(parseXml(notes))
          .split("\n")
          .filter((l) => !/^\d+$/.test(l.trim())) // remove o número do slide
          .join("\n");
        if (noteText.trim()) texto += `\n\nNotas do apresentador:\n${noteText}`;
      }
    }
    paginas.push({ n: i + 1, texto: texto.trim() });
  }
  return { versao: 1, rotulo: "Slide", paginas };
}

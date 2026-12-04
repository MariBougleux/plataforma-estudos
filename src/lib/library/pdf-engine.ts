/**
 * Motor de PDF (pdf.js). Carregado só quando necessário, como arquivo
 * separado da plataforma; o "worker" roda em segundo plano.
 */
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { ExtractedText } from "./types";

GlobalWorkerOptions.workerSrc = workerUrl;

// Fontes padrão, decodificadores de imagem e perfis de cor, publicados em /pdfjs.
const RESOURCES = import.meta.env.DEV ? "/node_modules/pdfjs-dist/" : new URL("pdfjs/", document.baseURI).href;

export type { PDFDocumentProxy };

export type OpenedPdf = { doc: PDFDocumentProxy; close: () => void };

export async function openPdf(data: ArrayBuffer): Promise<OpenedPdf> {
  const task = getDocument({
    data,
    wasmUrl: `${RESOURCES}wasm/`,
    standardFontDataUrl: `${RESOURCES}standard_fonts/`,
  });
  const doc = await task.promise;
  return { doc, close: () => void task.destroy() };
}

export async function extractPdfText(data: ArrayBuffer, onProgress?: (page: number, total: number) => void): Promise<ExtractedText & { numPages: number }> {
  const { doc, close } = await openPdf(data);
  const paginas: ExtractedText["paginas"] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let texto = "";
      for (const item of content.items) {
        if ("str" in item) texto += item.str + (item.hasEOL ? "\n" : "");
      }
      paginas.push({ n, texto: texto.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() });
      page.cleanup();
      onProgress?.(n, doc.numPages);
    }
    return { versao: 1, rotulo: "Página", paginas, numPages: doc.numPages };
  } finally {
    close();
  }
}

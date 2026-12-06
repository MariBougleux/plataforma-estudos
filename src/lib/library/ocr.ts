/**
 * Leitura pela IA de PDFs escaneados (páginas sem texto) e de imagens.
 *
 * As páginas são desenhadas como imagens neste navegador (pdf.js) e enviadas
 * ao Claude em lotes; a transcrição de cada lote é salva assim que chega, como
 * o texto do material. Se parar no meio, continua das páginas que faltam.
 */
import { aiLimits, ask, askJson, type ModelTier } from "@/platform/ai";
import { preferencesStore } from "@/lib/preferences/store";
import { deleteAsset, fetchAsset, uploadAsset } from "@/platform/assets";
import { nowIso } from "@/lib/data/ids";
import { materiais } from "./store";
import { loadExtractedText } from "./upload";
import type { ExtractedText, Material } from "./types";

/** Uma página com menos que isso de texto é tratada como imagem. */
const MIN_CHARS = 40;
/** O claude.ai reduz as imagens para cerca de 1,2 megapixel; desenhar maior só gasta envio. */
const PIXELS = 1_250_000;
const MAX_LOTE = 6;

export type OcrProgress = { feitas: number; total: number; mensagem: string };

/** Curso do perfil, para a transcrição reconhecer os termos da área. */
const cursoTxt = () => (preferencesStore.get().course.trim() ? ` (curso: ${preferencesStore.get().course.trim()})` : "");
const PROMPT_PAGINAS = (nome: string, ns: number[]) => `Você recebeu ${ns.length} imagem(ns): as páginas ${ns.join(", ")} (nesta ordem) do material "${nome}", de um curso universitário${cursoTxt()}.
Transcreva fielmente o texto de cada página, na ordem de leitura:
- tabelas como tabelas em Markdown;
- figuras, esquemas, gráficos e fluxogramas: descreva entre colchetes, ex.: [Figura: fluxograma do atendimento… com as etapas …], incluindo os textos que aparecem neles;
- trechos ilegíveis: escreva [ilegível]; página em branco: texto vazio;
- não resuma, não corrija, não complete e não acrescente nada que não esteja na imagem.
Se houver dados que identifiquem pacientes reais (nome completo, prontuário, documento), substitua por [dado omitido].
Responda APENAS com JSON: { "paginas": [{ "n": NÚMERO DA PÁGINA, "texto": "…" }] }`;

const PROMPT_IMAGEM = (nome: string) => `Esta imagem ("${nome}") é um material de estudo universitário${cursoTxt()}.
Transcreva fielmente todo o texto dela; tabelas como tabelas em Markdown; figuras, esquemas e fluxogramas descritos entre colchetes, incluindo os textos que aparecem neles. Trechos ilegíveis: [ilegível]. Não resuma nem acrescente nada. Se houver dados que identifiquem pacientes reais, substitua por [dado omitido].
Responda só com a transcrição, sem comentários.`;

async function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem da página."))), "image/jpeg", quality));
}

async function salvar(m: Material, texto: ExtractedText, completo: boolean, origem: Material["textoOrigem"]) {
  const json = new Blob([JSON.stringify(texto)], { type: "application/json" });
  const up = await uploadAsset(json, "application/json");
  const old = materiais.get(m.id)?.textoAssetId;
  materiais.update(m.id, {
    textoAssetId: up.id,
    textoStatus: completo ? "ok" : materiais.get(m.id)?.textoStatus === "ok" ? "ok" : "sem-texto",
    textoCaracteres: texto.paginas.reduce((s, p) => s + p.texto.length, 0),
    textoOrigem: origem,
    iaPaginas: texto.ia?.lidas.length ?? 0,
    atualizadoEm: nowIso(),
  });
  // Apaga o arquivo anterior só depois de o material novo estar gravado.
  await materiais.flush();
  if (old && old !== up.id) void deleteAsset(old);
}

/** Lê com a IA as páginas sem texto de um PDF (ou uma imagem). */
export async function lerComIa(m: Material, o: { tier: ModelTier; signal?: AbortSignal; onProgress?: (p: OcrProgress) => void }): Promise<void> {
  const limits = await aiLimits();
  if (!limits?.images || limits.images.maxCount < 1) throw { code: "images_unavailable", message: "" };
  if (!m.assetId) throw new Error("O arquivo original deste material não está guardado.");
  if (m.tipo === "imagem") return lerImagem(m, o, limits.images.mediaTypes);
  if (m.tipo !== "pdf") throw new Error("Só PDFs e imagens podem ser lidos pela IA.");

  const porLote = Math.max(1, Math.min(MAX_LOTE, limits.images.maxCount));
  const maxBytes = limits.images.maxInputBytes || 5 * 1024 * 1024;
  o.onProgress?.({ feitas: 0, total: 0, mensagem: "Abrindo o PDF…" });
  const anterior = await loadExtractedText(m);
  const buf = await (await fetchAsset(m.assetId)).arrayBuffer();
  const { openPdf } = await import("./pdf-engine");
  const { doc, close } = await openPdf(buf);
  try {
    const total = doc.numPages;
    const paginas = new Map<number, string>((anterior?.paginas ?? []).map((p) => [p.n, p.texto]));
    const lidas = new Set(anterior?.ia?.lidas ?? []);
    const falta: number[] = [];
    for (let n = 1; n <= total; n++) if (!lidas.has(n) && (paginas.get(n) ?? "").trim().length < MIN_CHARS) falta.push(n);
    const alvo = falta.length + lidas.size;
    const tinhaTexto = [...paginas.entries()].some(([n, t]) => !lidas.has(n) && t.trim().length >= MIN_CHARS);
    const origem: Material["textoOrigem"] = tinhaTexto ? "misto" : "ia";
    const montar = (): ExtractedText => ({
      versao: 1,
      rotulo: "Página",
      paginas: Array.from({ length: total }, (_, i) => ({ n: i + 1, texto: paginas.get(i + 1) ?? "" })),
      ia: { lidas: [...lidas].sort((a, b) => a - b) },
    });
    if (!falta.length) {
      if (m.textoStatus !== "ok") await salvar(m, montar(), true, origem);
      return;
    }
    while (falta.length) {
      if (o.signal?.aborted) throw { code: "cancelled", message: "" };
      // Desenha as páginas do lote.
      const lote: number[] = [];
      const imagens: Blob[] = [];
      let bytes = 0;
      while (falta.length && lote.length < porLote) {
        const n = falta[0];
        o.onProgress?.({ feitas: lidas.size, total: alvo, mensagem: `Preparando a página ${n} de ${total}…` });
        const page = await doc.getPage(n);
        const v1 = page.getViewport({ scale: 1 });
        const scale = Math.min(4, Math.sqrt(PIXELS / (v1.width * v1.height)));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, viewport }).promise;
        page.cleanup();
        const jpeg = await canvasToJpeg(canvas);
        canvas.width = canvas.height = 0;
        if (lote.length && bytes + jpeg.size > maxBytes) break;
        lote.push(n);
        imagens.push(jpeg);
        bytes += jpeg.size;
        falta.shift();
      }
      o.onProgress?.({ feitas: lidas.size, total: alvo, mensagem: `Lendo ${lote.length > 1 ? `as páginas ${lote[0]} a ${lote[lote.length - 1]}` : `a página ${lote[0]}`} com a IA…` });
      const r = await askJson<{ paginas?: { n?: unknown; texto?: unknown }[] }>(PROMPT_PAGINAS(m.arquivoNome || m.titulo, lote), {
        tier: o.tier,
        images: imagens,
        signal: o.signal,
      });
      const vindas = Array.isArray(r?.paginas) ? r.paginas : [];
      lote.forEach((n, i) => {
        // Usa o número devolvido; se vier faltando, a posição na ordem enviada.
        const item = vindas.find((p) => p?.n === n) ?? (vindas.length === lote.length ? vindas[i] : undefined);
        const texto = typeof item?.texto === "string" ? item.texto.trim() : "";
        paginas.set(n, texto || "[A IA não devolveu texto para esta página.]");
        lidas.add(n);
      });
      o.onProgress?.({ feitas: lidas.size, total: alvo, mensagem: "Salvando o que foi lido…" });
      await salvar(m, montar(), falta.length === 0, origem);
    }
  } finally {
    close();
  }
}

async function lerImagem(m: Material, o: { tier: ModelTier; signal?: AbortSignal; onProgress?: (p: OcrProgress) => void }, tipos: string[]) {
  o.onProgress?.({ feitas: 0, total: 1, mensagem: "Preparando a imagem…" });
  let blob = await (await fetchAsset(m.assetId)).blob();
  if (!tipos.includes(blob.type) || blob.size > 4 * 1024 * 1024) {
    // Converte para JPEG (formato aceito, tamanho menor).
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, Math.sqrt(PIXELS / (bmp.width * bmp.height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    blob = await canvasToJpeg(canvas);
  }
  o.onProgress?.({ feitas: 0, total: 1, mensagem: "Lendo a imagem com a IA…" });
  const r = await ask(PROMPT_IMAGEM(m.arquivoNome || m.titulo), { tier: o.tier, images: [blob], signal: o.signal });
  await salvar(m, { versao: 1, rotulo: "Imagem", paginas: [{ n: 1, texto: r.text.trim() }], ia: { lidas: [1] } }, true, "ia");
  o.onProgress?.({ feitas: 1, total: 1, mensagem: "Pronto." });
}

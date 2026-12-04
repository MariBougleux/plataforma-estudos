/**
 * Envio de materiais: guarda o arquivo original (quando o claude.ai aceita o
 * formato), cria o registro na biblioteca e extrai o texto para a busca.
 * Cada passo é salvo assim que termina: se algo falhar no meio, o que já foi
 * feito fica guardado e a extração pode ser refeita depois.
 */
import { assetUrl, deleteAsset, fetchAsset, MAX_ASSET_BYTES, uploadAsset } from "@/platform/assets";
import { nowIso } from "@/lib/data/ids";
import { materiais } from "./store";
import type { ExtractedText, Material, MaterialKind, TextStatus } from "./types";

type Plan =
  | { ok: true; tipo: MaterialKind; storeAs: string | null; extract: "pdf" | "docx" | "pptx" | "texto" | null; note?: string }
  | { ok: false; reason: string };

const IMAGE: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };
const TEXT: Record<string, string> = { txt: "text/plain", md: "text/markdown", markdown: "text/markdown", csv: "text/csv", json: "application/json" };

export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.svg,.mp4,.webm,.txt,.md,.markdown,.csv,.json,.docx,.pptx";

export function planFor(file: File): Plan {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.size === 0) return { ok: false, reason: "Arquivo vazio." };
  const tooBig = (limit = MAX_ASSET_BYTES) => file.size > limit;
  if (ext === "pdf") return tooBig() ? { ok: false, reason: "PDF maior que 20 MB: divida o arquivo em partes." } : { ok: true, tipo: "pdf", storeAs: "application/pdf", extract: "pdf" };
  if (IMAGE[ext]) {
    if (tooBig(ext === "svg" ? 2 * 1024 * 1024 : MAX_ASSET_BYTES)) return { ok: false, reason: `Imagem maior que ${ext === "svg" ? 2 : 20} MB.` };
    return { ok: true, tipo: "imagem", storeAs: IMAGE[ext], extract: null };
  }
  if (ext === "mp4" || ext === "webm") return tooBig() ? { ok: false, reason: "Vídeo maior que 20 MB." } : { ok: true, tipo: "video", storeAs: `video/${ext}`, extract: null };
  if (TEXT[ext]) return tooBig() ? { ok: false, reason: "Arquivo maior que 20 MB." } : { ok: true, tipo: "texto", storeAs: TEXT[ext], extract: "texto" };
  if (ext === "docx")
    return { ok: true, tipo: "documento", storeAs: null, extract: "docx", note: "O claude.ai não guarda arquivos do Word: só o texto fica salvo. Para manter o arquivo, exporte como PDF." };
  if (ext === "pptx")
    return { ok: true, tipo: "slides", storeAs: null, extract: "pptx", note: "O claude.ai não guarda arquivos do PowerPoint: só o texto dos slides fica salvo. Para manter os slides, exporte como PDF." };
  if (["doc", "ppt", "xls", "xlsx", "odt", "odp", "ods", "rtf", "pages", "key"].includes(ext))
    return { ok: false, reason: "Formato não aceito. Exporte como PDF (ou salve como .docx/.pptx para guardar só o texto)." };
  if (["heic", "heif", "avif", "tif", "tiff", "bmp"].includes(ext)) return { ok: false, reason: "Formato de imagem não aceito. Converta para JPG ou PNG." };
  return { ok: false, reason: "Formato não aceito." };
}

/** Lê texto como UTF-8 (ou, se falhar, como Windows-1252, comum em arquivos antigos). */
async function readTextFile(file: Blob) {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

async function extract(kind: "pdf" | "docx" | "pptx" | "texto", file: Blob, onProgress?: (msg: string) => void): Promise<ExtractedText & { numPages?: number }> {
  if (kind === "texto") return { versao: 1, rotulo: "Texto", paginas: [{ n: 1, texto: (await readTextFile(file)).trim() }] };
  const buf = await file.arrayBuffer();
  if (kind === "pdf") {
    const { extractPdfText } = await import("./pdf-engine");
    return extractPdfText(buf, (p, t) => onProgress?.(`Lendo o texto: página ${p} de ${t}`));
  }
  const office = await import("./office-engine");
  return kind === "docx" ? office.extractDocx(buf) : office.extractPptx(buf);
}

function textStatusFor(t: ExtractedText & { numPages?: number }): { status: TextStatus; chars: number } {
  const chars = t.paginas.reduce((s, p) => s + p.texto.length, 0);
  // Menos de ~20 caracteres por página: provavelmente escaneado (imagem).
  const pages = t.numPages ?? t.paginas.length;
  return { status: chars < Math.max(20, pages * 20) ? "sem-texto" : "ok", chars };
}

async function saveExtraction(id: string, t: ExtractedText & { numPages?: number }) {
  const { status, chars } = textStatusFor(t);
  const { numPages, ...body } = t;
  const json = new Blob([JSON.stringify(body)], { type: "application/json" });
  const up = status === "sem-texto" && chars === 0 ? null : await uploadAsset(json, "application/json");
  const old = materiais.get(id)?.textoAssetId;
  materiais.update(id, {
    textoAssetId: up?.id ?? "",
    textoStatus: status,
    textoCaracteres: chars,
    paginas: numPages ?? (t.rotulo === "Slide" ? t.paginas.length : 0),
    textoOrigem: "arquivo",
    iaPaginas: 0,
    atualizadoEm: nowIso(),
  });
  // Apaga o arquivo anterior só depois de o material novo estar gravado.
  await materiais.flush();
  if (old && old !== up?.id) void deleteAsset(old);
}

/** "insuficiencia-cardiaca_v2.pdf" → "Insuficiencia cardiaca v2". */
export function titleFromFileName(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!base) return name;
  return base === base.toLowerCase() ? base[0].toUpperCase() + base.slice(1) : base;
}

export type UploadPreset = { disciplinaId?: string; aulaId?: string; etiquetas?: string[] };

/** Envia um arquivo e devolve o id do material criado. */
export async function uploadMaterial(file: File, preset: UploadPreset, onStep: (msg: string) => void): Promise<string> {
  const plan = planFor(file);
  if (!plan.ok) throw new Error(plan.reason);
  let blob: Blob = file;
  if (plan.tipo === "texto") {
    // Regrava como UTF-8 (o claude.ai só aceita texto em UTF-8).
    blob = new Blob([await readTextFile(file)], { type: plan.storeAs ?? "text/plain" });
  }
  let assetId = "";
  if (plan.storeAs) {
    onStep("Enviando o arquivo…");
    assetId = (await uploadAsset(blob, plan.storeAs)).id;
  }
  const now = nowIso();
  const titulo = titleFromFileName(file.name);
  const id = materiais.add({
    titulo,
    tipo: plan.tipo,
    assetId,
    arquivoNome: file.name,
    contentType: plan.storeAs ?? file.type,
    tamanho: file.size,
    textoAssetId: "",
    textoStatus: plan.extract ? "pendente" : "nao-se-aplica",
    textoCaracteres: 0,
    textoOrigem: "arquivo",
    iaPaginas: 0,
    paginas: 0,
    url: "",
    conteudo: "",
    descricao: "",
    etiquetas: preset.etiquetas ?? [],
    disciplinaId: preset.disciplinaId ?? "",
    aulaId: preset.aulaId ?? "",
    favorito: false,
    ultimoAcesso: "",
    criadoEm: now,
    atualizadoEm: now,
  } satisfies Omit<Material, "id">);
  if (plan.extract) {
    onStep("Extraindo o texto…");
    try {
      await saveExtraction(id, await extract(plan.extract, blob, onStep));
    } catch (e) {
      materiais.update(id, { textoStatus: "erro", atualizadoEm: nowIso() });
      if (!assetId) {
        // Word/PowerPoint sem texto extraído: nada foi guardado, então desfaz.
        materiais.remove(id);
        throw new Error(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
      }
    }
  }
  return id;
}

/** Refaz a extração de texto a partir do arquivo guardado. */
export async function retryExtraction(m: Material, onStep: (msg: string) => void = () => {}) {
  if (!m.assetId) throw new Error("O arquivo original não foi guardado.");
  const kind = m.tipo === "pdf" ? "pdf" : m.tipo === "texto" ? "texto" : null;
  if (!kind) throw new Error("Este tipo de material não tem texto para extrair.");
  materiais.update(m.id, { textoStatus: "pendente" });
  try {
    const blob = await (await fetchAsset(m.assetId)).blob();
    await saveExtraction(m.id, await extract(kind, blob, onStep));
  } catch (e) {
    materiais.update(m.id, { textoStatus: "erro" });
    throw e;
  }
}

/** Apaga o material e os arquivos ligados a ele. */
export async function deleteMaterial(m: Material) {
  materiais.remove(m.id);
  await Promise.all([deleteAsset(m.assetId), deleteAsset(m.textoAssetId)]);
}

// ---- Texto extraído (para busca e visualização) ----

const textCache = new Map<string, Promise<ExtractedText | null>>();

export function loadExtractedText(m: Pick<Material, "textoAssetId">): Promise<ExtractedText | null> {
  if (!m.textoAssetId) return Promise.resolve(null);
  if (!textCache.has(m.textoAssetId)) {
    textCache.set(
      m.textoAssetId,
      fetchAsset(m.textoAssetId)
        .then((r) => r.json() as Promise<Partial<ExtractedText> | null>)
        .then((t): ExtractedText | null =>
          Array.isArray(t?.paginas)
            ? {
                versao: 1,
                rotulo: typeof t.rotulo === "string" ? t.rotulo : "Página",
                paginas: t.paginas
                  .filter((p) => p && typeof p.texto === "string")
                  .map((p, i) => ({ n: Number.isInteger(p.n) ? p.n : i + 1, texto: p.texto })),
                ...(Array.isArray(t.ia?.lidas) ? { ia: { lidas: t.ia.lidas.filter((n) => Number.isInteger(n)) } } : {}),
              }
            : null,
        )
        .catch(() => {
          textCache.delete(m.textoAssetId);
          return null;
        }),
    );
  }
  return textCache.get(m.textoAssetId)!;
}

export { assetUrl };

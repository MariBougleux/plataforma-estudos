/**
 * Imagens dos cartões: reduzidas na própria página (até 1600 px no lado maior)
 * antes de ir para os arquivos da plataforma, para ocupar pouco espaço.
 */
import { uploadAsset } from "@/platform/assets";

export const ACEITA_IMAGEM = ".png,.jpg,.jpeg,.webp,.gif";
const TIPOS = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const LADO_MAXIMO = 1600;
const MANTER_ATE_BYTES = 350 * 1024;

export async function prepararImagem(file: File): Promise<Blob> {
  if (!TIPOS.has(file.type)) throw new Error("Use uma imagem PNG, JPG, WebP ou GIF.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Imagem maior que 20 MB.");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Não foi possível abrir esta imagem.");
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bmp.width, bmp.height));
  // Pequena e já no tamanho certo: vai como está (mantém transparência e qualidade).
  if (escala === 1 && file.size <= MANTER_ATE_BYTES) {
    bmp.close();
    return file;
  }
  const w = Math.max(1, Math.round(bmp.width * escala));
  const h = Math.max(1, Math.round(bmp.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível preparar a imagem.");
  ctx.fillStyle = "#ffffff"; // fundo branco no lugar da transparência
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("Não foi possível preparar a imagem.");
  return blob;
}

/** Prepara e envia; devolve o id do arquivo. */
export async function enviarImagem(file: File): Promise<string> {
  const blob = await prepararImagem(file);
  const up = await uploadAsset(blob, blob.type || "image/jpeg");
  return up.id;
}

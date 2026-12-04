import { capability } from "./claude";

export type SaveResult = { ok: true } | { ok: false; message: string };

/**
 * Baixa um arquivo pelo recurso de downloads do claude.ai (o claude.ai
 * mostra uma confirmação). Downloads iniciados pela própria página são
 * bloqueados no claude.ai, por isso não há alternativa direta.
 */
export async function saveFile(filename: string, data: string | Blob): Promise<SaveResult> {
  const downloads = await capability("downloads");
  if (!downloads)
    return { ok: false, message: "Downloads só funcionam com a plataforma aberta pelo claude.ai." };
  try {
    await downloads.save({ filename, data });
    return { ok: true };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "cancelled" || code === "denied") return { ok: false, message: "Download cancelado." };
    return { ok: false, message: "Não foi possível baixar o arquivo agora." };
  }
}

/**
 * Arquivos enviados (recurso "assets" do claude.ai): até 20 MB cada.
 * O id fica guardado no banco; o arquivo é servido em /_blob/<id>.
 */
import { capability } from "./claude";

export type AssetsCap = {
  upload(blob: Blob, options?: { type?: string }): Promise<{ id: string; url: string; sizeBytes: number; contentType: string }>;
  list(): Promise<{ assets: { id: string; sizeBytes: number }[]; usage: { files: number; bytes: number; maxFiles: number; maxBytes: number } }>;
  delete(ref: string): Promise<{ deleted: boolean }>;
};

export const MAX_ASSET_BYTES = 20 * 1024 * 1024;

declare global {
  interface Window {
    /** Só nos testes locais: endereço dos arquivos simulados. */
    __devAssetUrl?: (id: string) => string | undefined;
  }
}

export function getAssets(): Promise<AssetsCap | null> {
  return capability("assets") as Promise<AssetsCap | null>;
}

/** Endereço para exibir ou baixar um arquivo guardado. */
export function assetUrl(id: string) {
  return window.__devAssetUrl?.(id) ?? `/_blob/${id}`;
}

export function assetErrorMessage(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case "too_large":
      return "Arquivo maior que 20 MB. Divida o PDF ou comprima o arquivo.";
    case "unsupported_type":
      return "Este tipo de arquivo não pode ser guardado.";
    case "quota_or_state":
      return "O espaço de armazenamento da plataforma está cheio. Exclua materiais que não usa mais.";
    case "rate_limited":
      return "Muitos envios seguidos. Aguarde um pouco e tente de novo.";
    case "upstream_auth":
      return "Sua sessão no claude.ai expirou. Recarregue a página.";
    case "not_granted":
    case "capability_disabled":
    case "capability_removed":
      return "O envio de arquivos não está disponível nesta visualização.";
    default:
      return "Não foi possível enviar o arquivo agora. Tente de novo em instantes.";
  }
}

/** Envia um arquivo (tenta de novo uma vez em falha passageira). */
export async function uploadAsset(blob: Blob, type: string) {
  const assets = await getAssets();
  if (!assets) throw new Error("O envio de arquivos só funciona com a plataforma aberta pelo claude.ai.");
  try {
    return await assets.upload(blob, { type });
  } catch (e) {
    if ((e as { code?: string })?.code === "store_unavailable") {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        return await assets.upload(blob, { type });
      } catch (e2) {
        throw new Error(assetErrorMessage(e2));
      }
    }
    throw new Error(assetErrorMessage(e));
  }
}

export async function deleteAsset(id: string) {
  if (!id) return;
  const assets = await getAssets();
  await assets?.delete(id).catch(() => undefined);
}

/** Lê um arquivo guardado. */
export async function fetchAsset(id: string): Promise<Response> {
  const res = await fetch(assetUrl(id));
  if (!res.ok) throw new Error(`Arquivo indisponível (${res.status}).`);
  return res;
}

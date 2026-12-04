/** Biblioteca: data/users/<id>/bib/materiais. Arquivos ficam no recurso de arquivos do claude.ai. */
import { createCollection } from "@/lib/data/collection";
import { bool, idStr, num, oneOf, str, strList } from "@/lib/data/sanitize";
import { nowIso } from "@/lib/data/ids";
import { MATERIAL_KINDS, MAX_NOTE_CHARS, TEXT_STATUS, type Material } from "./types";

const assetId = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : "");
const httpsUrl = (v: unknown) => (typeof v === "string" && /^https?:\/\/\S+$/i.test(v) ? v.slice(0, 2000) : "");

export const materiais = createCollection<Material>({
  group: "bib",
  name: "materiais",
  compare: (a, b) => b.criadoEm.localeCompare(a.criadoEm),
  sanitize: (id, r) => ({
    id,
    titulo: str(r.titulo, 200) || "Sem título",
    tipo: oneOf(r.tipo, MATERIAL_KINDS, "nota"),
    assetId: assetId(r.assetId),
    arquivoNome: str(r.arquivoNome, 255),
    contentType: str(r.contentType, 100),
    tamanho: num(r.tamanho),
    textoAssetId: assetId(r.textoAssetId),
    textoStatus: oneOf(r.textoStatus, TEXT_STATUS, "nao-se-aplica"),
    textoCaracteres: num(r.textoCaracteres),
    textoOrigem: oneOf(r.textoOrigem, ["arquivo", "ia", "misto"] as const, "arquivo"),
    iaPaginas: num(r.iaPaginas),
    paginas: num(r.paginas),
    url: httpsUrl(r.url),
    conteudo: str(r.conteudo, MAX_NOTE_CHARS),
    descricao: str(r.descricao, 4000),
    etiquetas: strList(r.etiquetas, 30, 40),
    disciplinaId: idStr(r.disciplinaId),
    aulaId: idStr(r.aulaId),
    favorito: bool(r.favorito),
    ultimoAcesso: str(r.ultimoAcesso, 40),
    criadoEm: str(r.criadoEm, 40) || nowIso(),
    atualizadoEm: str(r.atualizadoEm, 40) || nowIso(),
  }),
});

/** Etiquetas digitadas como "uti, sinais vitais" → lista sem repetição. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[,;\n]/)) {
    const t = raw.trim().replace(/\s+/g, " ").slice(0, 40);
    const k = t.toLocaleLowerCase("pt-BR");
    if (t && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  }
  return out.slice(0, 30);
}

export function formatBytes(n: number) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} GB`;
}

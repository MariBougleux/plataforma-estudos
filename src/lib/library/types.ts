export const MATERIAL_KINDS = ["pdf", "imagem", "video", "texto", "documento", "slides", "link", "nota"] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export const MATERIAL_KIND_LABELS: Record<MaterialKind, string> = {
  pdf: "PDF",
  imagem: "Imagem",
  video: "Vídeo",
  texto: "Texto",
  documento: "Documento (Word)",
  slides: "Slides (PowerPoint)",
  link: "Link",
  nota: "Anotação",
};

/** Situação do texto extraído do arquivo (usado na busca e, na Fase 4, pela IA). */
export const TEXT_STATUS = ["ok", "sem-texto", "erro", "pendente", "nao-se-aplica"] as const;
export type TextStatus = (typeof TEXT_STATUS)[number];

export type Material = {
  id: string;
  titulo: string;
  tipo: MaterialKind;
  /** Arquivo original guardado (id do recurso de arquivos do claude.ai). */
  assetId: string;
  arquivoNome: string;
  contentType: string;
  tamanho: number;
  /** Texto extraído, guardado como arquivo JSON. */
  textoAssetId: string;
  textoStatus: TextStatus;
  textoCaracteres: number;
  /** De onde veio o texto: do próprio arquivo, da leitura pela IA, ou dos dois. */
  textoOrigem: "arquivo" | "ia" | "misto";
  /** Páginas (ou imagens) já transcritas pela IA. */
  iaPaginas: number;
  paginas: number;
  url: string;
  /** Conteúdo de uma anotação. */
  conteudo: string;
  descricao: string;
  etiquetas: string[];
  disciplinaId: string;
  aulaId: string;
  favorito: boolean;
  ultimoAcesso: string;
  criadoEm: string;
  atualizadoEm: string;
};

/** Formato do arquivo de texto extraído. */
export type ExtractedText = {
  versao: 1;
  /** "Página" ou "Slide". */
  rotulo: string;
  paginas: { n: number; texto: string }[];
  /** Páginas transcritas pela IA (leitura de escaneados), para continuar de onde parou. */
  ia?: { lidas: number[] };
};

/** Limite de caracteres de uma anotação (o banco aceita até 256 KiB por documento). */
export const MAX_NOTE_CHARS = 100_000;

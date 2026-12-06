/**
 * Apostilas geradas pela IA a partir dos materiais da biblioteca.
 *
 * Banco (espaço privado da pessoa):
 *   ia/apostilas/<id>                   → Apostila (plano, etapas, progresso)
 *   ia/apostilas/<id>/secoes/<etapaId>  → Secao (texto gerado de cada etapa)
 *   ia/apostilas/<id>/anotacoes/<id>    → Anotacao (grifos e notas)
 *   ia/apostilas/<id>/versoes/<id>      → VersaoSecao (texto anterior a cada edição)
 */

// ---- Tipos de conteúdo que a pessoa escolhe ----

export const CONTEUDOS = [
  { id: "teoria", rotulo: "Desenvolvimento teórico", detalhe: "Assunto por assunto, com avaliação, diagnóstico e conduta da área, medicamentos (quando houver) e protocolos", itens: "2 a 5", grupo: "estudo" },
  { id: "tabelas", rotulo: "Tabelas comparativas", detalhe: "O que costuma confundir nas provas", itens: "6", grupo: "estudo" },
  { id: "casos", rotulo: "Casos clínicos comentados", detalhe: "Raciocínio clínico passo a passo (casos fictícios)", itens: "7", grupo: "estudo" },
  { id: "estrategia", rotulo: "Estratégia para provas", detalhe: "Prioridades, pegadinhas e erros comuns", itens: "8", grupo: "estudo" },
  { id: "atualizacao", rotulo: "Atualização científica", detalhe: "Conteúdo complementar, sem acesso à internet: tudo sinalizado para conferir", itens: "9", grupo: "estudo" },
  { id: "revisao", rotulo: "Revisão final", detalhe: "Quadro de revisão rápida", itens: "10", grupo: "estudo" },
  { id: "objetivas", rotulo: "20 questões de múltipla escolha", detalhe: "A a D, dificuldade progressiva", itens: "11 e 14", grupo: "questoes" },
  { id: "discursivas", rotulo: "5 questões discursivas", detalhe: "Com resposta-modelo no gabarito", itens: "12 e 14", grupo: "questoes" },
  { id: "casos-avaliativos", rotulo: "5 casos clínicos avaliativos", detalhe: "Com resolução no gabarito", itens: "13 e 14", grupo: "questoes" },
  { id: "resumo", rotulo: "Resumo rápido", detalhe: "Uma página com o essencial", itens: "", grupo: "extras" },
  { id: "mapa", rotulo: "Mapa mental", detalhe: "Diagrama dos assuntos", itens: "", grupo: "extras" },
  { id: "fluxogramas", rotulo: "Fluxogramas", detalhe: "Protocolos e condutas em diagrama", itens: "", grupo: "extras" },
  { id: "flashcards", rotulo: "Flashcards", detalhe: "Perguntas e respostas para revisar", itens: "", grupo: "extras" },
  { id: "vespera", rotulo: "Revisão de véspera", detalhe: "O que reler na noite antes da prova", itens: "", grupo: "extras" },
  { id: "checklist", rotulo: "Checklist de estudo", detalhe: "Lista para marcar o que já domina", itens: "", grupo: "extras" },
] as const;
export type Conteudo = (typeof CONTEUDOS)[number]["id"];
export const CONTEUDO_IDS = CONTEUDOS.map((c) => c.id) as Conteudo[];
export const CONTEUDO_GRUPOS = { estudo: "Estudo dirigido", questoes: "Questões e gabarito comentado", extras: "Materiais extras" } as const;
/** Seleção inicial: o estudo dirigido completo (itens 1 a 14). */
export const CONTEUDOS_PADRAO: Conteudo[] = CONTEUDOS.filter((c) => c.grupo !== "extras").map((c) => c.id);

// ---- Etapas ----

export const TIPOS_ETAPA = [
  "leitura", // leitura de páginas escaneadas/imagens pela IA
  "analise",
  "teoria",
  "tabelas",
  "casos",
  "estrategia",
  "atualizacao",
  "revisao",
  "objetivas",
  "discursivas",
  "casos-avaliativos",
  "resumo",
  "mapa",
  "fluxogramas",
  "flashcards",
  "vespera",
  "checklist",
  "incorporacao", // análise de materiais novos
  "complemento", // acréscimo a uma seção existente
] as const;
export type TipoEtapa = (typeof TIPOS_ETAPA)[number];

export const STATUS_ETAPA = ["pendente", "gerando", "feita", "erro"] as const;
export type StatusEtapa = (typeof STATUS_ETAPA)[number];

export type FonteAssunto = { materialId: string; paginas: number[] };

export type Assunto = {
  titulo: string;
  descricao: string;
  prioridade: "alta" | "media" | "baixa";
  fontes: FonteAssunto[];
};

export type Etapa = {
  id: string;
  tipo: TipoEtapa;
  titulo: string;
  status: StatusEtapa;
  erro: string;
  /** Teoria e complemento: o assunto tratado. */
  assunto?: Assunto;
  /** Leitura e incorporação: materiais da etapa. */
  materialIds?: string[];
  /** Complemento: seção que recebe o acréscimo. */
  alvo?: string;
  /** Questões objetivas: parte 1 (1–10) ou 2 (11–20). */
  parte?: number;
  /** Gerar de novo sem reaproveitar resposta anterior. */
  refazer?: boolean;
  aviso?: string;
  feitaEm?: string;
};

export const STATUS_APOSTILA = ["rascunho", "gerando", "pausada", "concluida", "erro"] as const;
export type StatusApostila = (typeof STATUS_APOSTILA)[number];

export type Analise = {
  visaoGeral: string;
  materiais: { materialId: string; legibilidade: "boa" | "parcial" | "ruim"; observacao: string }[];
  assuntos: Assunto[];
};

export type Apostila = {
  id: string;
  titulo: string;
  disciplinaId: string;
  materialIds: string[];
  conteudos: Conteudo[];
  /** Pedido extra da pessoa (foco, nível, observações). */
  orientacao: string;
  status: StatusApostila;
  etapas: Etapa[];
  analise: Analise | null;
  /** Versão do prompt de estudo usada na geração. */
  promptVersao: number;
  /** Seções que a pessoa marcou como estudadas. */
  concluidas: string[];
  /** Seções marcadas com estrela. */
  secoesFavoritas: string[];
  favorito: boolean;
  ultimoAcesso: string;
  /** Última seção aberta (para continuar de onde parou). */
  ultimaSecao: string;
  /** Aba que está gerando agora, com o último sinal de vida. */
  execucao: { aba: string; em: string } | null;
  criadoEm: string;
  atualizadoEm: string;
};

// ---- Conteúdo ----

export type Questao = {
  enunciado: string;
  alternativas: { A: string; B: string; C: string; D: string };
  correta: "A" | "B" | "C" | "D";
  justificativas: { A: string; B: string; C: string; D: string };
  assunto: string;
  dificuldade: "facil" | "media" | "dificil";
  fonte: string;
};
export type Discursiva = { enunciado: string; respostaModelo: string; criterios: string[]; assunto: string; fonte: string };
export type CasoAvaliativo = {
  titulo: string;
  apresentacao: string;
  perguntas: string[];
  resolucao: string;
  fonte: string;
};
export type Cartao = { frente: string; verso: string; assunto: string; fonte: string };

export type DadosSecao =
  | { tipo: "objetivas"; inicio: number; questoes: Questao[] }
  | { tipo: "discursivas"; questoes: Discursiva[] }
  | { tipo: "casos-avaliativos"; casos: CasoAvaliativo[] }
  | { tipo: "flashcards"; cartoes: Cartao[] };

export const ORIGENS = ["materiais", "complementar"] as const;
export type Origem = (typeof ORIGENS)[number];

export type Secao = {
  id: string; // = id da etapa
  titulo: string;
  tipo: TipoEtapa;
  markdown: string;
  dados: DadosSecao | null;
  /** "complementar": a seção inteira não vem dos materiais. */
  origem: Origem;
  aviso: string;
  geradoEm: string;
  editadoEm: string;
};

export const CORES_GRIFO = ["amarelo", "rosa", "verde", "azul"] as const;
export type CorGrifo = (typeof CORES_GRIFO)[number];

export type Anotacao = {
  id: string;
  secaoId: string;
  cor: CorGrifo;
  /** Trecho grifado e o texto em volta (para reencontrar após edições). */
  citacao: string;
  antes: string;
  depois: string;
  /** Posição aproximada no texto da seção. */
  inicio: number;
  nota: string;
  criadoEm: string;
  atualizadoEm: string;
};

export type VersaoSecao = {
  id: string;
  secaoId: string;
  titulo: string;
  markdown: string;
  dados: DadosSecao | null;
  motivo: "edicao" | "regeneracao" | "complemento" | "restauracao";
  criadoEm: string;
};

/** Limites por documento (o banco aceita até 256 KiB). */
export const MAX_SECAO_CHARS = 150_000;
export const MAX_ORIENTACAO_CHARS = 2_000;

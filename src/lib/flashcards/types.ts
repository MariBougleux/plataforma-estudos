/**
 * Flashcards: baralhos, cartões (com o estado da repetição espaçada) e o
 * resumo de cada dia de revisão. Salvo em data/users/<id>/flash/<coleção>.
 */

export const ORIGENS_CARTAO = ["manual", "ia", "apostila", "questao"] as const;
export type OrigemCartao = (typeof ORIGENS_CARTAO)[number];
export const ORIGEM_CARTAO_LABEL: Record<OrigemCartao, string> = {
  manual: "Criado por você",
  ia: "Gerado pela IA",
  apostila: "Da apostila",
  questao: "De uma questão",
};

export type Baralho = {
  id: string;
  nome: string;
  disciplinaId: string;
  descricao: string;
  /** Baralho criado ao importar uma apostila (para reencontrar na próxima importação). */
  apostilaId: string;
  criadoEm: string;
  atualizadoEm: string;
};

/** Estado do cartão no FSRS (os mesmos campos da biblioteca ts-fsrs, com datas em ISO). */
export const ESTADOS = [0, 1, 2, 3] as const;
export type Estado = (typeof ESTADOS)[number];
export const ESTADO_LABEL: Record<Estado, string> = { 0: "Novo", 1: "Aprendendo", 2: "Revisão", 3: "Reaprendendo" };

export type Agenda = {
  /** Próxima revisão (ISO). */
  due: string;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: Estado;
  /** Última revisão (ISO) ou "". */
  lastReview: string;
};

/** Notas da revisão: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil (as do FSRS). */
export const NOTAS = [1, 2, 3, 4] as const;
export type Nota = (typeof NOTAS)[number];
export const NOTA_LABEL: Record<Nota, string> = { 1: "Errei", 2: "Difícil", 3: "Bom", 4: "Fácil" };

export type RegistroRevisao = {
  em: string;
  nota: Nota;
  /** Estado antes da revisão. */
  estado: Estado;
  /** Segundos até responder (0 se não medido). */
  segundos: number;
};
/** Revisões guardadas em cada cartão (as mais recentes). */
export const MAX_REGISTROS = 20;

export type Cartao = {
  id: string;
  baralhoId: string;
  assunto: string;
  /** Frente e verso em Markdown simples. */
  frente: string;
  verso: string;
  /** Imagens guardadas nos arquivos da plataforma (id do arquivo) ou "". */
  imagemFrente: string;
  imagemVerso: string;
  fonte: string;
  origem: OrigemCartao;
  apostilaId: string;
  questaoId: string;
  suspenso: boolean;
  agenda: Agenda;
  revisoes: RegistroRevisao[];
  criadoEm: string;
  atualizadoEm: string;
};

/** Resumo de um dia de revisões (id = "d" + AAAAMMDD), usado nos limites diários e no desempenho. */
export type DiaRevisao = {
  id: string;
  data: string;
  revisados: number;
  novos: number;
  errei: number;
  dificil: number;
  bom: number;
  facil: number;
  segundos: number;
};

export const LIMITES = { frente: 2000, verso: 6000, assunto: 200, fonte: 300 } as const;

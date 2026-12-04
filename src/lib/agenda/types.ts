/**
 * Cronograma: compromissos (aulas da semana, blocos de estudo, revisões,
 * simulados, metas, prazos) e sessões de estudo (tempo estudado).
 * Provas, trabalhos e seminários continuam sendo avaliações da disciplina
 * (acad/avaliacoes) e aparecem no calendário junto com o resto.
 * Salvo em data/users/<id>/agenda/<coleção>.
 */
import type { Tone } from "@/components/ui/card";

export const TIPOS_EVENTO = ["aula", "estudo", "revisao", "simulado", "meta", "prazo", "outro"] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];
export const TIPO_EVENTO_LABEL: Record<TipoEvento, string> = {
  aula: "Aula",
  estudo: "Estudo",
  revisao: "Revisão",
  simulado: "Simulado",
  meta: "Meta",
  prazo: "Prazo",
  outro: "Outro",
};

export type Evento = {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  /** AAAA-MM-DD (primeira ocorrência, se repetir). */
  data: string;
  /** HH:MM ou "" (dia inteiro). */
  hora: string;
  /** Minutos (0 = sem duração definida). */
  duracao: number;
  disciplinaId: string;
  descricao: string;
  /** Repete toda semana, no mesmo dia, até `repetirAte` (vazio = sem fim). */
  repetirSemanal: boolean;
  repetirAte: string;
  /** Datas puladas de um compromisso que se repete. */
  excecoes: string[];
  /** Datas concluídas (para os que se repetem, cada ocorrência é marcada à parte). */
  concluidas: string[];
  /** "planejador": criado pelo planejador de estudos (pode ser refeito). */
  origem: "manual" | "planejador";
  /** Por que o planejador marcou este bloco. */
  motivo: string;
  criadoEm: string;
  atualizadoEm: string;
};

/** Tempo estudado. Com `fim` vazio, é o cronômetro rodando. */
export type SessaoEstudo = {
  id: string;
  inicio: string;
  fim: string;
  minutos: number;
  disciplinaId: string;
  /** Compromisso do cronograma a que o tempo se refere (opcional). */
  eventoId: string;
  descricao: string;
  origem: "cronometro" | "manual";
  criadoEm: string;
};

/** Tudo o que aparece no calendário, venha de onde vier. */
export type TipoItem = TipoEvento | "prova" | "trabalho" | "seminario" | "atividade" | "avaliacao" | "flashcards" | "liga" | "pesquisa";

export const TOM_ITEM: Record<TipoItem, Tone> = {
  prova: "rosa",
  trabalho: "azul",
  seminario: "lilas",
  atividade: "salvia",
  avaliacao: "bege",
  aula: "azul",
  estudo: "lilas",
  revisao: "salvia",
  simulado: "rosa",
  meta: "bege",
  prazo: "bege",
  outro: "bege",
  flashcards: "rosa",
  liga: "salvia",
  pesquisa: "lilas",
};

export const ROTULO_ITEM: Record<TipoItem, string> = {
  ...TIPO_EVENTO_LABEL,
  prova: "Prova",
  trabalho: "Trabalho",
  seminario: "Seminário",
  atividade: "Atividade",
  avaliacao: "Avaliação",
  flashcards: "Flashcards",
  liga: "Liga acadêmica",
  pesquisa: "Iniciação científica",
};

export type ItemAgenda = {
  key: string;
  data: string;
  hora: string;
  duracao: number;
  titulo: string;
  tipo: TipoItem;
  disciplinaId: string;
  descricao: string;
  concluido: boolean;
  /** De onde vem, quando não é uma disciplina (ex.: o nome da liga). */
  contexto?: string;
  fonte:
    | { tipo: "evento"; evento: Evento }
    | { tipo: "avaliacao"; id: string }
    | { tipo: "aula"; id: string }
    | { tipo: "flashcards"; quantidade: number }
    | { tipo: "extra"; id: string; origem: "liga" | "projeto"; origemId: string };
};

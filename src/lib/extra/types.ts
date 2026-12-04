/**
 * Extensão e pesquisa: ligas acadêmicas e projetos de iniciação científica.
 * As atividades (reuniões, aulas, eventos, ações, etapas, tarefas, leituras,
 * anotações) ficam numa coleção só, ligadas a uma liga ou a um projeto.
 * Salvo em data/users/<id>/extra/<coleção>.
 */
import type { Tone } from "@/components/ui/card";

export const PAPEIS_LIGA = ["presidente", "vice-presidente", "diretoria", "secretaria", "tesouraria", "coordenacao", "membro", "ouvinte", "outro"] as const;
export type PapelLiga = (typeof PAPEIS_LIGA)[number];
export const PAPEL_LIGA_LABEL: Record<PapelLiga, string> = {
  presidente: "Presidente",
  "vice-presidente": "Vice-presidente",
  diretoria: "Diretoria",
  secretaria: "Secretaria",
  tesouraria: "Tesouraria",
  coordenacao: "Coordenação",
  membro: "Membro",
  ouvinte: "Ouvinte",
  outro: "Outro",
};

export type Liga = {
  id: string;
  nome: string;
  sigla: string;
  papel: PapelLiga;
  /** Nome do cargo quando o papel é "outro". */
  papelOutro: string;
  /** AAAA-MM-DD. */
  ingresso: string;
  /** Término previsto (AAAA-MM-DD), opcional. */
  termino: string;
  situacao: "ativa" | "encerrada";
  descricao: string;
  criadoEm: string;
  atualizadoEm: string;
};

export const SITUACOES_PROJETO = ["planejado", "em-andamento", "pausado", "concluido"] as const;
export type SituacaoProjeto = (typeof SITUACOES_PROJETO)[number];
export const SITUACAO_PROJETO_LABEL: Record<SituacaoProjeto, string> = {
  planejado: "Planejado",
  "em-andamento": "Em andamento",
  pausado: "Pausado",
  concluido: "Concluído",
};

export const SITUACOES_ETICA = ["", "nao-se-aplica", "a-submeter", "em-analise", "aprovado", "ajustes"] as const;
export type SituacaoEtica = (typeof SITUACOES_ETICA)[number];
export const SITUACAO_ETICA_LABEL: Record<SituacaoEtica, string> = {
  "": "Não informado",
  "nao-se-aplica": "Não se aplica",
  "a-submeter": "A submeter",
  "em-analise": "Em análise",
  ajustes: "Pendências a corrigir",
  aprovado: "Aprovado",
};

export type Projeto = {
  id: string;
  titulo: string;
  tema: string;
  orientador: string;
  coorientador: string;
  /** Ex.: voluntária, PIBIC/CNPq, FAPERGS. */
  modalidade: string;
  inicio: string;
  termino: string;
  situacao: SituacaoProjeto;
  etica: SituacaoEtica;
  objetivo: string;
  descricao: string;
  /** Materiais da Biblioteca ligados ao projeto. */
  materialIds: string[];
  criadoEm: string;
  atualizadoEm: string;
};

export const TIPOS_ATIVIDADE = ["reuniao", "aula", "evento", "acao", "etapa", "coleta", "apresentacao", "tarefa", "leitura", "anotacao"] as const;
export type TipoAtividade = (typeof TIPOS_ATIVIDADE)[number];
export const TIPO_ATIVIDADE_LABEL: Record<TipoAtividade, string> = {
  reuniao: "Reunião",
  aula: "Aula ou capacitação",
  evento: "Evento (palestra, simpósio, congresso)",
  acao: "Ação ou projeto de extensão",
  etapa: "Etapa ou prazo",
  coleta: "Coleta de dados",
  apresentacao: "Apresentação ou submissão",
  tarefa: "Tarefa",
  leitura: "Leitura ou referência",
  anotacao: "Anotação",
};
/** Rótulo curto (chips do cronograma, listas). */
export const TIPO_ATIVIDADE_CURTO: Record<TipoAtividade, string> = {
  reuniao: "Reunião",
  aula: "Aula",
  evento: "Evento",
  acao: "Ação",
  etapa: "Etapa",
  coleta: "Coleta",
  apresentacao: "Apresentação",
  tarefa: "Tarefa",
  leitura: "Leitura",
  anotacao: "Anotação",
};
export const TIPOS_LIGA: TipoAtividade[] = ["reuniao", "aula", "evento", "acao", "tarefa", "anotacao"];
export const TIPOS_PROJETO: TipoAtividade[] = ["reuniao", "etapa", "coleta", "apresentacao", "tarefa", "leitura", "anotacao"];
/** Tipos que acontecem num dia (vão para o cronograma e têm presença). */
export const TIPOS_COM_DATA: TipoAtividade[] = ["reuniao", "aula", "evento", "acao", "etapa", "coleta", "apresentacao"];
export const TOM_ATIVIDADE: Record<TipoAtividade, Tone> = {
  reuniao: "lilas",
  aula: "azul",
  evento: "rosa",
  acao: "salvia",
  etapa: "bege",
  coleta: "salvia",
  apresentacao: "rosa",
  tarefa: "bege",
  leitura: "azul",
  anotacao: "lilas",
};

export type OrigemAtividade = "liga" | "projeto";

export type Atividade = {
  id: string;
  origem: OrigemAtividade;
  origemId: string;
  tipo: TipoAtividade;
  titulo: string;
  /** AAAA-MM-DD; opcional em tarefas (prazo), leituras e anotações. */
  data: string;
  hora: string;
  /** Minutos. */
  duracao: number;
  local: string;
  descricao: string;
  /** Tarefa feita, etapa cumprida, leitura lida, encontro realizado. */
  concluido: boolean;
  /** Em encontros: se esteve presente. */
  presenca: "" | "presente" | "ausente";
  /** Carga horária para certificado (horas, aceita frações). */
  horas: number;
  /** Leituras: endereço (só https). */
  link: string;
  criadoEm: string;
  atualizadoEm: string;
};

import type { Tone } from "@/components/ui/card";

export const PROGRAM_TYPES = [
  "graduacao",
  "residencia",
  "especializacao",
  "mestrado",
  "doutorado",
  "concurso",
  "curso-livre",
  "outro",
] as const;
export type ProgramType = (typeof PROGRAM_TYPES)[number];
export const PROGRAM_TYPE_LABELS: Record<ProgramType, string> = {
  graduacao: "Graduação",
  residencia: "Residência",
  especializacao: "Especialização",
  mestrado: "Mestrado",
  doutorado: "Doutorado",
  concurso: "Concurso",
  "curso-livre": "Curso livre",
  outro: "Outro",
};

export type Programa = {
  id: string;
  nome: string;
  tipo: ProgramType;
  instituicao: string;
  observacoes: string;
  ordem: number;
  arquivado: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

export const PERIOD_STATUS = ["planejado", "em-andamento", "concluido"] as const;
export type PeriodStatus = (typeof PERIOD_STATUS)[number];
export const PERIOD_STATUS_LABELS: Record<PeriodStatus, string> = {
  planejado: "Planejado",
  "em-andamento": "Em andamento",
  concluido: "Concluído",
};

export type Periodo = {
  id: string;
  programaId: string;
  nome: string;
  inicio: string; // AAAA-MM-DD ou ""
  fim: string;
  status: PeriodStatus;
  ordem: number;
  criadoEm: string;
  atualizadoEm: string;
};

export const SUBJECT_TONES: Tone[] = ["lilas", "rosa", "salvia", "azul", "bege"];

export type Disciplina = {
  id: string;
  programaId: string;
  periodoId: string;
  nome: string;
  codigo: string;
  cor: Tone;
  icone: string;
  cargaHoraria?: number;
  professorIds: string[];
  descricao: string;
  arquivada: boolean;
  ordem: number;
  ultimoAcesso: string;
  criadoEm: string;
  atualizadoEm: string;
};

export type Professor = {
  id: string;
  nome: string;
  contato: string;
  observacoes: string;
  criadoEm: string;
  atualizadoEm: string;
};

export type Unidade = {
  id: string;
  disciplinaId: string;
  nome: string;
  descricao: string;
  ordem: number;
  criadoEm: string;
  atualizadoEm: string;
};

export const LESSON_STATUS = ["pendente", "estudando", "concluida"] as const;
export type LessonStatus = (typeof LESSON_STATUS)[number];
export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  pendente: "A estudar",
  estudando: "Estudando",
  concluida: "Estudada",
};

export type Aula = {
  id: string;
  disciplinaId: string;
  unidadeId: string; // "" = sem unidade
  titulo: string;
  data: string;
  assuntos: string;
  status: LessonStatus;
  anotacoes: string;
  ordem: number;
  criadoEm: string;
  atualizadoEm: string;
};

export const ASSESSMENT_TYPES = ["prova", "trabalho", "seminario", "atividade", "outro"] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];
export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  prova: "Prova",
  trabalho: "Trabalho",
  seminario: "Seminário",
  atividade: "Atividade",
  outro: "Outro",
};

export type Avaliacao = {
  id: string;
  disciplinaId: string;
  tipo: AssessmentType;
  titulo: string;
  data: string;
  hora: string;
  conteudo: string;
  peso?: number;
  nota?: number;
  notaMaxima?: number;
  concluida: boolean;
  observacoes: string;
  criadoEm: string;
  atualizadoEm: string;
};

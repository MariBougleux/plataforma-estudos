/**
 * Prática: banco de questões, histórico de respostas, simulados e caderno de erros.
 * Salvo em data/users/<id>/pratica/<coleção>.
 */

export const TIPOS_QUESTAO = ["objetiva", "discursiva", "caso"] as const;
export type TipoQuestao = (typeof TIPOS_QUESTAO)[number];
export const TIPO_QUESTAO_LABEL: Record<TipoQuestao, string> = { objetiva: "Objetiva", discursiva: "Discursiva", caso: "Caso clínico" };

export const DIFICULDADES = ["facil", "media", "dificil"] as const;
export type Dificuldade = (typeof DIFICULDADES)[number];
export const DIFICULDADE_LABEL: Record<Dificuldade, string> = { facil: "Fácil", media: "Média", dificil: "Difícil" };

export const ORIGENS_QUESTAO = ["manual", "ia", "apostila"] as const;
export type OrigemQuestao = (typeof ORIGENS_QUESTAO)[number];
export const ORIGEM_QUESTAO_LABEL: Record<OrigemQuestao, string> = { manual: "Cadastrada por você", ia: "Gerada pela IA", apostila: "Da apostila" };

export const LETRAS = ["A", "B", "C", "D", "E"] as const;
export const MAX_ALTERNATIVAS = 5;

export type Questao = {
  id: string;
  tipo: TipoQuestao;
  disciplinaId: string;
  assunto: string;
  subassunto: string;
  dificuldade: Dificuldade;
  /** Objetiva/discursiva: o enunciado. Caso clínico: a apresentação do caso. */
  enunciado: string;
  /** Objetiva: de 2 a 5 alternativas (A a E). */
  alternativas: string[];
  /** Objetiva: índice da alternativa correta; -1 nos outros tipos. */
  correta: number;
  /** Objetiva: por que cada alternativa está certa ou errada (opcional). */
  justificativas: string[];
  /** Caso clínico: as perguntas sobre o caso. */
  perguntas: string[];
  /** Discursiva e caso: resposta-modelo ou resolução. */
  respostaModelo: string;
  /** Discursiva: o que uma boa resposta precisa conter. */
  criterios: string[];
  /** Explicação geral (gabarito comentado). */
  comentario: string;
  /** Citação no formato [fonte: arquivo, p. N], quando houver. */
  fonte: string;
  origem: OrigemQuestao;
  apostilaId: string;
  favorita: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

export const RESULTADOS = ["certa", "parcial", "errada"] as const;
export type Resultado = (typeof RESULTADOS)[number];
export const RESULTADO_LABEL: Record<Resultado, string> = { certa: "Acertei", parcial: "Acertei em parte", errada: "Errei" };

export const MODOS_RESPOSTA = ["avulsa", "estudo", "prova"] as const;
export type ModoResposta = (typeof MODOS_RESPOSTA)[number];

export type Tentativa = {
  em: string;
  /** Objetiva: índice escolhido (-1 = em branco ou não se aplica). */
  escolhida: number;
  resultado: Resultado;
  modo: ModoResposta;
  simuladoId: string;
  /** Segundos gastos na questão (0 se não medido). */
  segundos: number;
  /** Discursiva/caso: o que foi escrito. */
  texto: string;
  /** Correção feita pela IA, quando pedida. */
  correcaoIa: string;
};

/** Histórico de uma questão (id = id da questão). Guarda as últimas tentativas. */
export type Historico = {
  id: string;
  disciplinaId: string;
  assunto: string;
  tipo: TipoQuestao;
  tentativas: Tentativa[];
  ultimaEm: string;
};
export const MAX_TENTATIVAS = 60;

export const MOTIVOS_ERRO = ["conceito", "interpretacao", "atencao", "memoria", "calculo", "chute", "outro"] as const;
export type MotivoErro = (typeof MOTIVOS_ERRO)[number];
export const MOTIVO_ERRO_LABEL: Record<MotivoErro, string> = {
  conceito: "Não sabia o conteúdo",
  interpretacao: "Interpretei errado",
  atencao: "Falta de atenção",
  memoria: "Esqueci / confundi",
  calculo: "Erro de cálculo",
  chute: "Chutei",
  outro: "Outro motivo",
};

/** Entrada do caderno de erros (id = id da questão). Criada sozinha quando uma questão é errada. */
export type ErroCaderno = {
  id: string;
  disciplinaId: string;
  assunto: string;
  criadoEm: string;
  ultimaEm: string;
  vezesErrada: number;
  /** Objetiva: última alternativa marcada errada. */
  ultimaEscolhida: number;
  /** Discursiva/caso: o último texto errado. */
  ultimoTexto: string;
  motivo: MotivoErro | "";
  anotacao: string;
  explicacaoIa: string;
  /** "dominada" depois de 2 acertos seguidos (ou quando a pessoa marca). */
  status: "pendente" | "dominada";
  acertosSeguidos: number;
};
export const ACERTOS_PARA_DOMINAR = 2;

// ---- Simulados ----

export const MODOS_SIMULADO = ["estudo", "prova"] as const;
export type ModoSimulado = (typeof MODOS_SIMULADO)[number];
export const MODO_SIMULADO_LABEL: Record<ModoSimulado, string> = { estudo: "Modo estudo", prova: "Modo prova" };

export const FILTROS_SELECAO = ["todas", "ineditas", "erradas", "favoritas"] as const;
export type FiltroSelecao = (typeof FILTROS_SELECAO)[number];
export const FILTRO_SELECAO_LABEL: Record<FiltroSelecao, string> = { todas: "Todas", ineditas: "Só inéditas", erradas: "Só as que errei", favoritas: "Só favoritas" };

export type ConfigSimulado = {
  disciplinaIds: string[];
  assuntos: string[];
  tipos: TipoQuestao[];
  dificuldades: Dificuldade[];
  filtro: FiltroSelecao;
  quantidade: number;
  /** Minutos; 0 = sem cronômetro. */
  minutos: number;
  embaralharQuestoes: boolean;
  embaralharAlternativas: boolean;
  modo: ModoSimulado;
};

export type RespostaSimulado = {
  escolhida: number;
  texto: string;
  /** Discursiva/caso: autoavaliação; objetiva: calculado. "" = ainda não avaliada. */
  resultado: Resultado | "";
  /** Modo estudo: a explicação já foi mostrada (não dá para mudar a resposta). */
  conferida: boolean;
  segundos: number;
  em: string;
};

export type Simulado = {
  id: string;
  titulo: string;
  config: ConfigSimulado;
  questaoIds: string[];
  /** Ordem das alternativas mostrada para cada questão (índices originais). */
  ordemAlternativas: Record<string, number[]>;
  respostas: Record<string, RespostaSimulado>;
  atual: number;
  status: "andamento" | "finalizado";
  /** Segundos já gastos (soma das sessões). */
  segundos: number;
  /** Quando foi finalizado por tempo esgotado. */
  tempoEsgotado: boolean;
  criadoEm: string;
  finalizadoEm: string;
  resultado: { certas: number; parciais: number; erradas: number; emBranco: number; nota: number } | null;
  /** Simulado de origem, quando é "refazer as erradas". */
  origemId: string;
};
export const MAX_QUESTOES_SIMULADO = 120;

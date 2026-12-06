export const ACCENTS = ["lilas", "rosa", "salvia", "azul", "bege"] as const;
export type Accent = (typeof ACCENTS)[number];

export const ACCENT_LABELS: Record<Accent, string> = {
  lilas: "Lilás",
  rosa: "Rosa",
  salvia: "Sálvia",
  azul: "Azul",
  bege: "Bege",
};

export const THEMES = ["auto", "claro", "escuro"] as const;
export type ThemePref = (typeof THEMES)[number];

export type StudyPeriod = "manha" | "tarde" | "noite" | "variado";

export const AI_TASKS = ["leitura", "analise", "teoria", "questoes", "extras", "correcao", "tutor"] as const;
export type AiTask = (typeof AI_TASKS)[number];
export const AI_TASK_LABELS: Record<AiTask, { label: string; hint: string }> = {
  leitura: { label: "Leitura de páginas escaneadas e imagens", hint: "Transcreve o texto e descreve figuras e tabelas." },
  analise: { label: "Análise dos materiais e sumário", hint: "Primeira etapa: identifica os assuntos e onde estão." },
  teoria: { label: "Desenvolvimento dos assuntos", hint: "Teoria, avaliação, diagnóstico e conduta da sua área, protocolos, tabelas e casos." },
  questoes: { label: "Questões, casos avaliativos e gabarito", hint: "Objetivas, discursivas e casos clínicos." },
  extras: { label: "Resumos, mapas, fluxogramas, flashcards e revisões", hint: "Conteúdos complementares da apostila." },
  correcao: { label: "Correção de respostas e explicação de erros", hint: "Corrige discursivas e explica por que uma alternativa está errada." },
  tutor: { label: "Tutor", hint: "Conversas: explicações, dúvidas, casos, exercícios e estratégias." },
};
export const MODEL_TIERS = ["quick", "default", "complex"] as const;
export type ModelTierPref = (typeof MODEL_TIERS)[number];
export const MODEL_TIER_LABELS: Record<ModelTierPref, { label: string; hint: string }> = {
  quick: { label: "Rápido", hint: "Responde na hora; menos aprofundado." },
  default: { label: "Padrão", hint: "Equilíbrio entre qualidade, tempo e uso do plano." },
  complex: { label: "Avançado", hint: "O mais capaz; mais lento e consome mais do limite do plano." },
};

export type Preferences = {
  platformName: string;
  userName: string;
  course: string;
  institution: string;
  /** Semestre que está cursando (texto livre, ex.: "6º"). */
  semester: string;
  /** Ano previsto de formatura (só dígitos; o perfil da IA usa quando tem 4). */
  graduationYear: string;
  accent: Accent;
  theme: ThemePref;
  dailyGoalMinutes: number;
  studyPeriod: StudyPeriod;
  /** Duração padrão de um bloco de estudo (técnica pomodoro ou similar). */
  focusBlockMinutes: number;
  /** Nível do modelo do Claude por tipo de tarefa. */
  aiTiers: Record<AiTask, ModelTierPref>;
  /** Quando a IA respondeu pela primeira vez (autorização dada). */
  iaUsadaEm: string;
  /** Flashcards: retenção desejada no FSRS, em % (70 a 97). */
  flashRetencao: number;
  /** Flashcards: cartões novos apresentados por dia. */
  flashNovosPorDia: number;
  /** Minutos disponíveis para estudar em cada dia da semana (domingo a sábado), usados pelo planejador. */
  disponibilidade: number[];
};

export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

export const DEFAULT_PREFERENCES: Preferences = {
  platformName: "Meus Estudos",
  userName: "",
  course: "",
  institution: "",
  semester: "",
  graduationYear: "",
  accent: "lilas",
  theme: "auto",
  dailyGoalMinutes: 120,
  studyPeriod: "variado",
  focusBlockMinutes: 50,
  aiTiers: { leitura: "default", analise: "default", teoria: "default", questoes: "default", extras: "default", correcao: "default", tutor: "default" },
  iaUsadaEm: "",
  flashRetencao: 90,
  flashNovosPorDia: 20,
  disponibilidade: [60, 120, 120, 120, 120, 120, 60],
};

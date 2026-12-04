/**
 * Descrição de cada área da plataforma, usada nas páginas que ainda não
 * foram implementadas. Mantida em um só lugar para facilitar a atualização
 * do status a cada fase.
 */
export type AreaInfo = {
  title: string;
  description: string;
  phase: number;
  features: string[];
  /** Como a área vai funcionar dentro do claude.ai (sem serviços externos). */
  howItWorks?: string;
};

export const AREAS: Record<string, AreaInfo> = {
  tutor: {
    title: "Tutor",
    description: "Conversa com um tutor acadêmico de IA.",
    phase: 7,
    features: [
      "Explicações, exemplos, casos clínicos e exercícios personalizados",
      "Correção de respostas discursivas e explicação de erros",
      "Escolha de fontes: só os materiais da disciplina, ou também conhecimento geral, sempre identificado como tal",
    ],
    howItWorks: "Usa o Claude da sua conta (sem chave de API). Não pesquisa na internet: fontes externas só as que você enviar.",
  },
  desempenho: {
    title: "Desempenho",
    description: "Indicadores calculados com os dados reais registrados na plataforma.",
    phase: 7,
    features: [
      "Acertos geral, por disciplina e por assunto, e evolução no tempo",
      "Tempo de estudo, questões respondidas e flashcards revisados",
      "Conteúdos com mais dificuldade e progresso das apostilas",
      "Histórico de simulados",
    ],
  },
};

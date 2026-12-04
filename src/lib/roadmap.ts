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
  flashcards: {
    title: "Flashcards",
    description: "Cartões de frente e verso com repetição espaçada (algoritmo FSRS).",
    phase: 6,
    features: [
      "Baralhos por disciplina e assunto",
      "Cartões manuais ou gerados por IA, com imagens",
      "Revisão com as notas Errei, Difícil, Bom e Fácil",
      "Próximas revisões calculadas pelo FSRS",
    ],
  },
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
  cronograma: {
    title: "Cronograma",
    description: "Calendário acadêmico e planejador de estudos.",
    phase: 6,
    features: [
      "Visualização diária, semanal e mensal",
      "Provas, trabalhos, seminários, aulas, revisões, simulados, metas e prazos",
      "Planejador que considera datas, tempo disponível, conteúdo e dificuldades",
    ],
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

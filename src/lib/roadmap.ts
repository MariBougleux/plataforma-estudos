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
  "estudos-ia": {
    title: "Estudos com IA",
    description: "Gera estudos a partir dos materiais selecionados, usando o seu prompt de estudo.",
    phase: 4,
    features: [
      "Seleção de materiais e dos tipos de conteúdo a gerar",
      "Geração em etapas, com progresso, resultados parciais salvos e retomada",
      "Separação entre conteúdo dos materiais e complementar",
      "Questões e flashcards gerados vão direto para o banco e os baralhos",
    ],
    howItWorks: "Usa o Claude da sua conta (sem chave de API); o claude.ai pede sua autorização na primeira vez. Não pesquisa na internet.",
  },
  apostilas: {
    title: "Apostilas",
    description: "Leitura interativa dos estudos dirigidos.",
    phase: 4,
    features: [
      "Sumário navegável, tabelas, esquemas e destaques",
      "Grifos, anotações, favoritos e marcação de concluído",
      "Busca dentro da apostila e edição do conteúdo",
      "Incorporar novos materiais com histórico de versões",
      "Exportação em PDF e em HTML para imprimir",
    ],
  },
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
  questoes: {
    title: "Banco de questões",
    description: "Questões objetivas, discursivas e casos clínicos.",
    phase: 5,
    features: [
      "Organização por disciplina, assunto, subassunto, dificuldade e tipo",
      "Cadastro manual e geração por IA",
      "Filtros: respondidas, inéditas, acertadas, erradas e favoritas",
      "Histórico de respostas",
    ],
  },
  simulados: {
    title: "Simulados",
    description: "Simulados configuráveis, nos modos estudo e prova.",
    phase: 5,
    features: [
      "Escolha de disciplinas, assuntos, quantidade e dificuldade",
      "Cronômetro opcional e embaralhamento de questões e alternativas",
      "Salvar e continuar depois",
      "Resultado, gabarito comentado e refazer as erradas",
    ],
  },
  "caderno-de-erros": {
    title: "Caderno de erros",
    description: "Registro automático das questões erradas.",
    phase: 5,
    features: [
      "Alternativa marcada, correta e explicação",
      "Conteúdo teórico relacionado, tentativas e histórico",
      "Anotações sobre o motivo do erro",
      "Revisões direcionadas às dificuldades",
    ],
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

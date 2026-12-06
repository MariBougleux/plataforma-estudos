/**
 * Tutor: conversas com a IA sobre os materiais. Cada conversa é um documento
 * em data/users/<id>/tutor/conversas, com as mensagens dentro (limite de
 * tamanho do documento: a conversa avisa quando está cheia).
 */
export const MODOS_TUTOR = ["duvida", "explicar", "exemplos", "caso", "corrigir", "erro", "exercicios", "estrategia", "lacunas"] as const;
export type ModoTutor = (typeof MODOS_TUTOR)[number];

export const MODO_TUTOR: Record<ModoTutor, { rotulo: string; dica: string; placeholder: string; instrucao: string }> = {
  duvida: {
    rotulo: "Tirar dúvida",
    dica: "Pergunte o que quiser sobre o conteúdo.",
    placeholder: "Ex.: Qual a diferença entre hipovolemia e desidratação?",
    instrucao: "Responda à dúvida de forma direta e didática, do mais importante para o detalhe. Se a dúvida mostrar um conceito errado, corrija com gentileza.",
  },
  explicar: {
    rotulo: "Explicar um assunto",
    dica: "Uma explicação completa, do básico ao que cai em prova.",
    placeholder: "Ex.: Explique o balanço hídrico",
    instrucao: "Explique o assunto de forma estruturada: conceito, fisiologia/fisiopatologia quando couber, classificação, avaliação e conduta da área do curso, o que mais cai em prova (quadro IMPORTANTE) e pegadinhas (quadro ATENCAO).",
  },
  exemplos: {
    rotulo: "Exemplos práticos",
    dica: "Situações do dia a dia da prática que ilustram o assunto.",
    placeholder: "Ex.: Exemplos de achados na avaliação da deglutição",
    instrucao: "Dê de 3 a 5 exemplos práticos e variados, cada um com uma linha de explicação de por que ilustra o conceito.",
  },
  caso: {
    rotulo: "Caso clínico",
    dica: "Um caso fictício para treinar o raciocínio.",
    placeholder: "Ex.: Caso de paciente com insuficiência cardíaca descompensada",
    instrucao:
      "Monte um caso clínico FICTÍCIO (só idade, sexo, profissão e contexto; nada identificável): queixa, história, sinais vitais, exame físico e exames. Depois faça de 3 a 5 perguntas de raciocínio clínico. Não dê as respostas agora: elas vêm quando a estudante responder ou pedir.",
  },
  corrigir: {
    rotulo: "Corrigir minha resposta",
    dica: "Cole a pergunta e a sua resposta discursiva.",
    placeholder: "Sua resposta (e, se quiser, a pergunta acima dela)",
    instrucao:
      "Corrija a resposta discursiva da estudante: diga o que está certo, o que está incompleto ou errado e por quê, dê uma nota de 0 a 10 com critério explícito e mostre como ficaria uma resposta completa. Seja honesto e construtivo.",
  },
  erro: {
    rotulo: "Explicar um erro",
    dica: "Cole a questão e o que você marcou.",
    placeholder: "Cole o enunciado, as alternativas, a que você marcou e a correta",
    instrucao: "Explique por que a resposta da estudante está errada e por que a correta está certa; aponte o conceito que precisa ser revisto e termine com um quadro DICA para não errar de novo.",
  },
  exercicios: {
    rotulo: "Exercícios personalizados",
    dica: "Questões no nível e nos assuntos em que você mais precisa.",
    placeholder: "Ex.: 5 questões sobre os assuntos em que mais erro",
    instrucao:
      "Crie exercícios personalizados (objetivas com 4 alternativas, discursivas curtas ou mini-casos), focando nas dificuldades mostradas no desempenho, se houver. Coloque o gabarito comentado no fim, sob o título \"## Gabarito\", para a estudante tentar antes de olhar.",
  },
  estrategia: {
    rotulo: "Estratégia de estudo",
    dica: "Como estudar daqui até a prova, com base nos seus dados.",
    placeholder: "Ex.: Tenho prova de Semiologia em 10 dias, como me organizo?",
    instrucao:
      "Proponha uma estratégia de estudo concreta e realista, usando o desempenho, as datas e os materiais do contexto: prioridades, técnicas (revisão espaçada, questões, autoexplicação), distribuição pelos dias e como medir o progresso.",
  },
  lacunas: {
    rotulo: "Identificar lacunas",
    dica: "O que está faltando, a partir do seu desempenho.",
    placeholder: "Ex.: Onde estão minhas lacunas em Farmacologia?",
    instrucao:
      "Identifique as lacunas de conhecimento da estudante a partir do desempenho do contexto (assuntos com baixo acerto, erros pendentes, flashcards esquecidos, seções não estudadas). Para cada lacuna: o que provavelmente não está claro, como verificar e o que estudar. Se os dados forem poucos, diga isso.",
  },
};

export type FontesTutor = "materiais" | "materiais-e-geral";
export const FONTES_TUTOR: Record<FontesTutor, { rotulo: string; descricao: string }> = {
  materiais: {
    rotulo: "Só os materiais",
    descricao: "Responde apenas com o que está nos materiais escolhidos (e na fonte externa colada). Se a resposta não estiver lá, ele diz.",
  },
  "materiais-e-geral": {
    rotulo: "Materiais e conhecimento geral",
    descricao: "Usa os materiais primeiro e completa com conhecimento geral, sempre marcado como complementar e sem referência verificada.",
  },
};

export type Mensagem = {
  papel: "estudante" | "tutor";
  texto: string;
  modo: ModoTutor;
  em: string;
};

export type Conversa = {
  id: string;
  titulo: string;
  disciplinaId: string;
  materialIds: string[];
  fontes: FontesTutor;
  /** Fonte externa colada pela estudante (ex.: trecho de protocolo oficial), com o nome dela. */
  externaNome: string;
  externaTexto: string;
  mensagens: Mensagem[];
  criadoEm: string;
  atualizadoEm: string;
};

export const LIMITES_TUTOR = {
  pergunta: 8000,
  resposta: 24000,
  externa: 40000,
  /** Tamanho total aproximado (caracteres) a partir do qual a conversa não aceita novas mensagens. */
  conversa: 180000,
  mensagens: 200,
};

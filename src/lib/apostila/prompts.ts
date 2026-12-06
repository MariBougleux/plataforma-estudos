/**
 * Texto enviado à IA em cada etapa. Toda chamada leva, nesta ordem:
 *   1. o PROMPT DE ESTUDO ativo da pessoa (itens 1 a 14);
 *   2. as REGRAS DA PLATAFORMA (fontes, conteúdo complementar, segurança) e o PERFIL da estudante (curso, semestre);
 *   3. o formato esperado (Markdown ou JSON);
 *   4. o texto dos materiais (ou das seções já geradas);
 *   5. o contexto da apostila e a tarefa desta etapa (no fim, perto da resposta).
 * Cada chamada é independente: não há memória entre etapas.
 */
import { FORMAT_RULES, PLATFORM_RULES } from "@/lib/ai/platform-rules";
import { perfilDaEstudante } from "@/lib/ai/perfil";
import type { Assunto, Etapa } from "./types";

export type Contexto = {
  promptEstudo: string;
  disciplina: string;
  titulo: string;
  orientacao: string;
  materiais: string; // lista "- M1 = ..."
  assuntos: Assunto[];
  visaoGeral: string;
};

export const JSON_RULE = `FORMATO DA RESPOSTA: responda APENAS com um objeto JSON válido, sem texto antes ou depois e sem bloco de código. Dentro dos textos você pode usar Markdown simples (**negrito**, listas com "- ", quebras de linha \\n). Não use HTML.`;

function contexto(c: Contexto, comAssuntos = true): string {
  const linhas = [
    "CONTEXTO DESTA APOSTILA",
    c.disciplina ? `- Disciplina: ${c.disciplina}` : "",
    `- Título: ${c.titulo}`,
    "- Materiais:",
    c.materiais,
    c.orientacao.trim() ? `- Orientação da estudante para esta apostila: ${c.orientacao.trim()}` : "",
    c.visaoGeral && comAssuntos ? `- Visão geral dos materiais: ${c.visaoGeral}` : "",
    comAssuntos && c.assuntos.length ? `- Assuntos da apostila (cada um tem uma seção própria):\n${c.assuntos.map((a, i) => `  ${i + 1}. ${a.titulo}${a.prioridade === "alta" ? " (prioridade alta)" : ""}`).join("\n")}` : "",
  ];
  return linhas.filter(Boolean).join("\n");
}

const EM_ETAPAS =
  "A apostila é produzida em etapas, uma por chamada, e as outras partes do prompt de estudo são feitas em etapas próprias. Nesta chamada, entregue SOMENTE o que está pedido abaixo, completo e aprofundado.";

/** Junta as partes na ordem certa. `fontes` é o texto dos materiais ou das seções já geradas. */
export function montar(c: Contexto, opts: { json: boolean; fontesTitulo: string; fontes: string; tarefa: string; comAssuntos?: boolean }): string {
  return [
    "PROMPT DE ESTUDO (definido pela estudante)",
    c.promptEstudo.trim(),
    "",
    PLATFORM_RULES,
    "",
    ...(perfilDaEstudante() ? [perfilDaEstudante(), ""] : []),
    opts.json ? JSON_RULE : FORMAT_RULES,
    "",
    ...(opts.fontesTitulo ? [opts.fontesTitulo, opts.fontes || "(nenhum texto disponível)", ""] : []),
    contexto(c, opts.comAssuntos ?? true),
    "",
    "ETAPA ATUAL",
    EM_ETAPAS,
    opts.tarefa.trim(),
  ].join("\n");
}

export const TITULO_MATERIAIS =
  "TEXTO DOS MATERIAIS (extraído dos arquivos; cada página está marcada como [p. N] ou [slide N] — use esses números nas citações):";
export const TITULO_SECOES =
  "SEÇÕES JÁ GERADAS DESTA APOSTILA (os materiais completos não cabem numa só chamada; estas seções foram escritas a partir deles e mantêm as citações [fonte: …] originais — preserve-as):";

// ---- Análise (item 1) ----

const ANALISE_FORMATO = `{
  "titulo": "título curto para a apostila, até 80 caracteres",
  "visaoGeral": "3 a 5 frases: o que os materiais abordam e como os assuntos se relacionam",
  "materiais": [{ "codigo": "M1", "legibilidade": "boa | parcial | ruim", "observacao": "páginas sem texto, cortadas ou ilegíveis; vazio se não houver nada a observar" }],
  "assuntos": [{ "titulo": "nome do assunto", "descricao": "1 a 2 frases sobre o que o material traz", "prioridade": "alta | media | baixa", "fontes": [{ "codigo": "M1", "paginas": [3, 4, 5] }] }]
}`;

export function tarefaAnalise(parte?: { k: number; total: number }): string {
  return `ANÁLISE DOS MATERIAIS (item 1 do prompt de estudo).
${parte ? `Este é o trecho ${parte.k} de ${parte.total} do texto dos materiais (os outros trechos são analisados separadamente e as listas serão juntadas depois). Analise só este trecho.\n` : ""}Leia todo o texto acima, página por página, e devolva um inventário neste formato:
${ANALISE_FORMATO}
Regras:
- de 3 a 12 assuntos, na ordem didática em que devem ser estudados; agrupe tópicos pequenos num mesmo assunto;
- cubra TODO o conteúdo importante: nenhuma página relevante pode ficar sem assunto;
- "paginas": os números exatamente como marcados no texto ([p. N] ou [slide N]);
- "prioridade": "alta" para o que é mais cobrado em provas e concursos da área do curso;
- em "materiais", inclua todos os códigos que aparecem no texto.`;
}

export function tarefaJuntarAnalises(parciais: string): string {
  return `JUNTAR A ANÁLISE DOS MATERIAIS (item 1 do prompt de estudo).
Os materiais foram analisados em trechos. Abaixo estão os inventários parciais, em JSON. Junte-os num inventário único, neste formato:
${ANALISE_FORMATO}
Regras: de 3 a 12 assuntos na ordem didática; una assuntos repetidos ou muito próximos somando as páginas; não invente assuntos nem páginas que não estejam nos inventários parciais.

INVENTÁRIOS PARCIAIS:
${parciais}`;
}

// ---- Teoria (itens 2 a 5) ----

export function tarefaTeoria(a: Assunto, extra = ""): string {
  return `DESENVOLVIMENTO TEÓRICO DO ASSUNTO "${a.titulo}" (itens 2, 3, 4 e 5 do prompt de estudo).
${a.descricao ? `Sobre o assunto: ${a.descricao}\n` : ""}Desenvolva SOMENTE este assunto, a partir das páginas dos materiais acima, de forma clara, didática e aprofundada. Inclua o que o material trouxer:
- conceitos, classificações, anatomia e fisiologia, fisiopatologia, etiologia, fatores de risco, sinais e sintomas, exames e critérios diagnósticos, complicações, tratamento, prevenção, avaliação e conduta profissional da área do curso, relacionando teoria e prática (item 2);
- medicamentos, quando o material trouxer: classe, indicação, mecanismo de ação, dose, via, efeitos colaterais, interações e o que importa para a atuação profissional da área — doses e valores somente como estão no material, com a fonte (item 3);
- avaliação e diagnóstico próprios da profissão do curso (instrumentos e protocolos de avaliação, achados, classificações, hipóteses diagnósticas), com resultados esperados, intervenções ou terapia e o raciocínio clínico que justifica cada conduta (item 4). Classificações, escalas, títulos e códigos que não estiverem no material vão num quadro [!COMPLEMENTAR];
- protocolos, fluxogramas e algoritmos do material, com critérios de decisão, sequência, prioridades, sinais de alerta e justificativas (item 5); use um bloco mermaid "flowchart TD" quando ajudar a visualizar.
Não trate dos outros assuntos da lista (têm seções próprias). Não faça questões, casos avaliativos nem revisão final (virão em etapas próprias).
Comece exatamente com "## ${a.titulo}" e use ### para os subtítulos. Cite a fonte de cada informação dos materiais.${extra}`;
}

// ---- Itens 6 a 10 ----

const SECOES: Record<string, (c: Contexto) => string> = {
  tabelas: () => `TABELAS COMPARATIVAS (item 6 do prompt de estudo).
Faça tabelas em Markdown que diferenciem, entre todos os assuntos da apostila: doenças, síndromes, classificações, diagnósticos diferenciais, manifestações clínicas, medicamentos e tratamentos — destacando o que pode causar confusão nas provas. Cada tabela com um ### título, seguida de um quadro [!ATENCAO] com a principal confusão a evitar. Use só o que está nos materiais (com a fonte); o que for complementar, sinalize.
Comece exatamente com "## Tabelas comparativas".`,
  casos: () => `CASOS CLÍNICOS E RACIOCÍNIO CLÍNICO (item 7 do prompt de estudo).
Apresente de 2 a 4 casos clínicos FICTÍCIOS e realistas, ligados aos assuntos da apostila, e explique passo a passo: interpretação dos dados, identificação dos problemas, hipóteses diagnósticas da área do curso, priorização, intervenções ou plano terapêutico e justificativas das condutas. Identifique o paciente só por idade, sexo e contexto (sem nome completo). Cada caso com um ### título.
Comece exatamente com "## Casos clínicos comentados".`,
  estrategia: () => `ESTRATÉGIA PARA PROVAS E CONCURSOS (item 8 do prompt de estudo).
Destaque os assuntos mais relevantes e potencialmente cobrados, conceitos indispensáveis, pegadinhas, erros comuns, confusões frequentes e dicas para identificar alternativas corretas. Inclua uma tabela que classifique os conteúdos por prioridade (alta, média, baixa) com o motivo. Use quadros [!ATENCAO] para pegadinhas e [!DICA] para macetes.
Comece exatamente com "## Estratégia para provas".`,
  atualizacao: () => `ATUALIZAÇÃO CIENTÍFICA (item 9 do prompt de estudo).
IMPORTANTE: nesta tarefa você NÃO tem acesso à internet e não pode verificar diretrizes atuais. Por isso, conforme as regras da plataforma:
- tudo o que você acrescentar aqui é COMPLEMENTAR: escreva cada ponto dentro de um quadro [!COMPLEMENTAR];
- não escreva links, números de portaria, resoluções ou anos de publicação que não estejam nos materiais;
- aponte onde o conteúdo dos materiais PODE divergir de recomendações mais recentes que você conhece, explicando a possível divergência, e indique qual órgão ou sociedade publica a recomendação oficial (Ministério da Saúde, ANVISA, o conselho profissional da área, OMS, sociedades científicas) para a estudante conferir;
- se não houver ponto relevante a atualizar, diga isso.
Comece exatamente com "## Atualização científica".`,
  revisao: () => `REVISÃO FINAL (item 10 do prompt de estudo).
Elabore um quadro de revisão rápida (tabelas e listas curtas) com conceitos, definições, sinais e sintomas, critérios diagnósticos, medicamentos, doses relevantes (só as do material, com fonte), achados de avaliação e diagnósticos da área, intervenções, protocolos e informações indispensáveis para a prova.
Comece exatamente com "## Revisão final".`,
  resumo: () => `RESUMO RÁPIDO (material extra).
Escreva um resumo de no máximo uma página com o essencial de cada assunto da apostila, em tópicos curtos, com as fontes.
Comece exatamente com "## Resumo rápido".`,
  mapa: () => `MAPA MENTAL (material extra).
Faça um mapa mental dos assuntos da apostila num bloco \`\`\`mermaid usando a sintaxe "mindmap" (raiz = tema central; ramos = assuntos; folhas = conceitos-chave; rótulos curtos, sem parênteses, colchetes nem aspas). Se ficar grande demais, faça um mapa por grupo de assuntos. Depois do diagrama, uma legenda curta em tópicos.
Comece exatamente com "## Mapa mental".`,
  fluxogramas: () => `FLUXOGRAMAS (material extra).
Transforme os protocolos, condutas e sequências de atendimento dos materiais em fluxogramas, cada um num bloco \`\`\`mermaid com "flowchart TD" (decisões como losangos {Pergunta?}, rótulos curtos, sem parênteses nem aspas dentro dos rótulos). Antes de cada fluxograma, um ### título e a fonte; depois, uma explicação curta dos pontos de decisão. Se os materiais não tiverem protocolos, faça fluxogramas do raciocínio clínico dos assuntos principais.
Comece exatamente com "## Fluxogramas".`,
  vespera: () => `REVISÃO DE VÉSPERA (material extra).
O que reler na noite antes da prova: os pontos que mais caem, as pegadinhas, valores e critérios que precisam estar na memória — em tópicos curtíssimos, no máximo uma página.
Comece exatamente com "## Revisão de véspera".`,
  checklist: () => `CHECKLIST DE ESTUDO (material extra).
Uma lista de verificação, organizada por assunto (### por assunto), com itens do tipo "- [ ] Sei explicar …", "- [ ] Sei diferenciar …", para a estudante marcar o que já domina.
Comece exatamente com "## Checklist de estudo".`,
};

export function tarefaSecao(tipo: string, c: Contexto): string {
  const f = SECOES[tipo];
  if (!f) throw new Error(`Etapa desconhecida: ${tipo}`);
  return f(c);
}

// ---- Questões (itens 11 a 14) ----

export function tarefaObjetivas(parte: number, anteriores: string[]): string {
  const ini = parte === 1 ? 1 : 11;
  return `QUESTÕES DE MÚLTIPLA ESCOLHA (item 11 do prompt de estudo) — parte ${parte} de 2: questões ${ini} a ${ini + 9}.
Elabore exatamente 10 questões inéditas, com quatro alternativas (A, B, C e D), apenas uma correta, distratores plausíveis e ${parte === 1 ? "dificuldade crescente de fácil a média" : "dificuldade crescente de média a difícil"}, sobre os conteúdos dos materiais, exigindo conhecimento teórico, interpretação e raciocínio clínico. Distribua entre os assuntos e varie a letra correta.
O gabarito comentado (item 14) vai nos campos "correta" e "justificativas" (por que cada alternativa está certa ou errada) e será mostrado numa seção separada, depois de todas as questões.
${anteriores.length ? `Não repita estas questões já feitas:\n${anteriores.map((e, i) => `${i + 1}. ${e.slice(0, 160)}`).join("\n")}\n` : ""}Formato:
{ "questoes": [{ "enunciado": "…", "alternativas": { "A": "…", "B": "…", "C": "…", "D": "…" }, "correta": "B", "justificativas": { "A": "…", "B": "…", "C": "…", "D": "…" }, "assunto": "título do assunto", "dificuldade": "facil | media | dificil", "fonte": "[fonte: NOME, p. N]" }] }`;
}

export function tarefaDiscursivas(): string {
  return `QUESTÕES DISCURSIVAS (item 12 do prompt de estudo).
Elabore exatamente 5 questões discursivas de nível universitário, exigindo explicações aprofundadas, interpretação de situações clínicas, justificativas de diagnósticos, intervenções e condutas profissionais da área do curso.
A resposta-modelo (item 14) fica no campo "respostaModelo" e será mostrada no gabarito, separada das questões.
Formato:
{ "questoes": [{ "enunciado": "…", "respostaModelo": "resposta completa, em Markdown", "criterios": ["o que uma boa resposta precisa conter", "…"], "assunto": "título do assunto", "fonte": "[fonte: NOME, p. N]" }] }`;
}

export function tarefaCasosAvaliativos(): string {
  return `CASOS CLÍNICOS AVALIATIVOS (item 13 do prompt de estudo).
Elabore exatamente 5 casos clínicos FICTÍCIOS, completos e coerentes com os materiais. Em "apresentacao" (Markdown), inclua: identificação (só idade, sexo, profissão e contexto — sem nome completo nem dados reais), queixa principal, história da moléstia atual (HMA), história pregressa e dados de avaliação pertinentes à área do curso (exame clínico, protocolos de avaliação, exames complementares). Em "perguntas", de 3 a 5 perguntas que avaliem interpretação, hipóteses diagnósticas, prioridades, intervenções e justificativas.
A resolução aprofundada (item 14) fica no campo "resolucao" e será mostrada no gabarito, separada dos casos.
Formato:
{ "casos": [{ "titulo": "título curto", "apresentacao": "…", "perguntas": ["…"], "resolucao": "resolução de cada pergunta, em Markdown", "fonte": "[fonte: NOME, p. N]" }] }`;
}

export function tarefaFlashcards(): string {
  return `FLASHCARDS (material extra).
Elabore de 25 a 40 flashcards cobrindo todos os assuntos, com uma pergunta objetiva na frente e uma resposta curta e precisa no verso (definições, critérios, valores do material, diferenças, condutas).
Formato:
{ "cartoes": [{ "frente": "pergunta", "verso": "resposta", "assunto": "título do assunto", "fonte": "[fonte: NOME, p. N]" }] }`;
}

// ---- Incorporar materiais novos ----

export function tarefaIncorporacao(existentes: { id: string; titulo: string }[]): string {
  return `INCORPORAR MATERIAIS NOVOS À APOSTILA (item 1 do prompt de estudo, aplicado aos materiais novos).
O texto acima é de materiais NOVOS. A apostila já tem estas seções de assunto:
${existentes.map((e) => `- id "${e.id}": ${e.titulo}`).join("\n")}
Para cada assunto que os materiais novos trazem, diga se ele complementa uma seção existente (informe o id) ou se é um assunto novo (id vazio).
Formato:
{ "assuntos": [{ "titulo": "…", "descricao": "o que o material novo acrescenta", "prioridade": "alta | media | baixa", "secaoExistente": "id ou vazio", "fontes": [{ "codigo": "M1", "paginas": [1, 2] }] }] }
Regras: só o que os materiais novos realmente trazem; páginas exatamente como marcadas no texto; de 1 a 10 itens.`;
}

export function tarefaComplemento(e: Etapa, atual: string): string {
  const a = e.assunto!;
  return `COMPLEMENTAR A SEÇÃO "${a.titulo}" COM MATERIAIS NOVOS (itens 2 a 5 do prompt de estudo).
O texto acima é dos materiais novos. Abaixo está a seção atual da apostila. Escreva SOMENTE o que os materiais novos acrescentam ou corrigem em relação a ela (sem repetir o que já está lá), com as fontes. Se houver divergência entre a seção atual e o material novo, explique-a num quadro [!ATENCAO].
${a.descricao ? `O que o material novo traz: ${a.descricao}\n` : ""}Comece exatamente com "### Acréscimos dos materiais novos".

SEÇÃO ATUAL:
${atual}`;
}

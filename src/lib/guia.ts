/**
 * Conteúdo da página "Como usar". Cada fase nova acrescenta a sua seção aqui.
 * Textos curtos, em passos; `rota` leva à página citada.
 */
import type { RouteId } from "@/lib/navigation";
import type { Tone } from "@/components/ui/card";

export type ItemGuia = { texto: string; rota?: RouteId; rotulo?: string };
export type SecaoGuia = { id: string; titulo: string; tom: Tone; resumo: string; itens: ItemGuia[]; dicas?: string[] };

export const GUIA: SecaoGuia[] = [
  {
    id: "comecar",
    titulo: "Antes do semestre começar",
    tom: "lilas",
    resumo: "Uma vez só, de preferência antes das aulas. Leva uns 15 minutos.",
    itens: [
      { texto: "Coloque seu nome, o nome da plataforma, a cor de destaque e as suas metas de estudo. No Perfil, preencha curso, instituição, semestre e ano de formatura: a IA usa isso para falar a linguagem e as condutas da sua área.", rota: "configuracoes", rotulo: "Configurações" },
      { texto: "Releia o prompt de estudo. Se o curso for Fonoaudiologia e o prompt ainda falar de Enfermagem, use o modelo de Fonoaudiologia oferecido ali. Cada mudança vira uma versão nova, e dá para voltar a qualquer uma.", rota: "configuracoes", rotulo: "Inteligência artificial" },
      { texto: "Escolha o nível do modelo de IA para cada tarefa (rápido, padrão ou avançado). Na primeira geração, o claude.ai pede sua autorização.", rota: "configuracoes", rotulo: "Inteligência artificial" },
      { texto: "Cadastre o curso e o semestre. Depois, as disciplinas, com professor, cor e ícone.", rota: "cursos", rotulo: "Cursos e disciplinas" },
      { texto: "Com o plano de ensino em mãos: unidades, aulas e datas das provas e trabalhos de cada disciplina." },
      { texto: "Faça um backup de teste para conhecer o caminho.", rota: "configuracoes", rotulo: "Exportar dados" },
    ],
  },
  {
    id: "organizar",
    titulo: "Organizar as disciplinas",
    tom: "salvia",
    resumo: "Curso → semestre → disciplina → unidade → aula → materiais.",
    itens: [
      { texto: "Cada aula tem um status (a estudar, estudando, estudada). O progresso da disciplina vem daí." },
      { texto: "Em Avaliações, registre data, peso e nota: a média ponderada é calculada sozinha e as próximas provas aparecem no início." },
      { texto: "Disciplina terminada pode ser arquivada: some das listas, mas nada é apagado." },
      { texto: "A busca (lupa no alto) encontra disciplinas, aulas, materiais, o texto dos PDFs, as apostilas e as questões, sem se preocupar com acentos.", rota: "busca", rotulo: "Busca" },
    ],
  },
  {
    id: "biblioteca",
    titulo: "Biblioteca",
    tom: "azul",
    resumo: "PDFs, slides, documentos, imagens, links e anotações, ligados à disciplina e à aula.",
    itens: [
      { texto: "Envie vários arquivos de uma vez e escolha a disciplina e a aula. Até 20 MB por arquivo.", rota: "biblioteca", rotulo: "Biblioteca" },
      { texto: "De Word e PowerPoint fica só o texto. Para guardar o arquivo completo (com imagens), exporte para PDF antes de enviar." },
      { texto: "PDF escaneado ou foto do caderno: abra o material e use “Ler com a IA”. O texto lido passa a valer para a busca e para as apostilas." },
      { texto: "Etiquetas e favoritos ajudam a filtrar. Anotações e links também entram na biblioteca." },
    ],
  },
  {
    id: "ia",
    titulo: "Estudos com IA",
    tom: "rosa",
    resumo: "A IA lê os materiais escolhidos e gera a apostila em etapas, seguindo o seu prompt de estudo.",
    itens: [
      { texto: "Escolha os materiais, marque o que quer receber (estudo dirigido, questões, extras) e, se quiser, escreva uma orientação.", rota: "estudos-ia", rotulo: "Estudos com IA" },
      { texto: "Acompanhe as etapas no painel da apostila. Pode ler as partes prontas enquanto o resto é gerado." },
      { texto: "“Pausar” termina a parte atual e para; “Parar agora” interrompe na hora; “Continuar” retoma de onde parou." },
      { texto: "Mantenha a aba aberta enquanto gera. Se fechar, a geração para e continua depois, do ponto em que estava." },
    ],
    dicas: [
      "Apostilas por unidade ou por aula ficam melhores e mais rápidas do que uma apostila do semestre inteiro.",
      "Uma apostila completa usa de 13 a 22 chamadas ao Claude. Se o limite do seu plano acabar, a geração pausa e você continua mais tarde.",
      "Trechos com o quadro azul “Complementar” não estão nos seus materiais: a IA não acessa a internet, então confira em fonte oficial.",
      "Cada trecho tirado dos materiais traz o arquivo e a página. Use isso para conferir o que parecer estranho.",
    ],
  },
  {
    id: "apostila",
    titulo: "Lendo a apostila",
    tom: "bege",
    resumo: "Sumário, quadros de destaque, tabelas, diagramas e questões, com seus grifos e anotações.",
    itens: [
      { texto: "Selecione um trecho para grifar em quatro cores ou escrever uma anotação. Tudo fica no painel “Anotações”.", rota: "apostilas", rotulo: "Apostilas" },
      { texto: "Marque as seções estudadas e favorite as importantes. “Continuar de onde parou” leva à última seção lida." },
      { texto: "Para mudar o texto, use o lápis da seção: a versão anterior fica no histórico e pode ser restaurada." },
      { texto: "Material novo sobre o mesmo tema? “Incorporar materiais” acrescenta o que ele traz sem apagar o que já existe." },
      { texto: "Para ter em PDF: “Exportar” → HTML, abra o arquivo baixado no navegador e use Imprimir → Salvar como PDF." },
    ],
  },
  {
    id: "praticar",
    titulo: "Praticar: questões, simulados e erros",
    tom: "azul",
    resumo: "Responder, errar, entender o erro e responder de novo até acertar.",
    itens: [
      { texto: "Monte o banco de questões: “Importar das apostilas” traz as questões já geradas; “Gerar com a IA” cria novas a partir dos materiais; “Nova questão” é para as que você copiar de provas antigas.", rota: "questoes", rotulo: "Banco de questões" },
      { texto: "Filtre por disciplina, assunto, tipo, dificuldade e situação (inéditas, acertadas, erradas, favoritas). Cada resposta fica no histórico da questão." },
      { texto: "Nas discursivas e nos casos, escreva a resposta, veja o gabarito e diga como foi. “Corrigir com a IA” dá uma segunda opinião; quem decide é você." },
      { texto: "No simulado, escolha disciplinas, assuntos, quantidade, cronômetro e o modo: estudo (gabarito a cada questão) ou prova (gabarito só no fim). “Salvar e sair” guarda onde parou.", rota: "simulados", rotulo: "Simulados" },
      { texto: "No resultado, veja o gabarito comentado e use “Refazer as erradas”." },
      { texto: "Toda questão errada vai sozinha para o caderno de erros, com a alternativa marcada e a certa. Anote o motivo, peça a explicação da IA e abra a teoria relacionada.", rota: "caderno-de-erros", rotulo: "Caderno de erros" },
      { texto: "“Revisão direcionada” monta um simulado só com os erros pendentes. Depois de 2 acertos seguidos, o erro conta como dominado." },
    ],
    dicas: [
      "Questões geradas pela IA podem ter erros: confira o gabarito com o material antes de confiar.",
      "O cronômetro conta só enquanto o simulado está aberto.",
      "A aba “Prática” de cada disciplina mostra quantas questões você já respondeu e o percentual de acertos.",
    ],
  },
  {
    id: "flashcards",
    titulo: "Flashcards",
    tom: "rosa",
    resumo: "Pouco tempo por dia, todo dia: o FSRS decide quando cada cartão volta.",
    itens: [
      { texto: "Crie um baralho por disciplina (ou por assunto). Os cartões entram com “Novo cartão”, “Gerar com a IA”, “Importar das apostilas” ou, numa questão, “Criar flashcard”.", rota: "flashcards", rotulo: "Flashcards" },
      { texto: "Frente e verso aceitam Markdown e uma imagem cada (esquemas, tabelas, fotos de lâminas sem dados de pacientes)." },
      { texto: "Na revisão, pense na resposta, aperte Espaço para ver e dê a nota com 1 a 4: Errei, Difícil, Bom ou Fácil. Cada botão mostra quando o cartão volta." },
      { texto: "Errou de propósito ou sem querer? “Desfazer” volta a última nota." },
      { texto: "Em “Configurar a revisão”, escolha a retenção desejada (90% é um bom padrão) e quantos cartões novos entram por dia." },
    ],
    dicas: [
      "Revise um pouco todo dia: deixar acumular faz a fila crescer rápido.",
      "Cartão confuso? Edite na hora (botão Editar na revisão) ou suspenda para resolver depois.",
    ],
  },
  {
    id: "cronograma",
    titulo: "Cronograma e planejador",
    tom: "bege",
    resumo: "Aulas, provas, revisões e o tempo de estudo, num calendário só.",
    itens: [
      { texto: "Cadastre as aulas fixas da semana como compromisso “Aula” com “Repetir toda semana”. Feriado? Abra o dia e use “Tirar só este dia”.", rota: "cronograma", rotulo: "Cronograma" },
      { texto: "Provas, trabalhos e seminários criados no cronograma viram avaliações da disciplina (com nota e peso na página dela)." },
      { texto: "Use o cronômetro ao estudar, ou “Registrar tempo” depois. O tempo conta na meta do dia e no desempenho." },
      { texto: "Informe quanto tempo tem em cada dia da semana e use “Planejar estudos”: revisões 7, 3 e 1 dia antes de cada prova, simulado 2 dias antes, aulas a estudar, seções de apostila, caderno de erros e assuntos com menos de 60% de acerto." },
      { texto: "Confira a prévia (cada bloco diz por que foi marcado) e aplique. “Refazer o plano” troca os blocos ainda não feitos; os concluídos ficam." },
      { texto: "Tudo o que tem data entra sozinho no cronograma: aulas, avaliações, compromissos, blocos do planejador, encontros das ligas, etapas e reuniões da pesquisa e prazos de tarefas." },
      { texto: "“Levar para a agenda” baixa um arquivo .ics para importar no Google Agenda ou no Calendário do iPhone. É uma cópia do momento: baixe de novo quando mudar algo." },
    ],
    dicas: ["O planejador não usa IA: são regras fixas, sempre as mesmas, e ele avisa o que não coube no tempo disponível."],
  },
  {
    id: "desempenho",
    titulo: "Desempenho",
    tom: "salvia",
    resumo: "Números calculados só com o que você registrou: nada é estimado.",
    itens: [
      { texto: "Escolha o período (7, 30 ou 90 dias, ou tudo) e, se quiser, uma disciplina. Todos os quadros seguem o filtro.", rota: "desempenho", rotulo: "Desempenho" },
      { texto: "Acertos contam questões objetivas e discursivas corrigidas; a evolução mostra a taxa de acerto por dia (ou semana)." },
      { texto: "O tempo de estudo vem do cronômetro e do “Registrar tempo”. Flashcards revisados vêm das revisões feitas." },
      { texto: "“Onde você tem mais dificuldade” junta assuntos com menos de 60% de acerto (com pelo menos 3 respostas), erros pendentes e os cartões mais esquecidos." },
      { texto: "Cada gráfico tem “Ver tabela”, com os números exatos." },
    ],
    dicas: ["Cadastre o assunto nas questões: é ele que separa o desempenho por assunto."],
  },
  {
    id: "tutor",
    titulo: "Tutor",
    tom: "azul",
    resumo: "Um tutor de IA que conversa usando os seus materiais.",
    itens: [
      { texto: "Comece uma conversa, escolha a disciplina e os materiais que o tutor deve ler.", rota: "tutor", rotulo: "Tutor" },
      { texto: "“Só os materiais”: o tutor responde só com o que está neles e avisa quando algo não está. “Materiais e conhecimento geral”: o que vier de fora aparece num quadro “Complementar”, sem referência verificada." },
      { texto: "O tutor não acessa a internet. Para usar uma fonte externa confiável (protocolo, diretriz, bula), cole o trecho em “Fonte externa”; ele cita pelo nome que você der." },
      { texto: "Escolha o tipo de ajuda: dúvida, explicação, exemplos, caso clínico, corrigir resposta discursiva, entender um erro, exercícios, estratégia de estudo ou lacunas. Os três últimos usam o seu desempenho real." },
      { texto: "No caderno de erros, “Perguntar ao tutor” abre uma conversa já com a questão errada." },
    ],
    dicas: ["Os casos clínicos são sempre fictícios. Não cole dados reais de pacientes na conversa.", "A IA pode errar: confira nos materiais o que for para a prova."],
  },
  {
    id: "ligas",
    titulo: "Ligas acadêmicas",
    tom: "salvia",
    resumo: "Cada liga com o seu cargo, os encontros, a presença, a carga horária, as tarefas e as anotações.",
    itens: [
      { texto: "Cadastre cada liga com o nome, a sigla, o seu cargo (membro, presidente, diretoria…) e o período em que participa.", rota: "ligas", rotulo: "Ligas acadêmicas" },
      { texto: "Em “Novo encontro”, marque reuniões, aulas, eventos e ações. Se o encontro se repete toda semana, preencha “Repetir toda semana até” e as datas são criadas de uma vez." },
      { texto: "Depois que o encontro passa, marque “Fui” ou “Não fui”. A carga horária de cada encontro em que você foi entra no total da liga, útil para o certificado e as horas complementares." },
      { texto: "Tarefas da liga (organizar um evento, preparar uma aula) têm prazo e aparecem atrasadas em destaque. As anotações guardam atas e decisões." },
      { texto: "Encontros com data aparecem no cronograma e no “Hoje” do painel, com o nome da liga." },
    ],
    dicas: ["O total de horas é o que você registrou aqui: confira com a declaração oficial da liga.", "Em ações com a comunidade, não registre dados de pacientes ou participantes."],
  },
  {
    id: "pesquisa",
    titulo: "Iniciação científica",
    tom: "lilas",
    resumo: "O projeto de pesquisa com orientação, etapas e prazos, reuniões, leituras, diário e materiais.",
    itens: [
      { texto: "Cadastre o projeto mesmo antes de começar, com a situação “Planejado” e a data de início prevista. Título, tema e orientação podem ser provisórios.", rota: "pesquisa", rotulo: "Iniciação científica" },
      { texto: "Em “Etapas e prazos”, registre entregas, submissão ao comitê de ética, coleta e apresentações. Marque cada etapa quando for cumprida; as datas aparecem no cronograma." },
      { texto: "Registre as reuniões com a orientação; na descrição, a pauta antes e as decisões depois." },
      { texto: "Em “Leituras”, guarde artigos com link (https) e fichamento. Os PDFs vão para a Biblioteca e podem ser ligados ao projeto em “Materiais”." },
      { texto: "Com materiais ligados e a IA configurada, “Conversar com o tutor sobre estes materiais” abre uma conversa já com esses arquivos." },
      { texto: "O “Diário de pesquisa” guarda o que foi feito, dúvidas e resultados, com data: ajuda nos relatórios parciais e finais." },
    ],
    dicas: ["Dados de participantes da pesquisa não devem ser guardados aqui: use só o que o projeto e o comitê de ética permitem, e nunca dados identificáveis."],
  },
  {
    id: "dados",
    titulo: "Seus dados e segurança",
    tom: "salvia",
    resumo: "Tudo fica na sua conta do claude.ai, em espaço privado.",
    itens: [
      { texto: "Exporte seus dados de vez em quando (uma vez por mês, ou antes das provas). O arquivo JSON leva tudo, menos os arquivos enviados e as imagens dos flashcards.", rota: "configuracoes", rotulo: "Exportar dados" },
      { texto: "Para trazer os dados de volta, use “Importar (JSON)” no mesmo lugar: aparece o que tem no arquivo antes de importar, nada é apagado e nada é duplicado. Por padrão, o que já existe aqui é mantido." },
      { texto: "Materiais que voltam de um backup sem o arquivo mostram um aviso: envie o arquivo de novo pela Biblioteca." },
      { texto: "Se compartilhar a plataforma, compartilhe só para visualização: cada pessoa terá a própria plataforma, vazia. Nunca dê acesso de edição." },
      { texto: "Não use dados reais de pacientes (nome, prontuário, foto) em materiais, anotações ou casos." },
      { texto: "Não há chave de API: a IA usa o Claude da sua própria conta." },
    ],
  },
  {
    id: "problemas",
    titulo: "Se algo der errado",
    tom: "rosa",
    resumo: "O que significam os avisos mais comuns.",
    itens: [
      { texto: "“Não está salvando” no alto: a página foi aberta fora do claude.ai, ou sem conexão. Abra pelo link do claude.ai." },
      { texto: "“Limite de uso do plano”: espere o limite renovar e use “Continuar” na apostila. Nada do que já foi gerado se perde." },
      { texto: "“Sendo gerada em outra aba”: feche a outra aba (ou espere uns 2 minutos) e tente de novo." },
      { texto: "Material “sem texto”: é escaneado. Use “Ler com a IA” na página do material." },
      { texto: "Uma seção saiu ruim ou cortada: use “Gerar de novo” nela, ou edite o texto à mão." },
    ],
  },
];

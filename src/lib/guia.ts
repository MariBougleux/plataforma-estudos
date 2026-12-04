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
      { texto: "Coloque seu nome, o nome da plataforma, a cor de destaque, o curso e as suas metas de estudo.", rota: "configuracoes", rotulo: "Configurações" },
      { texto: "Releia o prompt de estudo. Cada mudança vira uma versão nova, e dá para voltar a qualquer uma.", rota: "configuracoes", rotulo: "Inteligência artificial" },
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
    id: "dados",
    titulo: "Seus dados e segurança",
    tom: "salvia",
    resumo: "Tudo fica na sua conta do claude.ai, em espaço privado.",
    itens: [
      { texto: "Exporte seus dados de vez em quando (uma vez por mês, ou antes das provas). O arquivo JSON leva tudo, menos os arquivos enviados.", rota: "configuracoes", rotulo: "Exportar dados" },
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

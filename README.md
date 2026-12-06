# Plataforma pessoal de estudos

Plataforma web para organizar e estudar durante a graduação e depois dela (residência, especialização, concursos):
disciplinas, biblioteca de materiais, estudos gerados por IA, apostilas interativas, banco de questões, simulados,
caderno de erros, flashcards com repetição espaçada, cronograma, desempenho e tutor.

**Onde está publicada:** como artifact no claude.ai, "Meus Estudos"
(<https://claude.ai/artifact/6oDNPc52qth9BTJX4YP7gh>, identificador `2ef1877d-5e1f-4e41-94dc-90ec761e2916`).
Não usa Supabase, Vercel nem chave de API: banco de dados, arquivos e IA são recursos do próprio claude.ai.
**Código-fonte:** <https://github.com/MariBougleux/plataforma-estudos> (ramo `main`, sempre igual ao que está publicado).

O plano completo (arquitetura, páginas, dados, custos e limitações) está em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Status das funcionalidades

Legenda: ✅ operacional · 🔌 depende de configuração externa · 🛠️ a desenvolver

| Área | Status | Fase | Observação |
|---|---|---|---|
| Identidade visual, tema claro/escuro/automático, layout responsivo | ✅ | 1 | Automático acompanha o tema do claude.ai |
| Menu lateral e navegação (computador, tablet, celular) | ✅ | 1 | |
| Guia "Como usar" dentro da plataforma, com o roteiro para começar o semestre | ✅ | 4 | Menu → Como usar |
| Painel com dados reais: progresso, disciplinas, próximas provas, trabalhos pendentes, o dia do cronograma (aulas, avaliações, compromissos, revisões) e o tempo estudado, flashcards para hoje, apostilas, simulados (acertos e em andamento), erros para revisar, acessados recentemente, "continuar estudando" | ✅ | 2, 4, 5, 6 | Nenhum número é fictício |
| Personalização: nome da plataforma, cor de destaque, perfil, preferências de estudo | ✅ | 1 | Salvo na conta do claude.ai, em espaço privado |
| Prompt de estudo salvo, editável, com histórico de versões | ✅ | 1 | Idem |
| Indicador de salvamento e aviso quando nada está sendo salvo | ✅ | 1 | |
| Exportação de dados (JSON) | ✅ | 2, 4, 5, 6, 7, 9 | Todos os cadastros, materiais (com anotações e links), preferências, prompt, apostilas (seções, grifos, notas e versões anteriores), banco de questões, histórico de respostas, simulados, caderno de erros, flashcards (com a agenda do FSRS), cronograma, tempo de estudo, conversas do tutor, ligas acadêmicas e iniciação científica (formato `plataforma-estudos/v7`). Os arquivos enviados e as imagens dos flashcards não entram |
| Cursos (graduação, residência, especialização, concurso…), semestres, disciplinas (cor, ícone, arquivamento), professores, unidades, aulas (status de estudo), avaliações (notas, média ponderada) | ✅ | 2 | Banco do artifact, sem limite de quantidade além do limite do banco (25 mil registros) |
| Biblioteca: envio de PDF, imagens, vídeos, textos, Word e PowerPoint; links e anotações; etiquetas, favoritos, filtros | ✅ | 2 | Arquivos de até 20 MB. De Word e PowerPoint só o texto é guardado (o claude.ai não aceita esses formatos) |
| Leitor de PDF, imagens e vídeos dentro da plataforma; texto de Word/PowerPoint por página/slide | ✅ | 2 | |
| Extração do texto dos arquivos para a busca | ✅ | 2 | PDFs escaneados (só imagem) ficam marcados "sem texto" até serem lidos pela IA |
| Leitura de PDF escaneado e de imagens (fotos de caderno, prints) pela IA | ✅ | 4 | Página por página, em lotes; salva a cada lote e continua de onde parou. Pode haver erros de leitura: o texto fica marcado "lido pela IA" |
| Busca em toda a plataforma, sem diferença de acentos, com trechos e página do PDF | ✅ | 2, 4, 5, 6 | Busca também no texto dos arquivos, nas seções das apostilas, nas questões, nos flashcards, nas ligas e nos projetos de pesquisa |
| Geração de estudos por IA em etapas com o prompt de estudo (itens 1 a 14 e materiais extras), escolha dos materiais e do que gerar, progresso, pausa, "parar agora" e retomada | ✅ | 4 | Usa o Claude da própria conta (autorização do claude.ai na primeira vez), sem chave de API. Só avança com a aba aberta; o texto parcial de uma etapa interrompida não é guardado |
| Separação entre conteúdo dos materiais (com arquivo e página) e conteúdo complementar | ✅ | 4 | A IA não acessa a internet: o complementar e a "Atualização científica" saem marcados como não verificados |
| Apostilas interativas: sumário, tabelas, quadros de destaque, diagramas (Mermaid), grifos em 4 cores, notas, favoritos, seções estudadas, "continuar de onde parou", busca dentro da apostila | ✅ | 4 | Grifos precisam de navegador com CSS Highlight API (Chrome/Edge 105+, Safari 17.2+, Firefox 140+) |
| Questões da apostila (20 objetivas, 5 discursivas, 5 casos) com conferência na hora e gabarito comentado | ✅ | 4, 5 | Na apostila, a conferência não é guardada; o botão "Adicionar ao banco de questões" leva as questões para o banco, onde cada resposta entra no histórico |
| Edição de seções com histórico de versões e restauração; gerar uma seção de novo; incorporar novos materiais | ✅ | 4 | |
| Exportação da apostila em HTML (para ler e imprimir/salvar como PDF) e Markdown | ✅ | 4 | PDF pelo "Imprimir → Salvar como PDF" do navegador, abrindo o HTML baixado |
| Nível do modelo por tarefa (rápido, padrão, avançado) | ✅ | 4 | Nas Configurações → IA |
| Banco de questões: objetivas (2 a 5 alternativas), discursivas e casos clínicos; cadastro manual, geração por IA a partir dos materiais e importação das apostilas (sem duplicar); filtros por disciplina, assunto, subassunto, dificuldade, tipo e situação (inéditas, respondidas, acertadas, erradas, favoritas); histórico de respostas | ✅ | 5 | Questões geradas pela IA podem ter erros: o aviso pede para conferir o gabarito |
| Correção de respostas escritas pela IA e autoavaliação (acertei, em parte, errei) | ✅ | 5 | A IA sugere; quem marca o resultado é a estudante |
| Simulados: uma ou várias disciplinas, assuntos, tipos, dificuldade, quantidade (até 120), questões inéditas/erradas/favoritas, cronômetro, embaralhar questões e alternativas, modo estudo e modo prova, salvar e continuar, resultado com gabarito comentado, refazer as erradas | ✅ | 5 | O cronômetro conta só com o simulado aberto; ao zerar, o simulado é finalizado sozinho. Em branco conta como erro; "em parte" vale metade |
| Caderno de erros automático: alternativa marcada e correta, explicação (pela IA, sob pedido), teoria relacionada nas apostilas, tentativas e histórico, motivo e anotação, revisão direcionada (simulado com os pendentes), questões parecidas pela IA | ✅ | 5 | Sai das pendentes depois de 2 acertos seguidos (ou quando marcada como dominada) |
| Flashcards: baralhos por disciplina, cartões com Markdown e imagem na frente e no verso, criação manual, pela IA (a partir dos materiais), das apostilas (sem duplicar) e de questões ou erros; filtros, suspender, recomeçar | ✅ | 6 | Cartões gerados pela IA sem material de base saem marcados "sem referência verificada" |
| Revisão espaçada com FSRS (Errei, Difícil, Bom, Fácil), com o intervalo de cada nota, atalhos de teclado, desfazer, limite de novos por dia, retenção desejada configurável, previsão dos próximos 7 dias | ✅ | 6 | Algoritmo FSRS-6 (biblioteca `ts-fsrs`), rodando no navegador |
| Cronograma: dia, semana e mês; aulas, provas, trabalhos, seminários, atividades, estudo, revisões, simulados, metas e prazos; compromissos que se repetem toda semana (com dias pulados); concluir; filtro por disciplina; revisões de flashcards previstas | ✅ | 6 | Provas, trabalhos e seminários criados no cronograma são avaliações da disciplina |
| Tempo de estudo: cronômetro (continua contando com a página fechada), registro manual, meta do dia | ✅ | 6 | Pausas não são descontadas sozinhas: o tempo é conferido ao parar |
| Planejador de estudos: tempo disponível por dia da semana, revisões 7, 3 e 1 dia antes das provas, simulado 2 dias antes, aulas a estudar, seções de apostila, caderno de erros e assuntos fracos; prévia com o motivo de cada bloco e avisos do que não coube; refazer sem duplicar | ✅ | 6 | Regras fixas (sem IA): o mesmo cenário sempre dá o mesmo plano |
| Desempenho: acertos geral, por disciplina e por assunto, evolução por dia/semana, tempo de estudo, questões respondidas, flashcards revisados, assuntos com mais dificuldade, erros pendentes, cartões mais esquecidos, progresso das apostilas e histórico de simulados; filtro por período e disciplina; cada gráfico tem tabela | ✅ | 7 | Só números registrados na plataforma; sem dados, aparece estado vazio |
| Tutor: conversas salvas por disciplina, com materiais escolhidos; modos dúvida, explicação, exemplos, caso clínico (fictício), corrigir resposta discursiva, explicar erro, exercícios personalizados, estratégia e lacunas (estes três usam o desempenho real); fontes "só os materiais" ou "materiais e conhecimento geral" (complementar identificado); fonte externa colada pela estudante; "Perguntar ao tutor" no caderno de erros | ✅ | 7 | Sem acesso à internet: fonte externa só a que for colada. A IA não guarda memória entre perguntas: cada pergunta leva as últimas mensagens da conversa |
| Importação de backup: prévia do conteúdo, manter ou substituir os itens que já existem, nada apagado nem duplicado, apostilas com seções, grifos e versões, prompt de estudo e preferências opcionais; aviso de materiais cujo arquivo não está mais guardado | ✅ | 8 | Aceita os backups de todas as versões (formatos v1 a v7) |
| Tela de erro por página (uma falha numa página não derruba a plataforma), foco preso dentro das janelas abertas, contraste das cores revisado (WCAG AA) | ✅ | 8 | Verificado com axe-core em 20 páginas, nos temas claro e escuro |
| Testes de ponta a ponta (9 conjuntos), checagem de rolagem lateral no celular em todas as páginas, revisão de segurança e das bibliotecas | ✅ | 8 | `npm run teste:e2e`; `npm audit` sem vulnerabilidades |
| Ligas acadêmicas: cada liga com sigla, cargo (membro, diretoria, presidência…), ingresso e término previsto; encontros (reuniões, aulas, eventos, ações) que podem se repetir toda semana; presença (fui / não fui); carga horária somada das presenças; tarefas com prazo; anotações | ✅ | 9 | A carga horária é a registrada pela estudante, não um certificado. O cronômetro de estudo não conta tempo de liga |
| Iniciação científica: projeto com orientação, coorientação, modalidade, período, situação e comitê de ética; etapas e prazos, reuniões, tarefas, leituras (link e fichamento), diário de pesquisa; materiais da Biblioteca ligados ao projeto e conversa com o tutor sobre eles | ✅ | 9 | Não guardar dados de participantes da pesquisa. Conversar com o tutor depende da IA configurada |
| Encontros, etapas, reuniões e prazos de tarefas de ligas e pesquisa no cronograma e no "Hoje" do painel, com o nome da liga ou do projeto; concluir pelo cronograma | ✅ | 9, 10 | Editados na página da liga ou do projeto. O filtro por disciplina do cronograma os esconde |
| Levar o cronograma para a agenda do celular: arquivo .ics (próximo mês a 12 meses) para Google Agenda, Calendário do iPhone ou Outlook | ✅ | 10 | Cópia do momento, não sincroniza sozinha: baixar de novo para atualizar. O Google Agenda atualiza os itens já importados; outras agendas podem duplicar. Revisões de flashcards não vão |
| Perfil acadêmico (curso, instituição, semestre, ano de formatura) enviado em toda chamada de IA; textos da IA sem profissão fixa; modelo de prompt de estudo para Fonoaudiologia | ✅ | 10 | O modelo vira uma versão nova do prompt; as anteriores ficam no histórico |

Nenhum item depende hoje de configuração externa (🔌). A IA usa o limite de uso do plano do claude.ai de quem está
usando: quando ele acaba, a geração pausa com um aviso e continua depois, do ponto onde parou.

## Como funciona a publicação

O build gera `dist/index.html` com o código principal, os estilos e as fontes embutidos (o claude.ai só aceita
fontes embutidas na página). As partes pesadas que só algumas telas usam ficam em arquivos próprios, carregados
quando necessário: `dist/assets/` (leitor de PDF, seu worker e a leitura de Word/PowerPoint), `dist/pdfjs/`
(decodificadores e fontes padrão do leitor de PDF) e `dist/mermaid/` (diagramas das apostilas). Junto vai
`dist/fonte/projeto.json`, com todo o código-fonte, como cópia de segurança além do GitHub.

```bash
npm install
npm run publicar:preparar   # build + pacote do código-fonte
```

Depois, publicar todos os arquivos de `dist/` no artifact acima, com os mesmos caminhos (no modo "replace", para
apagar os arquivos de builds anteriores, cujos nomes mudam a cada versão). As capacidades declaradas são `db`, `user`,
`downloads`, `assets` e `sample` (com imagens, para ler escaneados). Regra: capacidade nova é declarada antes de
publicar o código que a usa. Cada publicação vai também como commit no ramo `main` do GitHub.

## Continuar o desenvolvimento em outra sessão

1. Clonar <https://github.com/MariBougleux/plataforma-estudos> (ramo `main`).
2. `npm install`, desenvolver, `npm run publicar:preparar`, republicar e enviar o commit para o `main`.

Sem acesso ao GitHub: ler `fonte/projeto.json` do artifact (um array JSON, um arquivo por linha) e recriar a pasta
com `node scripts/restaurar-fonte.mjs projeto.json plataforma-estudos` (o script também está dentro do JSON).

## Testar no computador

Requisitos: Node.js 20 ou mais recente.

```bash
npm run dev          # http://localhost:5173 com um banco simulado (salvo no navegador)
npm run check        # verificação de tipos (tsc) e de erros comuns (ESLint)
npm run teste:e2e    # build de teste + testes de ponta a ponta com Playwright (tests/e2e/)
```

Os testes de ponta a ponta (`tests/e2e/`) abrem `dist-teste/` num Chromium e percorrem cada fase: configurações,
cursos e biblioteca, geração e leitura de apostilas, banco de questões, simulados e caderno de erros, flashcards,
cronograma e planejador. As amostras (`tests/e2e/amostras/`) são fictícias. Capturas de
tela e arquivos baixados ficam em `tests/e2e/saida/` (fora do git). Rode um só com `node tests/e2e/rodar.cjs apostilas`.
O Playwright precisa estar instalado (já vem nas sessões do Claude Code na nuvem; em outro computador:
`npm i -D playwright && npx playwright install chromium`).

O banco simulado (`src/platform/dev-shim.ts`) e a IA simulada (`src/platform/dev-sample.ts`, respostas fixas
marcadas "TESTE LOCAL", só para testar o fluxo) existem apenas nesses dois modos; o build publicado não os contém.
No console do teste, `window.__iaTeste = { atrasoMs, falharCom: "rate_limited" }` simula lentidão e erros.
Abrindo `dist/index.html` fora do claude.ai, a página funciona mas avisa que nada está sendo salvo.

## Estrutura do código

```
index.html              página base
src/
  main.tsx, App.tsx     início e navegação por âncora (#inicio, #biblioteca, #disciplina-<id>, ...)
  platform/             acesso aos recursos do claude.ai (banco, usuário, downloads, arquivos, IA) e simuladores locais
  components/
    layout/             menu lateral, barra superior, indicador de salvamento
    ui/                 componentes básicos (card, botão, campos, janela, abas, confirmação)
    academic/           formulários e cartões de cursos, disciplinas, aulas e avaliações
    library/            envio de materiais, lista, leitor de PDF
    apostila/           leitor de Markdown, diagramas, seções, questões, painel de geração, diálogos
    pratica/            questão (enunciado, alternativas, gabarito), responder, formulário, gerar com IA, importar
    flashcards/         face do cartão, formulários de baralho e cartão, gerar com IA, importar das apostilas
    agenda/             visualizações do calendário, compromisso, detalhes do item, cronômetro, planejador
    extra/              ligas e pesquisa: formulário de atividade e listas (encontros, etapas, tarefas, leituras, anotações)
    dashboard/          blocos do painel inicial
    settings/           tela de configurações e editor do prompt
  pages/                páginas implementadas
  lib/
    data/               coleções e documentos sincronizados com o banco (salvamento automático), ids, validação
    academic/           tipos, coleções e consultas da estrutura acadêmica
    library/            materiais: envio, extração de texto (PDF, Word, PowerPoint), leitor
    cascade.ts          exclusões em cascata (ex.: disciplina leva aulas e avaliações; o resto só se desliga)
    search.ts, text.ts  busca sem acentos e trechos marcados
    export.ts           exportação completa em JSON
    ai/                 chamada ao Claude, prompt de estudo (versões), regras fixas e montagem do prompt (montar.ts)
    apostila/           tipos, coleções, plano de etapas, prompts, execução, grifos, exportação
    library/ocr.ts      leitura de PDF escaneado e imagens pela IA
    pratica/            banco de questões, histórico, simulados, caderno de erros, importação das apostilas, IA
    flashcards/         baralhos, cartões, FSRS (ts-fsrs), fila do dia, imagens, importação, IA
    agenda/             compromissos, sessões de estudo, datas, ocorrências no calendário, planejador
    extra/              ligas acadêmicas, projetos de iniciação científica e suas atividades
    preferences/        preferências do usuário
    navigation.ts       páginas e itens do menu
    guia.ts             conteúdo da página "Como usar" (atualizar a cada fase)
  styles/, fonts/       estilos e fontes (licença OFL)
scripts/                build em arquivo único, pacote e restauração do código-fonte
tests/e2e/              testes de ponta a ponta (Playwright) e amostras fictícias
docs/                   arquitetura; modelo-de-dados-sql/ guarda o esquema relacional usado como referência
```

## Segurança e privacidade

- Os dados ficam em `data/users/<id da conta>/` no banco do artifact: só a própria pessoa lê e escreve ali,
  nem a dona do artifact vê a área de outra pessoa.
- Os arquivos enviados ficam no armazenamento de arquivos do artifact. O endereço de cada um é um código longo e
  aleatório, guardado só na área privada do banco; quem só visualiza o artifact não consegue listar os arquivos.
  Quem tiver acesso de **edição** ao artifact consegue listá-los: não dê acesso de edição a ninguém.
- Não há chave de API em lugar nenhum: a IA usa o Claude da conta de quem está usando, com autorização pedida
  pelo claude.ai na primeira vez. O que vai para o Claude: o prompt de estudo, o texto dos materiais escolhidos
  (ou as imagens das páginas, na leitura de escaneados) e a orientação digitada.
- Texto gerado pela IA é mostrado como Markdown convertido em elementos da página, nunca como HTML: scripts e
  links que não sejam `https` são descartados.
- Não use dados reais identificáveis de pacientes em materiais, anotações ou casos.

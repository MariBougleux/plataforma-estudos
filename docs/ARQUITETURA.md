# Arquitetura e plano de desenvolvimento

Documento vivo: atualizar a cada fase. Última revisão: Fase 4 (dezembro de 2026).

## 1. Arquitetura

A plataforma é um **artifact do claude.ai**: um site hospedado pelo próprio claude.ai, que usa recursos
oferecidos por ele. Não há servidor próprio, Supabase, Vercel nem chave de API. O código-fonte fica no GitHub
(`MariBougleux/plataforma-estudos`, ramo `main`), que serve só para guardar o código: o site é o artifact.

```
Página (React + TypeScript; index.html com o código principal embutido; leitor de PDF,
        leitura de Word/PowerPoint e diagramas Mermaid em arquivos carregados sob demanda)
   │  window.claude.use(nome) → recursos do claude.ai
   ├── db         banco de documentos; dados de cada pessoa em data/users/<id>/ (privado)
   ├── user       identifica a conta de quem está usando
   ├── downloads  entrega arquivos gerados (exportação JSON, apostilas)
   ├── assets     arquivos enviados: PDF, imagens, vídeos, texto; até 20 MB cada
   └── sample     pede texto ao Claude da conta de quem usa (com imagens, para escaneados);
                  autorização do claude.ai na 1ª vez; nível do modelo rápido/padrão/avançado
```

Fora do claude.ai (arquivo aberto direto), os recursos não existem: a página abre, mas avisa que nada é salvo.
Para testes locais, `src/platform/dev-shim.ts` simula esses recursos (e `dev-sample.ts`, a IA, com respostas fixas
marcadas "TESTE LOCAL"); nenhum dos dois entra no build publicado.

### Decisões

- **Hierarquia:** Programa → Período → Disciplina → Unidade → Aula → Material. "Programa" pode ser graduação,
  residência, especialização ou concurso, então a mesma estrutura serve depois da faculdade. Sem limites de quantidade
  além dos do banco (seção 7).
- **Salvamento:** preferências e prompt são salvos ~0,6 s depois da última alteração. Os cadastros (disciplinas,
  aulas, materiais…) ficam em coleções carregadas inteiras na memória e mantidas em tempo real; cada alteração
  aparece na hora e é gravada em seguida, uma gravação por vez por documento. Alterações locais ainda não gravadas
  têm prioridade sobre o que chega do banco. A barra superior mostra o estado
  (carregando, salvando, tudo salvo, erro, não está salvando).
- **Endereços:** cada página é uma âncora simples (`#inicio`, `#biblioteca`), o único formato que o claude.ai
  repassa. Itens específicos usam o mesmo formato com o código do item: `#periodo-<id>`, `#disciplina-<id>`,
  `#material-<id>` (ids de 12 letras e números).
- **Exclusões em cascata** (`src/lib/cascade.ts`): excluir uma disciplina apaga suas unidades, aulas e avaliações;
  os materiais ficam na Biblioteca, sem disciplina. Excluir uma unidade move as aulas para "sem unidade". Antes de
  excluir, a página diz quantos itens serão afetados.
- **Biblioteca:** o arquivo original vai para `assets` (PDF, imagens, vídeos MP4/WebM, texto). O texto extraído
  (pdf.js para PDF; leitura do XML para Word e PowerPoint) vai como um segundo arquivo JSON, por página ou slide,
  porque passa facilmente do limite de 256 KiB de um documento do banco. Word e PowerPoint não são aceitos pelo
  armazenamento do claude.ai: deles só o texto é guardado, com aviso. Formatos antigos (.doc, .ppt, .xls) e HEIC
  são recusados com orientação (exportar como PDF, salvar como .docx/.pptx, JPEG).
- **Diálogos:** o claude.ai bloqueia alert/confirm/print do navegador; confirmações e janelas são feitas na própria página.
- **Geração longa em etapas** (`src/lib/apostila/`): `plan.ts` monta a lista de etapas, `prompts.ts` o texto de
  cada chamada, `runner.ts` executa uma etapa por vez e salva o resultado ao terminar. Cada chamada leva: prompt de
  estudo (versão ativa), regras da plataforma, perfil da estudante (curso, instituição, semestre, formatura), regras de formato, texto dos materiais (até 150 KB; o que passar
  disso é cortado com aviso na seção) e a tarefa da etapa; o total fica abaixo do limite de 256 KiB do claude.ai.
  - "Pausar" termina a etapa atual e para; "Parar agora" cancela a chamada em andamento (essa etapa volta a
    pendente). Erro numa etapa não para as outras, exceto os que impedem todas (sem autorização, limite de uso
    do plano, IA desligada); não há nova tentativa automática, para não gastar o limite de uso sem a pessoa saber.
  - Uma aba por vez: a apostila guarda qual aba está gerando (renovado a cada 30 s, vale 90 s). Se a página
    fechar, a geração para e continua depois, a partir da primeira etapa não concluída.
  - A análise (item 1) volta em JSON com os assuntos e onde cada um está nos materiais; cada assunto vira uma etapa
    de desenvolvimento teórico (itens 2 a 5). Questões voltam em JSON (objetivas em duas partes de 10) e o
    gabarito comentado (item 14) é montado a partir delas, depois da última seção de questões.
  - "Gerar de novo" refaz uma seção sem usar resposta guardada; "Incorporar materiais" analisa os novos, acrescenta
    o que trazem às seções existentes e cria seções para assuntos novos. A versão anterior de uma seção sempre vai
    para o histórico (edição, regeneração, incorporação, restauração).
- **Leitor da apostila:** o Markdown da IA é convertido em elementos React a partir dos tokens do `marked`
  (nunca HTML): títulos, tabelas, listas, quadros `> [!IMPORTANTE]`, `[!ATENCAO]`, `[!DICA]`, `[!COMPLEMENTAR]`,
  citações `[fonte: arquivo, p. N]` e blocos `mermaid`. Só links `https` são mantidos. Grifos e a busca dentro
  da apostila usam a CSS Custom Highlight API: o texto não é alterado e o grifo guarda o trecho com um pouco de
  contexto antes e depois, para ser reencontrado mesmo se a seção mudar; grifo cujo trecho sumiu continua na lista
  de anotações.
- **Leitura de escaneados** (`src/lib/library/ocr.ts`): cada página do PDF vira uma imagem JPEG (~1,25 megapixel),
  enviada em lotes dentro dos limites de imagens do claude.ai; a resposta (JSON por página) é salva a cada lote como
  texto extraído do material, marcado "lido pela IA", e a leitura continua de onde parou. Imagens são lidas uma a uma.
- **Origem das informações:** cada trecho gerado é marcado como "do material" (arquivo e página) ou "complementar".
  A IA do artifact não acessa a internet: referência externa só se vier de um material enviado; sem isso, o texto
  diz "sem referência verificada". As regras ficam em `src/lib/ai/platform-rules.ts` e vão em toda chamada.
- **Busca:** feita na própria página sobre os dados carregados, sem acento e sem diferenciar maiúsculas; todas as
  palavras precisam aparecer. Inclui o texto extraído dos arquivos (carregado na primeira busca, três por vez) e
  leva à página do PDF onde o trecho aparece. Trechos são exibidos como texto, nunca como HTML.
- **Repetição espaçada:** FSRS-6 (algoritmo aberto e documentado, usado pelo Anki), biblioteca `ts-fsrs` 5.4.2,
  no navegador (`src/lib/flashcards/fsrs.ts`). Notas: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil. Retenção desejada
  configurável (80 a 95%, padrão 90%), intervalo máximo de 100 anos, "fuzz" ligado; passos de aprendizado de
  1 e 10 minutos e de reaprendizado de 10 minutos. Cada cartão guarda a agenda (vencimento, estabilidade,
  dificuldade, repetições, esquecimentos) e as últimas 20 revisões. Fila do dia (`fila.ts`): revisões valem o dia
  inteiro em que vencem; passos de minutos só quando chega a hora (ou até 20 minutos antes, se nada mais sobrou);
  novos até o limite diário, um a cada três revisões.
- **Cronograma** (`src/lib/agenda/`): compromissos próprios (com repetição semanal e dias pulados) somados, só na
  exibição, às avaliações e aulas com data das disciplinas e à previsão do FSRS. Provas, trabalhos e seminários
  continuam sendo avaliações da disciplina (um só lugar para data, nota e peso).
- **Planejador** (`src/lib/agenda/planejador.ts`): regras fixas, sem IA e sem sorteio, explicadas no próprio
  arquivo e na prévia (cada bloco diz o motivo). Tempo livre = disponibilidade do dia da semana − estudo já
  marcado − estimativa dos flashcards; prazo mais próximo primeiro; o que não cabe vira aviso. Os blocos são
  compromissos com origem "planejador": refazer troca só os futuros ainda não feitos.
- **Textos grandes** (texto extraído de PDF, apostilas longas) vão como arquivos (`assets`) ou divididos por seção,
  porque cada documento do banco aceita até 256 KiB.

### Pipeline do estudo dirigido completo (prompt de estudo)

O prompt de estudo pede um documento muito longo. A plataforma divide em etapas, uma por parte do prompt:

| Etapa | Item do prompt | Saída |
|---|---|---|
| 0 | (antes) | Leitura pela IA dos materiais escaneados ainda sem texto |
| 1 | 1. Análise dos materiais | Inventário de assuntos por arquivo/página e sumário da apostila (JSON) |
| 2..n | 2. Desenvolvimento teórico, 3. Medicamentos, 4. Diagnósticos de Enfermagem, 5. Protocolos | Uma etapa por assunto do sumário |
| n+1 | 6. Tabelas comparativas | Seção da apostila |
| n+2 | 7. Casos clínicos e raciocínio clínico | Seção da apostila |
| n+3 | 8. Estratégia para provas | Seção com prioridades |
| n+4 | 9. Atualização científica | Seção "complementar", sinalizada como não verificada (a IA do artifact não pesquisa na internet) |
| n+5 | 10. Revisão final | Quadro de revisão rápida |
| n+6, n+7 | 11. 20 questões objetivas | JSON, em duas etapas de 10 (para a segunda não repetir a primeira) |
| n+8 | 12. 5 discursivas | JSON |
| n+9 | 13. 5 casos clínicos avaliativos | JSON |
| — | 14. Gabarito comentado | Vem junto de cada questão; a apostila mostra o gabarito depois da última seção de questões. "Adicionar ao banco de questões" leva as questões e o gabarito para o banco (Fase 5) |

Os outros tipos (resumo rápido, mapas mentais, fluxogramas, flashcards, revisão de véspera, checklist) usam o
mesmo prompt como base pedagógica, mais uma instrução específica do tipo. Mapas mentais e fluxogramas saem em
Mermaid (texto que vira diagrama).

## 2. Mapa de páginas

Cada página é uma âncora. Implementadas até agora: início, cursos, período, disciplina, biblioteca, material,
busca, estudos com IA, apostilas, apostila, banco de questões, questão, simulados, simulado, caderno de erros,
flashcards, baralho, revisão, cronograma, desempenho, tutor, ligas acadêmicas, liga, iniciação científica,
projeto, como usar e configurações.

| Área | Âncora | Dentro da página |
|---|---|---|
| Início | `#inicio` | |
| Cursos | `#cursos` | cursos com seus semestres; professores |
| Semestre | `#periodo-<id>` | disciplinas ativas e arquivadas |
| Disciplina | `#disciplina-<id>` | abas Aulas (por unidade), Avaliações, Materiais, Estudos com IA, Prática, Sobre |
| Biblioteca | `#biblioteca` | lista com filtros, envio de arquivos |
| Material | `#material-<id>` | leitor (PDF, imagem, vídeo, texto), edição, anotação, leitura pela IA, "gerar estudo", apostilas que o usam |
| Busca | `#busca` | |
| Estudos com IA | `#estudos-ia` | escolher materiais e conteúdos, gerar; gerações em andamento |
| Apostilas | `#apostilas` | lista com busca e filtros (disciplina, situação) |
| Apostila | `#apostila-<id>` | painel da geração, sumário, leitor, grifos, notas, busca, versões, incorporar, exportar |
| Banco de questões | `#questoes` | lista com filtros e busca; nova questão, gerar com a IA, importar das apostilas, simulado com as filtradas |
| Questão | `#questao-<id>` | responder, gabarito, correção pela IA, histórico, teoria relacionada, editar, favoritar, excluir |
| Simulados | `#simulados` | configurar; em andamento; finalizados |
| Simulado | `#simulado-<id>` | fazer (cronômetro, grade de questões, salvar e sair, finalizar); resultado com gabarito, refazer as erradas |
| Caderno de erros | `#caderno-de-erros` | erros pendentes e dominados, filtros, motivo e anotação, explicação da IA, revisão direcionada, questões parecidas |
| Flashcards | `#flashcards` | hoje (para revisar, novos, revisados), próximos 7 dias, baralhos por disciplina, novo cartão/baralho, gerar com a IA, importar das apostilas, configurar a revisão |
| Baralho | `#baralho-<id>` | cartões com filtros (assunto, situação, busca), editar, suspender, recomeçar, excluir; revisar o baralho ou um assunto |
| Revisão | `#revisao` | sessão de revisão (recorte vindo de onde foi aberta: tudo, baralho, disciplina ou assunto) |
| Cronograma | `#cronograma` | cronômetro e meta do dia; dia/semana/mês com filtro por disciplina; novo compromisso; detalhes de cada item; planejador; levar para a agenda (.ics) |
| Desempenho | `#desempenho` | período e disciplina; indicadores, gráficos (com tabela), por disciplina, por assunto, dificuldades, apostilas, simulados |
| Tutor | `#tutor` | lista de conversas e conversa aberta; nova conversa/ajustar (disciplina, materiais, fontes, fonte externa); modo de ajuda |
| Ligas acadêmicas | `#ligas` | ligas com cargo, próximo encontro e carga horária; total de horas |
| Liga | `#liga-<id>` | cargo e período; resumo (carga horária, presença, tarefas); abas Encontros, Tarefas, Anotações; editar, excluir |
| Iniciação científica | `#pesquisa` | projetos com situação, orientação, próxima etapa e leituras |
| Projeto | `#projeto-<id>` | ficha (tema, orientação, modalidade, comitê de ética, objetivo); abas Etapas e prazos, Reuniões, Tarefas, Leituras, Diário de pesquisa, Materiais (com o tutor) |
| Configurações | `#configuracoes` | perfil, aparência, estudo, IA, dados |

## 3. Dados

Tudo da pessoa fica em `data/users/<id>/` no banco do artifact (documentos JSON; caminhos com número par de partes
são documentos, ímpar são coleções).

| Caminho | Conteúdo | Fase |
|---|---|---|
| `perfil` | preferências: nome, curso, aparência, metas | 1 ✅ |
| `prompt` e `prompt/versoes/vN` | versão ativa e versões salvas do prompt (v1 e v2 vêm no código) | 1 ✅ |
| `acad/programas`, `acad/periodos`, `acad/disciplinas`, `acad/professores`, `acad/unidades`, `acad/aulas`, `acad/avaliacoes` | estrutura acadêmica (cada item é um documento) | 2 ✅ |
| `bib/materiais` (+ arquivos em `assets`) | biblioteca; original e texto extraído (JSON) como arquivos; origem do texto (arquivo ou lido pela IA) | 2, 4 ✅ |
| `ia/apostilas` | cada apostila: materiais, conteúdos escolhidos, orientação, etapas e situação da geração, análise, seções estudadas e favoritas, última seção lida | 4 ✅ |
| `ia/apostilas/<id>/secoes`, `.../anotacoes`, `.../versoes` | texto de cada seção (até 150 mil caracteres), grifos e notas, versões anteriores das seções; abertos só quando a apostila é aberta | 4 ✅ |
| `pratica/questoes` | banco de questões (tipo, disciplina, assunto, subassunto, dificuldade, enunciado, alternativas, gabarito, origem, favorita). Ids das importadas: `ap` + código do conteúdo, para não duplicar | 5 ✅ |
| `pratica/historico` | um documento por questão (mesmo id): últimas 60 tentativas (resultado, alternativa, modo, simulado, tempo; texto e correção só nas 10 mais recentes). Fica mesmo se a questão for excluída, para o desempenho | 5 ✅ |
| `pratica/simulados` | configuração, questões e ordem das alternativas, respostas, posição atual, tempo, resultado | 5 ✅ |
| `pratica/erros` | caderno de erros, um documento por questão: vezes errada, última resposta, motivo, anotação, explicação da IA, situação e acertos seguidos | 5 ✅ |
| `flash/baralhos` | baralhos (nome, disciplina, descrição, apostila de origem) | 6 ✅ |
| `flash/cartoes` | cartões: frente, verso, imagens (ids de arquivos em `assets`), assunto, fonte, origem (manual, IA, apostila, questão), suspenso, agenda do FSRS e últimas 20 revisões. Ids dos importados: `fc` + código, para não duplicar | 6 ✅ |
| `flash/dias` | resumo de cada dia de revisão (`dAAAAMMDD`): revisados, novos, notas e tempo; controla o limite de novos por dia | 6 ✅ |
| `agenda/eventos` | compromissos: tipo, título, data, hora, duração, disciplina, repetição semanal (até, dias pulados), ocorrências concluídas, origem (manual ou planejador) e motivo | 6 ✅ |
| `agenda/sessoes` | tempo de estudo: início, fim (vazio = cronômetro rodando), minutos, disciplina, compromisso, descrição, origem (cronômetro ou manual) | 6 ✅ |
| `tutor/conversas` | conversas do tutor, um documento cada: título, disciplina, materiais, política de fontes, fonte externa colada (até 40.000 caracteres) e mensagens (até 200, ou cerca de 180.000 caracteres; depois disso, conversa nova) | 7 ✅ |
| `extra/ligas` | ligas acadêmicas: nome, sigla, cargo (ou outro cargo), ingresso, término previsto, situação, descrição | 9 ✅ |
| `extra/projetos` | projetos de iniciação científica: título, tema, orientação, coorientação, modalidade, início, término, situação, comitê de ética, objetivo, descrição, materiais da Biblioteca | 9 ✅ |
| `extra/atividades` | atividades de uma liga ou projeto (`origem` + `origemId`): tipo (reunião, aula, evento, ação, etapa, coleta, apresentação, tarefa, leitura, anotação), título, data, hora, duração, local, descrição, concluída, presença, carga horária, link (só https). Excluir a liga ou o projeto exclui as suas atividades | 9 ✅ |

O esquema relacional feito antes (38 tabelas, em `docs/modelo-de-dados-sql/`) continua como referência dos campos
de cada entidade.

## 4. Tecnologias

Vite, React 19, TypeScript, Tailwind CSS 4, Lucide (ícones), fontes Fraunces (títulos), Inter (interface) e
Literata (leitura), embutidas. pdf.js (`pdfjs-dist`, leitura e extração de PDF), fflate (abrir .docx/.pptx) e
Mermaid (mapas mentais e fluxogramas), carregados só quando usados; `marked` (leitura do Markdown das apostilas).
As seções são editadas em Markdown, com pré-visualização. `ts-fsrs` 5.4.2 (FSRS-6) nos flashcards. Os gráficos do
desempenho são SVG próprio (`src/components/desempenho/graficos.tsx`), sem biblioteca, cada um com a tabela dos
números.

## 5. Serviços externos

Nenhum. Tudo roda no claude.ai: hospedagem, banco, arquivos e IA.

## 6. Custos

- **Hospedagem, banco e arquivos:** sem custo à parte; fazem parte do claude.ai.
- **IA:** usa o Claude da conta de quem está usando, dentro dos limites de uso do plano dela.
  Não há cobrança por token nem chave de API. Uma apostila completa (itens 1 a 14) faz de 13 a 22 chamadas, conforme
  o número de assuntos; a página mostra a estimativa antes de gerar. Materiais grandes e o nível "avançado"
  consomem mais do limite. Quando o limite acaba, a geração pausa com aviso e continua depois.

## 7. Limitações conhecidas

- **Só funciona dentro do claude.ai,** com a pessoa conectada à conta. Fora dele a página abre, mas não salva.
- **Limites do banco:** até 25.000 documentos no artifact inteiro e 256 KiB por documento. Uso pessoal intenso
  por anos cabe, mas a exportação e a limpeza de itens antigos ficam disponíveis.
- **Arquivos:** até 20 MB cada; o total e a quantidade máxima aparecem na Biblioteca (valores do claude.ai).
  PDF maior precisa ser dividido.
- **Privacidade dos arquivos:** os dados do banco são privados por conta. Os arquivos enviados ficam no
  armazenamento do artifact: cada um tem um endereço longo e aleatório, guardado só na área privada do banco, e
  quem apenas visualiza o artifact não consegue listar os arquivos. Quem tem acesso de **edição** consegue listá-los
  e abri-los; por isso, não dê acesso de edição a ninguém. Compartilhar só para visualização é seguro para os
  arquivos, mas cada pessoa que abrir terá a própria plataforma vazia.
- **IA sem internet:** a seção "Atualização científica" e todo conteúdo complementar saem marcados como não
  verificados; confira em fonte oficial.
- **Conteúdo gerado por IA pode ter erros,** inclusive na leitura de escaneados (letra manuscrita, foto torta):
  as citações de arquivo e página servem para conferir.
- **Materiais muito grandes:** cada chamada leva até 150 KB de texto dos materiais; o que passar disso fica de fora
  daquela etapa, com aviso na seção. Nesses casos, gere apostilas menores (por unidade ou aula).
- **PPTX e DOCX:** só o texto é guardado (imagens e formatação se perdem); para ter o arquivo completo, exportar
  para PDF antes de enviar.
- **Tutor:** a IA do claude.ai recebe uma pergunta por vez; cada pergunta leva os materiais escolhidos (até cerca de
  110 KB de texto), a fonte externa e as últimas mensagens (cerca de 24.000 caracteres). Mensagens mais antigas de
  conversas longas ficam de fora da memória do tutor. Não pesquisa na internet.
- **Desempenho:** "por assunto" depende do assunto cadastrado nas questões; um assunto só entra nas dificuldades com
  3 respostas ou mais. Os flashcards contam por dia de revisão, sem separar por disciplina.
- **Exportação:** o JSON leva todos os cadastros, apostilas, a prática, os flashcards, o cronograma e as conversas
  do tutor, mas não os
  arquivos enviados (cada um é baixado pela página do material) nem as imagens dos flashcards. A importação
  (Configurações → Dados) traz tudo de volta sem apagar nem duplicar; o material cujo arquivo não está mais
  guardado volta como cadastro, com aviso para enviar o arquivo de novo.
- **Geração em etapas** só avança com a página aberta; fechada, pausa e retoma depois. O texto parcial da etapa
  interrompida não é guardado: ela recomeça.
- **Exportação em PDF:** o claude.ai bloqueia a impressão pela página; a apostila é baixada em HTML (com tabelas,
  quadros e diagramas) e, aberta no navegador, vira PDF por "Imprimir → Salvar como PDF". Também em Markdown.
- **Grifos** dependem da CSS Custom Highlight API (Chrome/Edge 105+, Safari 17.2+, Firefox 140+); em navegadores
  sem ela, a apostila avisa e os grifos ficam só na lista de anotações.
- **Questões das apostilas:** a conferência dentro da apostila não fica guardada; para ter histórico, simulados e
  caderno de erros, use "Adicionar ao banco de questões" (e "Levar para os flashcards" na seção de flashcards).
- **Flashcards:** uma imagem por face (até cerca de 350 KB depois de reduzida para 1600 px). A revisão de um cartão
  em aprendizado volta em minutos: com a página fechada, ele espera a próxima sessão.
- **Cronômetro de estudo:** continua contando com a página fechada (fica salvo), mas não sabe das pausas: o tempo é
  conferido e pode ser corrigido ao parar.
- **Planejador:** não conhece horários (só minutos por dia) e não usa IA; os blocos não têm hora marcada. Só
  planeja de hoje até 28 dias.
- **Simulados:** o cronômetro conta só com o simulado aberto (fechar a página pausa). Respostas escritas têm limite
  de tamanho para o simulado caber num documento do banco (4.000 caracteres com até 37 questões; menos em
  simulados maiores, até 1.250 com 120 questões).
- **Correção pela IA** das respostas escritas é uma sugestão; o resultado que conta é o marcado pela estudante.
- **Sem backup automático:** usar a exportação de dados periodicamente.

## 8. Fases

| Fase | Entrega | Status |
|---|---|---|
| 1 | Identidade visual, navegação, dashboard, configurações, prompt de estudo, publicação no claude.ai | ✅ |
| 2 + 3 | Estrutura acadêmica, biblioteca (arquivos), busca, exportação completa | ✅ |
| 4 | IA: geração em etapas, apostilas, leitura de PDF escaneado | ✅ |
| 5 | Questões, simulados, caderno de erros | ✅ |
| 6 | Flashcards (FSRS), cronograma e planejador | ✅ |
| 7 | Desempenho e tutor | ✅ |
| 8 | Testes, segurança, responsividade, acessibilidade, importação de backup | ✅ |
| 9 | Ligas acadêmicas e iniciação científica (com cronograma, busca e backup v7) | ✅ |
| 10 | Perfil do curso nas chamadas de IA, modelo de prompt para Fonoaudiologia, prazos de tarefas no cronograma, exportação para a agenda (.ics) | ✅ |

## 9. Qualidade e segurança

- **Testes:** `npm run check` (TypeScript + ESLint) e `npm run teste:e2e` (Playwright, 7 conjuntos, um por fase, com
  banco, arquivos e IA simulados). O conjunto 07 também roda o axe-core (WCAG 2.1 A/AA, problemas graves e críticos)
  em 20 páginas com dados, nos temas claro e escuro, e confere que nenhuma página rola para o lado a 375 px.
- **Dados de fora são sempre texto:** títulos, textos extraídos e respostas da IA nunca viram HTML. O Markdown da IA
  passa por `markdown.tsx` (sem HTML embutido, só links https, sem imagens remotas); os diagramas usam o Mermaid em
  modo `strict`; o HTML exportado da apostila sai sem scripts, eventos e links não https.
- **Validação na entrada:** tudo o que é gravado ou importado passa pelo `sanitize` da coleção (tipos, tamanhos,
  ids). Itens inválidos de um backup são contados e ignorados.
- **Sem chaves e sem servidores próprios:** a IA, o banco e os arquivos são os do claude.ai, na conta da pessoa.
- **Falhas:** cada página fica dentro de uma tela de erro (`erro-pagina.tsx`); um problema numa página não derruba
  as outras nem afeta os dados salvos.
- **Bibliotecas:** `npm audit` sem vulnerabilidades conhecidas na Fase 8.

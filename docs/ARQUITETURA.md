# Arquitetura e plano de desenvolvimento

Documento vivo: atualizar a cada fase. Última revisão: Fases 2 e 3, versão para o claude.ai (dezembro de 2026).

## 1. Arquitetura

A plataforma é um **artifact do claude.ai**: um site hospedado pelo próprio claude.ai, que usa recursos
oferecidos por ele. Não há servidor próprio, GitHub, Supabase, Vercel nem chave de API.

```
Página (React + TypeScript; index.html com o código principal embutido,
        leitor de PDF e leitura de Word/PowerPoint em arquivos carregados sob demanda)
   │  window.claude.use(nome) → recursos do claude.ai
   ├── db         banco de documentos; dados de cada pessoa em data/users/<id>/ (privado)
   ├── user       identifica a conta de quem está usando
   ├── downloads  entrega arquivos gerados (exportação JSON, apostilas)
   ├── assets     arquivos enviados: PDF, imagens, vídeos, texto; até 20 MB cada
   └── sample     (Fase 4) pergunta ao Claude da conta de quem usa; autorização na 1ª vez
```

Fora do claude.ai (arquivo aberto direto), os recursos não existem: a página abre, mas avisa que nada é salvo.
Para testes locais, `src/platform/dev-shim.ts` simula esses recursos; ele não entra no build publicado.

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
- **Geração longa em etapas:** cada etapa é uma chamada separada ao Claude e o resultado é salvo no banco ao
  terminar. Se a página fechar, a geração para e continua depois da primeira etapa não concluída.
- **Origem das informações:** cada trecho gerado é marcado como "do material" (arquivo e página) ou "complementar".
  A IA do artifact não acessa a internet: referência externa só se vier de um material enviado; sem isso, o texto
  diz "sem referência verificada". As regras ficam em `src/lib/ai/platform-rules.ts` e vão em toda chamada.
- **Busca:** feita na própria página sobre os dados carregados, sem acento e sem diferenciar maiúsculas; todas as
  palavras precisam aparecer. Inclui o texto extraído dos arquivos (carregado na primeira busca, três por vez) e
  leva à página do PDF onde o trecho aparece. Trechos são exibidos como texto, nunca como HTML.
- **Repetição espaçada:** FSRS (algoritmo aberto e documentado, usado pelo Anki), biblioteca `ts-fsrs`.
  Notas: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil.
- **Textos grandes** (texto extraído de PDF, apostilas longas) vão como arquivos (`assets`) ou divididos por seção,
  porque cada documento do banco aceita até 256 KiB.

### Pipeline do estudo dirigido completo (prompt de estudo)

O prompt de estudo pede um documento muito longo. A plataforma divide em etapas, uma por parte do prompt:

| Etapa | Item do prompt | Saída |
|---|---|---|
| 1 | 1. Análise dos materiais | Inventário de assuntos por arquivo/página e sumário da apostila |
| 2..n | 2. Desenvolvimento teórico, 3. Medicamentos, 4. Diagnósticos de Enfermagem, 5. Protocolos | Uma etapa por assunto do sumário |
| n+1 | 6. Tabelas comparativas | Seção da apostila |
| n+2 | 7. Casos clínicos e raciocínio clínico | Seção da apostila |
| n+3 | 8. Estratégia para provas | Seção com prioridades |
| n+4 | 9. Atualização científica | Seção "complementar", sinalizada como não verificada (a IA do artifact não pesquisa na internet) |
| n+5 | 10. Revisão final | Quadro de revisão rápida |
| n+6 | 11. 20 questões objetivas | JSON estruturado → banco de questões |
| n+7 | 12. 5 discursivas | JSON → banco de questões |
| n+8 | 13. 5 casos clínicos avaliativos | JSON → banco de questões |
| n+9 | 14. Gabarito comentado | Ligado às 30 questões; mostrado na apostila depois delas |

Os outros tipos (resumo rápido, mapas mentais, fluxogramas, flashcards, revisão de véspera, checklist) usam o
mesmo prompt como base pedagógica, mais uma instrução específica do tipo. Mapas mentais e fluxogramas saem em
Mermaid (texto que vira diagrama).

## 2. Mapa de páginas

Cada página é uma âncora. Implementadas até agora: início, cursos, período, disciplina, biblioteca, material,
busca e configurações.

| Área | Âncora | Dentro da página |
|---|---|---|
| Início | `#inicio` | |
| Cursos | `#cursos` | cursos com seus semestres; professores |
| Semestre | `#periodo-<id>` | disciplinas ativas e arquivadas |
| Disciplina | `#disciplina-<id>` | abas Aulas (por unidade), Avaliações, Materiais, Sobre |
| Biblioteca | `#biblioteca` | lista com filtros, envio de arquivos |
| Material | `#material-<id>` | leitor (PDF, imagem, vídeo, texto), edição, anotação |
| Busca | `#busca` | |
| Estudos com IA | `#estudos-ia` | nova geração, acompanhamento de uma geração |
| Apostilas | `#apostilas` | leitura, versões |
| Questões | `#questoes` | nova questão, detalhe |
| Simulados | `#simulados` | configurar, fazer, resultado |
| Caderno de erros | `#caderno-de-erros` | |
| Flashcards | `#flashcards` | baralhos, revisão |
| Cronograma | `#cronograma` | dia/semana/mês, planejador |
| Desempenho | `#desempenho` | |
| Tutor | `#tutor` | conversas |
| Configurações | `#configuracoes` | perfil, aparência, estudo, IA, dados |

## 3. Dados

Tudo da pessoa fica em `data/users/<id>/` no banco do artifact (documentos JSON; caminhos com número par de partes
são documentos, ímpar são coleções).

| Caminho | Conteúdo | Fase |
|---|---|---|
| `perfil` | preferências: nome, curso, aparência, metas | 1 ✅ |
| `prompt` e `prompt/versoes/vN` | versão ativa e versões salvas do prompt (v1 e v2 vêm no código) | 1 ✅ |
| `acad/programas`, `acad/periodos`, `acad/disciplinas`, `acad/professores`, `acad/unidades`, `acad/aulas`, `acad/avaliacoes` | estrutura acadêmica (cada item é um documento) | 2 ✅ |
| `bib/materiais` (+ arquivos em `assets`) | biblioteca; original e texto extraído (JSON) como arquivos | 2 ✅ |
| `geracoes`, `geracoes/<id>/etapas` | gerações de IA em etapas | 4 |
| `apostilas`, `apostilas/<id>/secoes`, `.../versoes`, `.../anotacoes` | apostilas | 4 |
| `questoes`, `tentativas`, `simulados`, `notas-de-erro` | prática | 5 |
| `baralhos`, `cartoes`, `revisoes`, `eventos`, `metas`, `sessoes` | flashcards e agenda | 6 |
| `conversas`, `conversas/<id>/mensagens` | tutor | 7 |

O esquema relacional feito antes (38 tabelas, em `docs/modelo-de-dados-sql/`) continua como referência dos campos
de cada entidade.

## 4. Tecnologias

Vite, React 19, TypeScript, Tailwind CSS 4, Lucide (ícones), fontes Fraunces (títulos), Inter (interface) e
Literata (leitura), embutidas. pdf.js (`pdfjs-dist`, leitura e extração de PDF) e fflate (abrir .docx/.pptx), ambos
carregados só quando usados. Próximas fases: `ts-fsrs`, Mermaid (mapas e fluxogramas), um editor de texto rico
para as apostilas e gráficos para o desempenho.

## 5. Serviços externos

Nenhum. Tudo roda no claude.ai: hospedagem, banco, arquivos e IA.

## 6. Custos

- **Hospedagem, banco e arquivos:** sem custo à parte; fazem parte do claude.ai.
- **IA (Fase 4 em diante):** usa o Claude da conta de quem está usando, dentro dos limites de uso do plano dela.
  Não há cobrança por token nem chave de API. Gerações longas (apostila completa) consomem bastante do limite de
  uso; por isso a geração é em etapas, com escolha do nível do modelo (rápido, padrão ou avançado) por tarefa.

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
- **IA sem internet:** a seção "Atualização científica" do prompt sai marcada como não verificada.
- **PDF escaneado:** o texto não é extraível; a IA pode ler as páginas como imagem (mais lento).
- **PPTX e DOCX:** só o texto é guardado (imagens e formatação se perdem); para ter o arquivo completo, exportar
  para PDF antes de enviar.
- **Exportação:** o JSON leva todos os cadastros, mas não os arquivos enviados (cada um é baixado pela página do
  material). Importar um backup fica para a Fase 8.
- **Geração em etapas** só avança com a página aberta; fechada, pausa e retoma depois.
- **Exportação em PDF:** o claude.ai bloqueia a impressão pela página; as apostilas serão exportadas como arquivo
  (HTML pronto para imprimir ou PDF gerado na página).
- **Sem backup automático:** usar a exportação de dados periodicamente.

## 8. Fases

| Fase | Entrega | Status |
|---|---|---|
| 1 | Identidade visual, navegação, dashboard, configurações, prompt de estudo, publicação no claude.ai | ✅ |
| 2 + 3 | Estrutura acadêmica, biblioteca (arquivos), busca, exportação completa | ✅ |
| 4 | IA: geração em etapas, apostilas, leitura de PDF escaneado | próxima |
| 5 | Questões, simulados, caderno de erros | |
| 6 | Flashcards (FSRS), cronograma e planejador | |
| 7 | Desempenho e tutor | |
| 8 | Testes, segurança, responsividade, acessibilidade | |

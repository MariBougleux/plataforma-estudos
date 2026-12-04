## Projeto: plataforma pessoal de estudos

- Leia `README.md` (status, publicação, como continuar) e `docs/ARQUITETURA.md` antes de mudar algo. Trabalhe
  sobre a estrutura existente; não recomece o projeto.
- A plataforma é um artifact do claude.ai (identificador `2ef1877d-5e1f-4e41-94dc-90ec761e2916`). Código-fonte:
  GitHub `MariBougleux/plataforma-estudos`, ramo `main` (commit e push direto no `main` a cada publicação, para o
  GitHub ficar igual ao publicado). Cópia de segurança em `fonte/projeto.json` do artifact
  (`scripts/restaurar-fonte.mjs`).
- Publicar: `npm run publicar:preparar`, depois todos os arquivos de `dist/` com os mesmos caminhos (modo
  "replace": os nomes em `assets/` mudam a cada build). Capacidade nova é declarada antes de publicar o código
  que a usa. Declaradas hoje: db, user, downloads, assets, sample (com imagens).
- Antes de publicar, conferir que `dist/index.html` não contém "TESTE LOCAL" nem `__iaTeste`. Módulos só de teste
  (`src/platform/dev-*.ts`) não podem ter efeitos no nível do módulo (ex.: `Object.assign(...)` exportado): crie
  tudo dentro de funções, senão o build publicado os inclui.
- Partes carregadas sob demanda (`import()`) não podem importar nada do código principal, que fica embutido no
  index.html: o build falha se isso acontecer. Bibliotecas CommonJS nessas partes puxam funções do código
  principal; prefira bibliotecas em ES modules.
- Interface e textos em português do Brasil.
- Nunca mostrar dados fictícios como se fossem reais: sem dados, use estado vazio e indique a fase.
- Dados da pessoa sempre em `data/users/<id>/` (privado). Sem chaves de API em lugar nenhum.
- O claude.ai bloqueia alert/confirm/print e downloads diretos: use diálogos na página e `src/platform/files.ts`.
- Endereços só como âncora simples (`#nome` ou `#tipo-<id>`), nunca `#/caminho` nem parâmetros.
- Texto que vem dos dados (títulos, trechos, texto extraído) é sempre exibido como texto, nunca como HTML.
  Markdown da IA passa por `src/components/apostila/markdown.tsx` (tokens do `marked` → React; só links https).
- IA: toda chamada passa por `src/lib/ai/` e `src/lib/apostila/prompts.ts` (prompt de estudo + regras da
  plataforma; prática e flashcards montam na mesma ordem com `src/lib/ai/montar.ts`). Sem novas tentativas automáticas; erro explicado à pessoa; nada simulado no build publicado.
- Antes de publicar: `npm run check` (tsc + ESLint) e `npm run teste:e2e` (Playwright sobre `dist-teste/`, com banco,
  arquivos e IA simulados). Funcionalidade nova ganha verificações num teste de `tests/e2e/` (um arquivo por fase).
- Prática: toda resposta (avulsa ou em simulado) passa por `registrarTentativa` (`src/lib/pratica/registro.ts`),
  que grava o histórico e o caderno de erros. Em branco não é registrado.
- Flashcards: toda nota passa por `avaliar` (`src/lib/flashcards/fsrs.ts`) e `registrarNoDia`; o planejador
  (`src/lib/agenda/planejador.ts`) é determinístico: mudar regra = atualizar o comentário do topo e a prévia.
- Funcionalidade nova também entra no guia (`src/lib/guia.ts`), em passos curtos.
- Ao concluir uma fase, atualizar a tabela de status do README e a seção 8 de `docs/ARQUITETURA.md`.

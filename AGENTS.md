## Projeto: plataforma pessoal de estudos

- Leia `README.md` (status, publicação, como continuar) e `docs/ARQUITETURA.md` antes de mudar algo. Trabalhe
  sobre a estrutura existente; não recomece o projeto.
- A plataforma é um artifact do claude.ai (identificador `2ef1877d-5e1f-4e41-94dc-90ec761e2916`). Sem GitHub:
  o código-fonte publicado está em `fonte/projeto.json` do artifact; restaure com `scripts/restaurar-fonte.mjs`.
- Publicar: `npm run publicar:preparar`, depois todos os arquivos de `dist/` com os mesmos caminhos (modo
  "replace": os nomes em `assets/` mudam a cada build). Capacidade nova (sample, na Fase 4) é declarada antes de
  publicar o código que a usa. Declaradas hoje: db, user, downloads, assets.
- Partes carregadas sob demanda (`import()`) não podem importar nada do código principal, que fica embutido no
  index.html: o build falha se isso acontecer. Bibliotecas CommonJS nessas partes puxam funções do código
  principal; prefira bibliotecas em ES modules.
- Interface e textos em português do Brasil.
- Nunca mostrar dados fictícios como se fossem reais: sem dados, use estado vazio e indique a fase.
- Dados da pessoa sempre em `data/users/<id>/` (privado). Sem chaves de API em lugar nenhum.
- O claude.ai bloqueia alert/confirm/print e downloads diretos: use diálogos na página e `src/platform/files.ts`.
- Endereços só como âncora simples (`#nome` ou `#tipo-<id>`), nunca `#/caminho` nem parâmetros.
- Texto que vem dos dados (títulos, trechos, texto extraído) é sempre exibido como texto, nunca como HTML.
- Testes locais: `npm run build:teste` e Playwright sobre `dist-teste/` (banco e arquivos simulados).
- Ao concluir uma fase, atualizar a tabela de status do README e a seção 8 de `docs/ARQUITETURA.md`.

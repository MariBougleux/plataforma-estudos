/** Fase 5: banco de questões, respostas, simulados (estudo e prova), caderno de erros, busca, painel e exportação. */
const fs = require("fs");
const { devices } = require("playwright");
const { novaPagina } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const { p, erros } = await novaPagina(browser);
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(500);
  };
  const dlg = () => p.getByRole("dialog");
  const main = () => p.locator("main");
  const texto = async () => (await main().textContent()) ?? "";
  const confirmar = async (botao, pergunta) => {
    await main().getByRole("button", { name: botao }).first().click();
    await main().getByRole("group", { name: pergunta }).getByRole("button", { name: botao }).click();
    await p.waitForTimeout(400);
  };

  // Disciplina mínima
  await go("#cursos");
  await p.getByRole("button", { name: "Novo curso" }).first().click();
  await dlg().getByLabel("Nome").fill("Graduação em Enfermagem");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.getByRole("button", { name: /Adicionar semestre/ }).click();
  await dlg().getByLabel("Nome").fill("3º semestre");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.getByRole("link", { name: /3º semestre/ }).first().click();
  await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Nova disciplina" }).first().click();
  await dlg().getByLabel("Nome", { exact: true }).fill("Semiologia");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(300);

  // ---- Banco de questões: cadastro manual ----
  log("banco de questões");
  await go("#questoes");
  check((await texto()).includes("O banco ainda está vazio"), "banco vazio mostra orientação");
  check((await p.locator("main").getByText("Fase 5").count()) === 0, "página real (sem aviso de fase)");
  await p.getByRole("button", { name: "Nova questão" }).click();
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Sinais vitais");
  await dlg().getByLabel("Subassunto").fill("Pressão arterial");
  await dlg().getByLabel("Dificuldade").selectOption("facil");
  await dlg().getByLabel("Enunciado").fill("Qual é o valor de referência da **pressão arterial** normal em adultos?");
  const alts = ["Até 140/90 mmHg", "Até 130/85 mmHg", "Até 120/80 mmHg", "Até 100/60 mmHg"];
  for (let i = 0; i < 4; i++) await dlg().getByLabel(`Alternativa ${"ABCD"[i]}`, { exact: true }).fill(alts[i]);
  await dlg().getByLabel("A alternativa C é a correta").check();
  await dlg().getByLabel("Comentário (gabarito comentado)").fill("Valor de referência para adultos.");
  await dlg().getByRole("button", { name: "Adicionar ao banco" }).click();
  await p.waitForTimeout(500);
  check(/#questao-/.test(p.url()), "salvar abre a página da questão");
  const urlObjetiva = p.url();
  check((await main().locator("strong").filter({ hasText: "pressão arterial" }).count()) > 0, "enunciado em Markdown");

  // Responder errado, depois certo
  await main().locator("label[data-alternativa=B]").click();
  await main().getByRole("button", { name: "Conferir" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("Resposta errada") && (await texto()).includes("A correta é a C"), "resposta errada mostra a correta");
  check((await main().locator("[data-gabarito]").count()) === 1, "gabarito comentado aparece depois de conferir");
  check((await texto()).includes("1 tentativa"), "histórico registra a tentativa");
  check((await texto()).includes("No caderno de erros"), "erro foi para o caderno");
  await p.screenshot({ path: `${OUT}/01-questao-errada.png`, fullPage: true });
  await main().getByRole("button", { name: "Responder de novo" }).click();
  await main().locator("label[data-alternativa=C]").click();
  await main().getByRole("button", { name: "Conferir" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("Resposta certa"), "resposta certa");
  check((await texto()).includes("2 tentativas · 50% de acerto"), "histórico com percentual");
  await main().getByRole("button", { name: "Favoritar" }).click();

  // Editar
  await main().getByRole("button", { name: "Editar" }).click();
  await dlg().getByLabel("Comentário (gabarito comentado)").fill("Valor de referência para adultos (editado).");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("editada em"), "edição registrada");

  // Discursiva com correção da IA
  log("discursiva");
  await go("#questoes");
  await p.getByRole("button", { name: "Nova questão" }).click();
  await dlg().getByRole("radio", { name: "Discursiva" }).check({ force: true });
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Sinais vitais");
  await dlg().getByLabel("Enunciado").fill("Explique como aferir a frequência respiratória.");
  await dlg().getByLabel("Resposta-modelo").fill("Contar as incursões em 1 minuto, sem avisar o paciente.");
  await dlg().getByLabel("Critérios de correção").fill("Tempo de 1 minuto\nNão avisar o paciente");
  await dlg().getByRole("button", { name: "Adicionar ao banco" }).click();
  await p.waitForTimeout(500);
  await main().getByLabel("Sua resposta").fill("Conto por 30 segundos e multiplico por 2.");
  await main().getByRole("button", { name: "Ver o gabarito e avaliar" }).click();
  check((await texto()).includes("Critérios de correção"), "gabarito da discursiva com critérios");
  await main().getByRole("button", { name: "Corrigir com a IA" }).click();
  await p.waitForSelector("text=correção simulada", { timeout: 8000 });
  check((await texto()).includes("sugere “Acertei em parte”"), "IA sugere um resultado");
  await p.screenshot({ path: `${OUT}/02-discursiva-correcao.png`, fullPage: true });
  await main().locator("[data-autoavaliacao]").getByRole("button", { name: "Acertei em parte" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("Certa em parte"), "autoavaliação registrada");
  await main().getByText("Ver a resposta e a correção da IA").click();
  check((await texto()).includes("Conto por 30 segundos"), "histórico guarda o texto escrito");

  // Gerar com a IA
  log("gerar com a IA");
  await go("#questoes");
  await p.getByRole("button", { name: "Gerar com a IA" }).click();
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Temperatura");
  await dlg().getByLabel("Quantidade").selectOption("3");
  await dlg().getByRole("button", { name: /^Gerar 3/ }).click();
  await p.waitForSelector("text=3 questões geradas", { timeout: 10000 });
  check((await texto()).includes("5 questões"), "banco com 5 questões");
  const chamadas = await p.evaluate(() => window.__iaTeste?.chamadas ?? []);
  check(chamadas.some((c) => c.tarefa.includes("PROMPT DE ESTUDO")), "chamada leva o prompt de estudo");
  await p.screenshot({ path: `${OUT}/03-banco.png`, fullPage: true });

  // Filtros
  await main().getByLabel("Situação").selectOption("ineditas");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 3, "filtro inéditas");
  await main().getByLabel("Situação").selectOption("favoritas");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 1, "filtro favoritas");
  await main().getByLabel("Situação").selectOption("erradas");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 1, "filtro erradas (última resposta não foi certa)");
  await main().getByLabel("Situação").selectOption("todas");
  await main().getByLabel("Tipo").selectOption("objetiva");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 4, "filtro por tipo");
  await main().getByLabel("Assunto", { exact: true }).selectOption("Sinais vitais");
  await main().getByLabel("Subassunto").selectOption("Pressão arterial");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 1, "filtro por assunto e subassunto");
  await main().getByRole("button", { name: "Limpar filtros" }).click();
  await main().getByLabel("Buscar questões").fill("frequencia respiratoria");
  check((await main().locator('ul[aria-label="Questões"] > li').count()) === 1, "busca sem acento");

  // ---- Simulado no modo prova ----
  log("simulado modo prova");
  await go("#simulados");
  await main().getByLabel("Quais questões").selectOption("ineditas");
  await main().getByRole("radio", { name: /Modo prova/ }).check();
  await main().getByLabel("Quantidade").fill("3");
  check((await texto()).includes("3 questões disponíveis"), "conta as questões disponíveis");
  await p.screenshot({ path: `${OUT}/04-simulado-config.png`, fullPage: true });
  await main().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(500);
  check(/#simulado-/.test(p.url()), "simulado aberto");
  const urlProva = p.url();
  check((await texto()).includes("Questão 1 de 3"), "mostra a posição");
  await main().locator("label[data-alternativa=A]").click(); // A nunca é a correta nas geradas pelo teste
  check((await main().getByRole("button", { name: "Conferir" }).count()) === 0, "modo prova não confere na hora");
  await main().getByRole("button", { name: /Próxima/ }).click();
  await p.waitForTimeout(200);
  check((await texto()).includes("Questão 2 de 3"), "avança");
  await p.screenshot({ path: `${OUT}/05-simulado-prova.png`, fullPage: true });
  await main().getByRole("button", { name: "Salvar e sair" }).click();
  await p.waitForTimeout(400);
  check((await texto()).includes("1/3 respondidas"), "salvo incompleto aparece em andamento");
  await p.goto(urlProva);
  await p.reload();
  await p.waitForTimeout(800);
  check((await texto()).includes("Questão 2 de 3"), "continua de onde parou (após recarregar)");
  await confirmar("Finalizar", /^Finalizar/);
  check((await main().locator("[data-nota]").textContent())?.trim() === "0%", "nota calculada");
  check((await texto()).includes("Em branco") && (await main().getByRole("tab", { name: /Em branco/ }).textContent()).includes("2"), "em branco contado");
  check((await main().locator("[data-gabarito]").count()) === 3, "gabarito comentado de todas no resultado");
  await p.screenshot({ path: `${OUT}/06-simulado-resultado.png`, fullPage: true });
  await main().getByRole("button", { name: /Refazer as erradas \(1\)/ }).click();
  await p.waitForTimeout(500);
  check(p.url() !== urlProva && (await texto()).includes("Questão 1 de 1"), "refazer as erradas cria simulado novo");

  // ---- Caderno de erros ----
  log("caderno de erros");
  await go("#caderno-de-erros");
  const nErros = await main().locator('ul[aria-label="Erros"] > li').count();
  log("erros pendentes:", nErros);
  check(nErros >= 3, "erros registrados sozinhos (objetiva, discursiva e simulado)");
  await p.screenshot({ path: `${OUT}/08-caderno.png`, fullPage: true });
  const item = main().locator('ul[aria-label="Erros"] > li').filter({ hasText: "pressão arterial" });
  check((await item.textContent()).includes("1/2 acertos seguidos"), "acertos seguidos contados");
  await item.getByRole("button").first().click();
  await p.waitForTimeout(200);
  check((await item.locator("label[data-alternativa=B]").getAttribute("class")).includes("danger"), "mostra a alternativa marcada errada");
  await item.getByText("Falta de atenção").click();
  await item.getByLabel("Anotação").fill("Ler o enunciado até o fim.");
  await item.getByLabel("Anotação").blur();
  await item.getByRole("button", { name: "Explicar o erro com a IA" }).click();
  await p.waitForSelector("text=explicação simulada do erro", { timeout: 8000 });
  check((await item.textContent()).includes("Por que você errou"), "explicação da IA salva no caderno");
  await p.screenshot({ path: `${OUT}/09-caderno-detalhe.png`, fullPage: true });
  await item.getByRole("button", { name: "Marcar como dominada" }).click();
  await p.waitForTimeout(300);
  check((await main().locator('ul[aria-label="Erros"] > li').count()) === nErros - 1, "dominada sai das pendentes");
  await main().getByLabel("Situação").selectOption("dominada");
  check((await main().locator('ul[aria-label="Erros"] > li').filter({ hasText: "Falta de atenção" }).count()) === 1, "motivo anotado aparece na lista");
  await main().getByLabel("Situação").selectOption("pendente");
  await main().getByRole("button", { name: /Revisão direcionada/ }).click();
  await p.waitForTimeout(500);
  check(/#simulado-/.test(p.url()) && (await texto()).includes("Revisão do caderno de erros"), "revisão direcionada vira simulado");

  // ---- Simulado no modo estudo ----
  log("simulado modo estudo");
  await go("#simulados");
  await main().getByRole("radio", { name: /Modo estudo/ }).check();
  await main().getByLabel("Quantidade").fill("2");
  await main().getByRole("checkbox", { name: "Discursiva" }).check({ force: true });
  await main().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(500);
  for (let i = 0; i < 2; i++) {
    if (await main().locator("label[data-alternativa=A]").count()) {
      await main().locator("label[data-alternativa=A]").click();
      await main().getByRole("button", { name: "Conferir" }).click();
      await p.waitForTimeout(200);
      check((await main().locator("[data-gabarito]").count()) === 1, "modo estudo mostra o gabarito na hora");
    } else {
      await main().getByLabel("Sua resposta").fill("Resposta no simulado.");
      await main().getByRole("button", { name: "Ver o gabarito e avaliar" }).click();
      await main().locator("[data-autoavaliacao]").getByRole("button", { name: "Acertei", exact: true }).click();
    }
    if (i === 0) await main().getByRole("button", { name: /Próxima/ }).click();
  }
  await p.screenshot({ path: `${OUT}/07-simulado-estudo.png`, fullPage: true });
  await confirmar("Finalizar", /^Finalizar/);
  check((await main().locator("[data-nota]").count()) === 1, "simulado de estudo finalizado");

  // ---- Integrações ----
  log("painel, disciplina, busca, exportação");
  await go("#inicio");
  check(/\d+%/.test((await main().getByRole("link", { name: /Acertos nos simulados/ }).textContent()) ?? ""), "painel com acertos reais dos simulados");
  check((await main().getByRole("link", { name: /Erros para revisar/ }).count()) === 1, "painel com erros para revisar");
  await p.screenshot({ path: `${OUT}/10-painel.png`, fullPage: true });
  await go("#cursos");
  await p.getByRole("link", { name: /3º semestre/ }).first().click();
  await p.getByRole("link", { name: /Semiologia/ }).first().click();
  await p.getByRole("tab", { name: /Prática/ }).click();
  check((await texto()).includes("Questões no banco5"), "aba Prática da disciplina");
  await go("#busca");
  await main().getByRole("searchbox").fill("frequência respiratória");
  await p.waitForTimeout(400);
  check((await texto()).includes("Questões"), "busca encontra questões");
  await go("#configuracoes");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.getByRole("button", { name: /Exportar/ }).first().click()]);
  const j = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  check(j.formato === "plataforma-estudos/v6" && j.pratica.questoes.length === 5 && j.pratica.simulados.length >= 3 && j.pratica.cadernoDeErros.length >= 3, "exportação inclui a prática");

  // Excluir questão: sai do banco e do caderno; histórico fica
  await p.goto(urlObjetiva);
  await p.waitForTimeout(500);
  await confirmar("Excluir", "Excluir esta questão?");
  check(/#questoes$/.test(p.url()) && (await texto()).includes("4 questões"), "questão excluída");

  // Celular
  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  m.on("pageerror", (e) => erros.push("celular: " + e.message));
  await m.goto(url + "#simulados");
  await m.waitForTimeout(800);
  await m.screenshot({ path: `${OUT}/11-celular-simulados.png`, fullPage: true });
  return erros;
};

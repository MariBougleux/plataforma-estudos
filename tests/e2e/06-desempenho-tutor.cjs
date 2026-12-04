/** Fase 7: desempenho (números reais, filtros, gráficos com tabela) e tutor (conversas, modos, fontes, persistência). */
const { novaPagina, AMOSTRAS } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const { p, erros } = await novaPagina(browser);
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(500);
  };
  const dlg = () => p.getByRole("dialog");
  const main = () => p.locator("main");
  const texto = async () => (await main().textContent()) ?? "";
  const tile = async (nome) => (await main().locator(`[data-tile="${nome}"]`).textContent()) ?? "";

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
  for (const nome of ["Semiologia", "Farmacologia"]) {
    await p.getByRole("button", { name: "Nova disciplina" }).first().click();
    await dlg().getByLabel("Nome", { exact: true }).fill(nome);
    await dlg().getByRole("button", { name: "Salvar" }).click();
    await p.waitForTimeout(300);
  }

  // ---- Desempenho vazio ----
  log("desempenho vazio");
  await go("#desempenho");
  check((await main().getByRole("heading", { name: "Desempenho" }).count()) === 1 && (await main().getByText("Fase 7").count()) === 0, "desempenho é página real");
  check((await texto()).includes("Ainda não há o que medir"), "sem dados: orientação, nenhum número inventado");
  check((await main().locator("[data-tile]").count()) === 0, "sem dados: nenhum indicador");

  // ---- Material para o tutor ----
  await go("#biblioteca");
  await p.getByRole("button", { name: "Enviar arquivos" }).click();
  await dlg().locator("input[type=file]").setInputFiles(`${AMOSTRAS}/resumo-diureticos.txt`);
  await p.waitForTimeout(300);
  const discSel = dlg().getByLabel("Disciplina");
  if (await discSel.count()) await discSel.selectOption({ label: "Semiologia" });
  await dlg().getByRole("button", { name: /^Enviar/ }).click();
  await p.waitForFunction(() => !document.querySelector("[role=dialog]")?.textContent?.includes("Enviando…"), null, { timeout: 30000 });
  await p.waitForTimeout(1000);
  const fechar = dlg().getByRole("button", { name: /Fechar|Concluir|OK/ });
  if (await fechar.count()) await fechar.first().click();
  await p.waitForTimeout(300);

  // ---- Dados reais: uma questão respondida 3 vezes (1 certa) ----
  log("registrando dados");
  await go("#questoes");
  await p.getByRole("button", { name: "Nova questão" }).click();
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Sinais vitais");
  await dlg().getByLabel("Enunciado").fill("Qual é o valor de referência da pressão arterial normal em adultos?");
  const alts = ["Até 140/90 mmHg", "Até 130/85 mmHg", "Até 120/80 mmHg", "Até 100/60 mmHg"];
  for (let i = 0; i < 4; i++) await dlg().getByLabel(`Alternativa ${"ABCD"[i]}`, { exact: true }).fill(alts[i]);
  await dlg().getByLabel("A alternativa C é a correta").check();
  await dlg().getByRole("button", { name: "Adicionar ao banco" }).click();
  await p.waitForTimeout(500);
  for (const [i, letra] of ["B", "D", "C"].entries()) {
    if (i) await main().getByRole("button", { name: "Responder de novo" }).click();
    await main().locator(`label[data-alternativa=${letra}]`).click();
    await main().getByRole("button", { name: "Conferir" }).click();
    await p.waitForTimeout(300);
  }
  check((await texto()).includes("3 tentativas · 33% de acerto"), "três respostas registradas");

  await go("#cronograma");
  await main().getByRole("button", { name: "Registrar tempo" }).click();
  await dlg().getByText("Registrar tempo de estudo").waitFor();
  await dlg().getByLabel("Minutos", { exact: true }).fill("40");
  await p.waitForFunction(() => !document.querySelector("[role=dialog] button[type=submit]")?.disabled);
  const discTempo = dlg().getByLabel("Disciplina");
  if (await discTempo.count()) await discTempo.selectOption({ label: "Semiologia" });
  await dlg().getByRole("button", { name: "Registrar" }).click();
  await p.waitForTimeout(300);

  // ---- Desempenho com dados ----
  log("desempenho com dados");
  await go("#desempenho");
  check((await tile("Acertos")).includes("33%") && (await tile("Acertos")).includes("3 respostas"), "acertos: 33% em 3 respostas");
  check((await tile("Questões respondidas")).includes("1"), "uma questão respondida");
  check((await tile("Tempo de estudo")).includes("40 min"), "tempo de estudo de 40 min");
  check((await tile("Flashcards revisados")).includes("—"), "flashcards sem revisão: traço, não zero inventado");
  check(((await main().locator("[data-tabela=disciplinas]").textContent()) ?? "").includes("Semiologia"), "tabela por disciplina");
  check(((await main().locator("[data-tabela=assuntos]").textContent()) ?? "").includes("Sinais vitais"), "lista por assunto");
  check(((await main().locator("[data-dificuldades]").textContent()) ?? "").includes("Sinais vitais"), "assunto com menos de 60% aparece em dificuldades");
  const fig = main().locator("[data-grafico^='Acertos por']");
  check((await fig.locator("svg").count()) >= 1, "gráfico de acertos desenhado");
  await fig.getByRole("button", { name: "Ver tabela" }).click();
  check((await fig.locator("table").count()) === 1 && ((await fig.locator("table").textContent()) ?? "").includes("33%"), "gráfico vira tabela com os números");
  await fig.getByRole("button", { name: "Ver gráfico" }).click();
  await p.screenshot({ path: `${OUT}/01-desempenho.png`, fullPage: true });

  await main().getByLabel("Disciplina").selectOption({ label: "Farmacologia" });
  await p.waitForTimeout(300);
  check((await tile("Acertos")).includes("Nenhuma resposta no período"), "filtro por disciplina sem respostas");
  check((await tile("Tempo de estudo")).includes("—"), "filtro também vale para o tempo");
  await main().getByLabel("Disciplina").selectOption({ index: 0 });
  await main().getByRole("button", { name: "7 dias" }).click();
  await p.waitForTimeout(200);
  check((await main().getByRole("button", { name: "7 dias" }).getAttribute("aria-pressed")) === "true", "período selecionado");

  // ---- Tutor a partir do caderno de erros ----
  log("tutor");
  await go("#caderno-de-erros");
  await main().getByRole("button", { name: /pressão arterial/ }).first().click();
  await p.waitForTimeout(300);
  await main().getByRole("button", { name: "Perguntar ao tutor" }).click();
  await p.waitForTimeout(500);
  check(p.url().endsWith("#tutor"), "abre o tutor");
  check((await dlg().count()) === 1 && ((await dlg().textContent()) ?? "").includes("Nova conversa com o tutor"), "abre nova conversa");
  check((await dlg().getByLabel("Disciplina", { exact: true }).inputValue()) !== "", "disciplina da questão já escolhida");
  await dlg().getByRole("radio", { name: /Só os materiais/ }).check();
  check(await dlg().getByRole("button", { name: "Começar" }).isDisabled(), "só os materiais sem material: não começa");
  check(((await dlg().textContent()) ?? "").includes("escolha pelo menos um material"), "explica por que não começa");
  await dlg().getByRole("checkbox", { name: /Resumo diureticos/i }).check();
  await dlg().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(400);
  const caixa = main().getByLabel("Sua mensagem");
  check(((await caixa.inputValue()) ?? "").includes("Errei esta questão") && ((await caixa.inputValue()) ?? "").includes("Marquei: D. Gabarito: C."), "pergunta do erro já preenchida");
  check((await main().getByLabel("Tipo de ajuda").inputValue()) === "erro", "modo: explicar um erro");
  await main().getByRole("button", { name: "Enviar" }).click();
  await p.waitForFunction(() => document.querySelectorAll("[data-msg=tutor]").length === 1, null, { timeout: 15000 });
  let resp = (await main().locator("[data-msg=tutor]").last().textContent()) ?? "";
  check(resp.includes("tutor (Explicar um erro)") && resp.includes("Materiais: sim") && resp.includes("Histórico: não") && resp.includes("Política: só materiais") && resp.includes("Desempenho: não"), "primeira resposta: materiais, sem histórico, só materiais");
  check((await main().locator("[data-msg=tutor] .callout, [data-msg=tutor] [data-callout]").count()) + (resp.includes("Dica simulada") ? 1 : 0) >= 1, "resposta em Markdown com quadro");
  check(((await main().locator("[data-conversas]").textContent()) ?? "").includes("Errei esta questão"), "título vem da primeira pergunta");

  await main().getByLabel("Tipo de ajuda").selectOption("lacunas");
  await caixa.fill("O que eu mais preciso revisar?");
  await caixa.press("Control+Enter");
  await p.waitForFunction(() => document.querySelectorAll("[data-msg=tutor]").length === 2, null, { timeout: 15000 });
  resp = (await main().locator("[data-msg=tutor]").last().textContent()) ?? "";
  check(resp.includes("Identificar lacunas") && resp.includes("Desempenho: sim") && resp.includes("Histórico: sim"), "lacunas usam o desempenho real e o histórico");
  await p.screenshot({ path: `${OUT}/02-tutor.png`, fullPage: true });

  // Persistência
  await p.reload();
  await p.waitForTimeout(800);
  await go("#tutor");
  const item = main().locator("[data-conversas] button").first();
  check(((await item.textContent()) ?? "").includes("4 mensagens"), "conversa salva com 4 mensagens");
  await item.click();
  check((await main().locator("[data-msg]").count()) === 4, "mensagens restauradas");

  // Fonte externa, conhecimento geral
  log("fonte externa");
  await main().getByRole("button", { name: "Nova conversa" }).click();
  await dlg().getByLabel("Título").fill("Protocolo de sepse");
  await dlg().getByRole("radio", { name: /Materiais e conhecimento geral/ }).check();
  await dlg().getByText("Fonte externa (opcional)").click();
  await dlg().getByLabel("Nome da fonte").fill("Protocolo institucional fictício");
  await dlg().getByLabel("Texto da fonte").fill("Coletar lactato e hemoculturas na primeira hora.");
  await dlg().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(300);
  check(((await main().locator("[data-fontes]").textContent()) ?? "").includes("fonte externa: Protocolo institucional fictício"), "cabeçalho mostra a fonte externa");
  await main().getByLabel("Sua mensagem").fill("O que fazer na primeira hora?");
  await main().getByRole("button", { name: "Enviar" }).click();
  await p.waitForFunction(() => document.querySelectorAll("[data-msg=tutor]").length === 1, null, { timeout: 15000 });
  resp = (await main().locator("[data-msg=tutor]").last().textContent()) ?? "";
  check(resp.includes("Fonte externa: sim") && resp.includes("Materiais: não") && resp.includes("Política: materiais e geral"), "fonte externa e conhecimento geral");
  check(((await main().locator("[data-conversas]").textContent()) ?? "").includes("Protocolo de sepse"), "título escolhido mantido");

  // Excluir
  await main().getByRole("button", { name: "Excluir a conversa" }).click();
  await main().getByRole("group", { name: "Excluir esta conversa?" }).getByRole("button", { name: "Excluir" }).click();
  await p.waitForTimeout(300);
  check((await main().locator("[data-conversas] li").count()) === 1, "conversa excluída");

  // Exportação inclui as conversas
  await go("#configuracoes");
  const [down] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /Exportar/ }).first().click()]);
  const j = JSON.parse(require("fs").readFileSync(await down.path(), "utf8"));
  check(j.formato === "plataforma-estudos/v7" && j.tutor?.conversas?.length === 1 && j.tutor.conversas[0].mensagens.length === 4, "exportação inclui as conversas do tutor");

  // Celular (mesmos dados)
  await p.setViewportSize({ width: 390, height: 844 });
  await go("#desempenho");
  check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "desempenho sem rolagem lateral no celular");
  await p.screenshot({ path: `${OUT}/03-celular-desempenho.png`, fullPage: true });
  await go("#tutor");
  check((await main().locator("[data-conversas]").isVisible()) && !(await main().locator("[data-chat]").isVisible()), "celular: lista de conversas primeiro");
  await main().locator("[data-conversas] button").first().click();
  check(!(await main().locator("[data-conversas]").isVisible()) && (await main().locator("[data-chat]").isVisible()), "celular: conversa ocupa a tela");
  check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "tutor sem rolagem lateral no celular");
  await p.screenshot({ path: `${OUT}/04-celular-tutor.png` });

  return erros;
};

/** Ligas acadêmicas e iniciação científica: cadastro, encontros semanais, presença, horas, etapas, leituras, materiais, tutor, cronograma, busca e backup. Nomes fictícios. */
const { novaPagina, AMOSTRAS, dataIso } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const { p, erros } = await novaPagina(browser);
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(500);
  };
  const dlg = () => p.getByRole("dialog");
  const main = () => p.locator("main");
  const texto = async () => (await main().textContent()) ?? "";
  const salvar = async () => {
    const b = dlg().getByRole("button", { name: "Salvar" });
    await p.waitForFunction(() => {
      const d = document.querySelector("[role=dialog]");
      const b = d && [...d.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Salvar");
      return b && !b.disabled;
    });
    await b.click();
    await dlg().waitFor({ state: "detached" });
    await p.waitForTimeout(200);
  };

  // ---- Ligas: vazio ----
  log("ligas");
  await go("#ligas");
  check((await main().getByRole("heading", { name: "Ligas acadêmicas" }).count()) === 1, "página de ligas existe");
  check((await texto()).includes("Nenhuma liga cadastrada"), "sem ligas: estado vazio");

  await main().getByRole("button", { name: "Nova liga" }).first().click();
  await dlg().getByLabel("Nome da liga").fill("Liga Acadêmica de Exemplo");
  await dlg().getByLabel("Sigla (opcional)").fill("LAEX");
  await dlg().getByLabel("Seu cargo").selectOption("presidente");
  await dlg().getByLabel("Término previsto (opcional)").fill(dataIso(900));
  await salvar();
  await p.waitForTimeout(300);
  check(p.url().includes("#liga-"), "abre a página da liga criada");
  check((await texto()).includes("Presidente"), "cargo aparece");

  // Encontro semanal: de 14 dias atrás até daqui a 14 dias = 5 encontros
  await main().getByRole("button", { name: "Novo encontro" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Reunião da diretoria");
  await dlg().getByLabel("Data", { exact: true }).fill(dataIso(-14));
  await dlg().getByLabel("Horário (opcional)").fill("18:00");
  await dlg().getByLabel("Carga horária (opcional)").fill("1,5");
  await dlg().getByLabel("Repetir toda semana até (opcional)").fill(dataIso(14));
  await salvar();
  check((await main().locator("[data-atividade]").count()) === 5, "repetição semanal cria 5 encontros");
  check((await main().locator("[data-lista=realizados] [data-atividade]").count()) === 2, "2 encontros já aconteceram");

  for (let i = 0; i < 2; i++) {
    await main().locator("[data-lista=realizados]").getByRole("button", { name: "Fui", exact: true }).nth(i).click();
    await p.waitForTimeout(150);
  }
  const resumo = (await main().locator("[data-resumo-liga]").textContent()) ?? "";
  check(resumo.includes("3 h") && resumo.includes("2 de 2"), "carga horária somada das presenças e presença");

  // Tarefa atrasada
  await main().getByRole("tab", { name: /Tarefas/ }).click();
  await main().getByRole("button", { name: "Nova tarefa" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Organizar o simpósio");
  await dlg().getByLabel("Prazo (opcional)").fill(dataIso(-1));
  await salvar();
  check((await texto()).includes("Atrasada"), "tarefa com prazo vencido aparece atrasada");
  await p.screenshot({ path: `${OUT}/01-liga.png`, fullPage: true });

  // Segunda liga (membro), para conferir o total
  await go("#ligas");
  await main().getByRole("button", { name: "Nova liga" }).first().click();
  await dlg().getByLabel("Nome da liga").fill("Liga Acadêmica Fictícia Dois");
  await dlg().getByLabel("Seu cargo").selectOption("membro");
  await salvar();
  await go("#ligas");
  check((await main().locator("[data-ligas] > li").count()) === 2, "duas ligas listadas");
  check(((await main().locator("[data-total-horas]").textContent()) ?? "").includes("3 h"), "total de horas de todas as ligas");

  // ---- Iniciação científica ----
  log("iniciação científica");
  await go("#biblioteca");
  await p.getByRole("button", { name: "Enviar arquivos" }).click();
  await dlg().locator("input[type=file]").setInputFiles(`${AMOSTRAS}/resumo-diureticos.txt`);
  await p.waitForTimeout(300);
  await dlg().getByRole("button", { name: /^Enviar/ }).click();
  await p.waitForFunction(() => !document.querySelector("[role=dialog]")?.textContent?.includes("Enviando…"), null, { timeout: 30000 });
  await p.waitForTimeout(800);
  const fechar = dlg().getByRole("button", { name: /Fechar|Concluir|OK/ });
  if (await fechar.count()) await fechar.first().click();

  await go("#pesquisa");
  check((await texto()).includes("Nenhum projeto cadastrado"), "sem projetos: estado vazio");
  await main().getByRole("button", { name: "Novo projeto" }).first().click();
  await dlg().getByLabel("Título do projeto").fill("Projeto fictício de teste");
  await dlg().getByLabel("Orientação (opcional)", { exact: true }).fill("Profa. Orientadora Exemplo");
  await dlg().getByLabel("Início (opcional)").fill(dataIso(30));
  await dlg().getByLabel("Término previsto (opcional)").fill(dataIso(10));
  check(((await dlg().getByRole("alert").textContent()) ?? "").includes("término"), "término antes do início é recusado");
  await dlg().getByLabel("Término previsto (opcional)").fill(dataIso(400));
  await dlg().getByLabel("Comitê de ética").selectOption("a-submeter");
  await dlg().getByLabel("Objetivo (opcional)").fill("Objetivo fictício para o teste.");
  await salvar();
  await p.waitForTimeout(300);
  check(p.url().includes("#projeto-"), "abre a página do projeto");
  const ficha = (await main().locator("[data-ficha-projeto]").textContent()) ?? "";
  check(ficha.includes("Profa. Orientadora Exemplo") && ficha.includes("A submeter") && ficha.includes("Objetivo fictício"), "ficha do projeto");
  check((await texto()).includes("Planejado"), "situação padrão: planejado");

  await main().getByRole("button", { name: "Nova etapa" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Entrega do projeto escrito");
  await dlg().getByLabel("Data", { exact: true }).fill(dataIso(0));
  await salvar();
  check((await main().locator("[data-lista=etapas] [data-atividade]").count()) === 1, "etapa registrada");

  await main().getByRole("tab", { name: /Reuniões/ }).click();
  await main().getByRole("button", { name: "Nova reunião" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Reunião de orientação");
  await dlg().getByLabel("Data", { exact: true }).fill(dataIso(3));
  await salvar();

  await main().getByRole("tab", { name: /Leituras/ }).click();
  await main().getByRole("button", { name: "Nova leitura" }).click();
  await dlg().getByLabel("Referência").fill("Autor Fictício. Artigo de exemplo. 2024.");
  await dlg().getByLabel("Link (opcional)").fill("http://exemplo.invalid/artigo");
  check(((await dlg().getByRole("alert").textContent()) ?? "").includes("https://"), "link sem https é recusado");
  await dlg().getByLabel("Link (opcional)").fill("https://example.org/artigo");
  await salvar();
  check((await main().getByRole("link", { name: "Abrir o link" }).getAttribute("href")) === "https://example.org/artigo", "leitura com link");
  await main().getByRole("checkbox", { name: /Lida/ }).check();
  await p.waitForTimeout(200);
  check(((await main().locator('[data-tile="Leituras feitas"]').textContent()) ?? "").includes("1 de 1"), "leitura marcada como feita");

  await main().getByRole("tab", { name: /Diário/ }).click();
  await main().getByRole("button", { name: "Nova anotação" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Primeiras ideias");
  await salvar();
  check((await main().locator("[data-lista=anotacoes] [data-atividade]").count()) === 1, "anotação no diário");

  // Materiais e tutor
  await main().getByRole("tab", { name: /Materiais/ }).click();
  await main().getByRole("button", { name: "Escolher materiais" }).click();
  await dlg().locator('ul[aria-label="Materiais"] input[type=checkbox]').first().check();
  await salvar();
  check((await main().locator("[data-materiais-projeto] li").count()) === 1, "material ligado ao projeto");
  await p.screenshot({ path: `${OUT}/02-projeto.png`, fullPage: true });
  await main().getByRole("button", { name: /Conversar com o tutor/ }).click();
  check(((await dlg().getByLabel("Título", { exact: true }).inputValue()) ?? "").includes("Projeto fictício de teste"), "conversa já vem com o título do projeto");
  await dlg().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(500);
  check(p.url().includes("#tutor") && ((await main().locator("[data-fontes]").textContent()) ?? "").includes("1 material"), "tutor abre a conversa com o material do projeto");

  // ---- Cronograma, painel e busca ----
  log("cronograma, painel, busca");
  await go("#inicio");
  const hoje = (await texto()) ?? "";
  check(hoje.includes("Reunião da diretoria") && hoje.includes("LAEX"), "painel: encontro de hoje com a sigla da liga");
  check(hoje.includes("Entrega do projeto escrito"), "painel: etapa de hoje");
  await main().getByRole("link", { name: /Reunião da diretoria/ }).first().click();
  await p.waitForTimeout(300);
  check(p.url().includes("#liga-"), "item do painel leva à liga");

  await go("#cronograma");
  const crono = await texto();
  check(crono.includes("Reunião da diretoria") && crono.includes("Entrega do projeto escrito"), "cronograma mostra ligas e pesquisa");
  await main().getByRole("button", { name: /Entrega do projeto escrito/ }).first().click();
  await dlg().getByRole("link", { name: "Abrir o projeto" }).waitFor();
  check((await dlg().getByRole("link", { name: "Abrir o projeto" }).count()) === 1, "detalhe do item leva ao projeto");
  await dlg().getByRole("button", { name: /Marcar como feito/ }).click();
  await p.waitForTimeout(200);
  await p.keyboard.press("Escape");
  await p.screenshot({ path: `${OUT}/03-cronograma.png` });

  await go("#busca");
  await main().getByRole("searchbox").fill("diretoria");
  await p.waitForTimeout(400);
  check((await texto()).includes("Ligas e iniciação científica"), "busca encontra atividades das ligas");

  // ---- Exportação ----
  await go("#configuracoes");
  const [down] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /Exportar/ }).first().click()]);
  const j = JSON.parse(require("fs").readFileSync(await down.path(), "utf8"));
  const ext = j.extensaoEPesquisa ?? {};
  check(j.formato === "plataforma-estudos/v7" && ext.ligas?.length === 2 && ext.projetos?.length === 1 && ext.atividades?.length === 10, "exportação inclui ligas, projeto e atividades");
  check(ext.atividades.find((a) => a.titulo === "Entrega do projeto escrito")?.concluido === true, "etapa concluída pelo cronograma");

  // ---- Acessibilidade (axe-core), com dados, nos dois temas ----
  log("acessibilidade");
  const axe = require("fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  const pags = ["ligas", `liga-${ext.ligas.find((l) => l.sigla === "LAEX").id}`, "pesquisa", `projeto-${ext.projetos[0].id}`];
  const auditar = async (rotulo) => {
    const problemas = [];
    for (const pg of pags) {
      await go("#" + pg);
      await p.addScriptTag({ content: axe });
      const r = await p.evaluate(async () => {
        const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
        return res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
      });
      for (const v of r) problemas.push(`${pg}: ${v}`);
    }
    if (problemas.length) console.log(problemas.map((x) => `    [${rotulo}] ${x}`).join("\n"));
    return problemas;
  };
  check((await auditar("claro")).length === 0, "ligas e pesquisa sem problema grave de acessibilidade (tema claro)");
  await go("#configuracoes");
  await p.getByRole("button", { name: "Escuro" }).click();
  check((await auditar("escuro")).length === 0, "ligas e pesquisa sem problema grave de acessibilidade (tema escuro)");
  await go("#configuracoes");
  await p.getByRole("button", { name: "Claro" }).click();

  // ---- Excluir a liga leva as atividades ----
  await go("#ligas");
  await main().getByRole("link", { name: /Liga Acadêmica de Exemplo/ }).click();
  await p.waitForTimeout(300);
  await main().getByRole("button", { name: "Excluir a liga" }).click();
  await main().getByRole("group", { name: "Excluir a liga e tudo o que foi registrado nela?" }).getByRole("button", { name: "Excluir" }).click();
  await p.waitForTimeout(500);
  check(p.url().endsWith("#ligas") && (await main().locator("[data-ligas] > li").count()) === 1, "liga excluída");
  await go("#cronograma");
  check(!(await texto()).includes("Reunião da diretoria"), "encontros da liga excluída saem do cronograma");

  // ---- Celular ----
  await p.setViewportSize({ width: 375, height: 812 });
  for (const h of ["#ligas", "#pesquisa"]) {
    await go(h);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${h} sem rolagem lateral no celular`);
  }
  await main().getByRole("link", { name: /Projeto fictício/ }).click();
  await p.waitForTimeout(300);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "projeto sem rolagem lateral no celular");
  await p.screenshot({ path: `${OUT}/04-celular-projeto.png`, fullPage: true });

  return erros;
};

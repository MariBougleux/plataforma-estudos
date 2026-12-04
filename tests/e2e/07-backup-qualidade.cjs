/** Fase 8: importação de backup (prévia, manter/substituir, apostila com seções, arquivos ausentes, arquivo inválido). */
const fs = require("fs");
const path = require("path");
const { novaPagina, AMOSTRAS } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const a = await novaPagina(browser);
  const todosErros = a.erros;
  let p = a.p;
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(500);
  };
  const dlg = () => p.getByRole("dialog");
  const main = () => p.locator("main");
  const texto = async () => (await main().textContent()) ?? "";
  const exportar = async () => {
    await go("#configuracoes");
    const [down] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /Exportar/ }).first().click()]);
    return JSON.parse(fs.readFileSync(await down.path(), "utf8"));
  };

  // ---- Dados na plataforma A ----
  log("dados de origem");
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

  await go("#biblioteca");
  await p.getByRole("button", { name: "Enviar arquivos" }).click();
  await dlg().locator("input[type=file]").setInputFiles(`${AMOSTRAS}/resumo-diureticos.txt`);
  await p.waitForTimeout(300);
  await dlg().getByRole("button", { name: /^Enviar/ }).click();
  await p.waitForFunction(() => !document.querySelector("[role=dialog]")?.textContent?.includes("Enviando…"), null, { timeout: 30000 });
  await p.waitForTimeout(800);
  const fechar = dlg().getByRole("button", { name: /Fechar|Concluir|OK/ });
  if (await fechar.count()) await fechar.first().click();

  await go("#questoes");
  await p.getByRole("button", { name: "Nova questão" }).click();
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Sinais vitais");
  await dlg().getByLabel("Enunciado").fill("Qual é a frequência respiratória normal do adulto?");
  const alts = ["8 a 10 irpm", "12 a 20 irpm", "25 a 30 irpm", "35 a 40 irpm"];
  for (let i = 0; i < 4; i++) await dlg().getByLabel(`Alternativa ${"ABCD"[i]}`, { exact: true }).fill(alts[i]);
  await dlg().getByLabel("A alternativa B é a correta").check();
  await dlg().getByRole("button", { name: "Adicionar ao banco" }).click();
  await p.waitForTimeout(400);
  await main().locator("label[data-alternativa=A]").click();
  await main().getByRole("button", { name: "Conferir" }).click();
  await p.waitForTimeout(300);

  await go("#tutor");
  await main().getByRole("button", { name: "Nova conversa" }).click();
  await dlg().getByLabel("Título").fill("Dúvidas de semiologia");
  await dlg().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(300);
  await main().getByLabel("Sua mensagem").fill("O que é taquipneia?");
  await main().getByRole("button", { name: "Enviar" }).click();
  await p.waitForFunction(() => document.querySelectorAll("[data-msg=tutor]").length === 1, null, { timeout: 15000 });

  const j = await exportar();
  check(j.formato === "plataforma-estudos/v6", "exportação v6");
  const discId = j.academico.disciplinas[0].id;
  // Uma apostila com seção e grifo (como viria de outro backup), uma questão corrompida e uma versão do prompt.
  j.estudosComIa.apostilas.push({
    id: "apimportada0001",
    titulo: "Apostila importada",
    disciplinaId: discId,
    status: "rascunho",
    secoes: [{ id: "teoria", titulo: "Teoria", tipo: "resumo", markdown: "Texto da seção importada." }],
    anotacoes: [{ id: "grifo0000001", secaoId: "teoria", cor: "amarelo", citacao: "seção importada", nota: "" }],
    versoesAnteriores: [],
  });
  j.pratica.questoes.push({ id: "../fora", enunciado: "corrompida" });
  j.promptDeEstudo.versoes.push({ version: 99, content: "Prompt pessoal vindo do backup.", createdAt: new Date().toISOString() });
  const arq = path.join(OUT, "backup.json");
  fs.writeFileSync(arq, JSON.stringify(j));
  const ruim = path.join(OUT, "nao-e-backup.json");
  fs.writeFileSync(ruim, JSON.stringify({ ola: 1 }));
  await a.ctx.close();

  // ---- Plataforma B, vazia ----
  log("importação numa plataforma vazia");
  const b = await novaPagina(browser);
  p = b.p;
  await go("#configuracoes");
  await p.locator("input[data-importar]").setInputFiles(ruim);
  await p.waitForTimeout(300);
  check(((await p.locator("#dados [role=alert], [role=alert]").first().textContent()) ?? "").includes("não é um backup desta plataforma"), "arquivo que não é backup é recusado com explicação");
  await p.locator("input[data-importar]").setInputFiles(arq);
  await p.waitForTimeout(400);
  check((await dlg().count()) === 1 && ((await dlg().textContent()) ?? "").includes("Importar backup"), "abre a prévia");
  const previa = (await dlg().locator("[data-importacao=previa]").textContent()) ?? "";
  check(previa.includes("Disciplinas1") && previa.includes("Questões2") && previa.includes("Conversas com o tutor1") && previa.includes("Apostilas"), "prévia mostra o que tem no arquivo");
  check(await dlg().getByRole("radio", { name: /Manter o que está na plataforma/ }).isChecked(), "padrão: manter o que já existe");
  await dlg().getByRole("button", { name: "Importar", exact: true }).click();
  await p.waitForSelector("[data-importacao=resultado]", { timeout: 20000 });
  const res = (await dlg().textContent()) ?? "";
  check(/1 ignorado /.test(res), "item corrompido ignorado e contado");
  check(res.includes("1 material(is) da biblioteca sem o arquivo"), "avisa do arquivo que não está nesta plataforma");
  check(res.includes("versão(ões) do prompt"), "versão do prompt importada");
  await p.screenshot({ path: `${OUT}/01-resultado.png` });
  await dlg().getByRole("button", { name: "Fechar" }).last().click();

  await go("#cursos");
  check((await texto()).includes("Graduação em Enfermagem"), "curso importado");
  await go("#questoes");
  check((await texto()).includes("frequência respiratória"), "questão importada");
  await go("#caderno-de-erros");
  check((await texto()).includes("frequência respiratória"), "caderno de erros importado");
  await go("#tutor");
  check((await texto()).includes("Dúvidas de semiologia"), "conversa do tutor importada");
  await go("#apostilas");
  check((await texto()).includes("Apostila importada"), "apostila importada");

  // Segunda importação: nada duplica; "substituir" volta ao estado do backup.
  log("importar de novo");
  await go("#configuracoes");
  await p.locator("input[data-importar]").setInputFiles(arq);
  await p.waitForTimeout(400);
  await dlg().getByRole("button", { name: "Importar", exact: true }).click();
  await p.waitForSelector("[data-importacao=resultado]", { timeout: 20000 });
  check(/(^|\D)0 itens novos/.test((await dlg().textContent()) ?? ""), "segunda vez: nenhum item novo (nada duplicado)");
  await dlg().getByRole("button", { name: "Fechar" }).last().click();

  const k = await exportar();
  const ap = k.estudosComIa.apostilas.find((x) => x.id === "apimportada0001");
  check(!!ap && ap.secoes.length === 1 && ap.anotacoes.length === 1, "seção e grifo da apostila importados");
  check(k.academico.disciplinas.length === 1 && k.pratica.questoes.length === 1 && k.tutor.conversas.length === 1, "nada duplicado depois de importar duas vezes");
  check(k.promptDeEstudo.versoes.some((v) => v.content === "Prompt pessoal vindo do backup."), "prompt pessoal no histórico");

  // Material sem o arquivo: a página explica em vez de quebrar.
  await go(`#material-${k.biblioteca.materiais[0].id}`);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/02-material-sem-arquivo.png` });
  check((await p.locator("[data-erro-pagina]").count()) === 0, "material sem arquivo não quebra a página");
  check((await p.locator("[data-arquivo-ausente]").count()) === 1, "material sem arquivo explica que o arquivo precisa ser enviado de novo");

  // ---- Acessibilidade (axe-core) e celular, em todas as páginas, com dados ----
  log("acessibilidade e celular");
  const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  const id = (lista) => (lista && lista[0] ? lista[0].id : "");
  const paginas = [
    "inicio", "cursos", `periodo-${id(k.academico.periodos)}`, `disciplina-${id(k.academico.disciplinas)}`, "biblioteca",
    `material-${id(k.biblioteca.materiais)}`, "busca", "estudos-ia", "apostilas", "apostila-apimportada0001", "questoes",
    `questao-${id(k.pratica.questoes)}`, "simulados", "caderno-de-erros", "flashcards", "cronograma", "desempenho", "tutor",
    "guia", "configuracoes",
  ];
  const auditar = async (rotulo) => {
    const problemas = [];
    for (const pg of paginas) {
      await go("#" + pg);
      await p.waitForTimeout(300);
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
  check((await auditar("claro")).length === 0, "nenhum problema grave de acessibilidade (tema claro)");
  await go("#configuracoes");
  await p.getByRole("button", { name: "Escuro" }).click();
  check((await auditar("escuro")).length === 0, "nenhum problema grave de acessibilidade (tema escuro)");
  await p.getByRole("button", { name: "Claro" }).click();

  await p.setViewportSize({ width: 375, height: 760 });
  const largas = [];
  for (const pg of paginas) {
    await go("#" + pg);
    if (!(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) largas.push(pg);
  }
  if (largas.length) console.log("    rolagem lateral em:", largas.join(", "));
  check(largas.length === 0, "nenhuma página com rolagem lateral no celular (375 px)");

  // Teclado: o foco não sai de uma janela aberta.
  await p.setViewportSize({ width: 1360, height: 900 });
  await go("#tutor");
  await main().getByRole("button", { name: "Nova conversa" }).click();
  for (let i = 0; i < 40; i++) await p.keyboard.press("Tab");
  check(await p.evaluate(() => !!document.activeElement?.closest("[role=dialog]")), "Tab não sai da janela aberta");
  await p.keyboard.press("Escape");

  // Os 404 esperados: o arquivo do material importado não existe nesta plataforma (o backup não leva arquivos).
  todosErros.push(...b.erros.filter((e) => !/status of 404/.test(e)));
  return todosErros;
};

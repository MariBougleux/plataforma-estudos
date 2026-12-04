/** Fases 2 e 3: cursos, semestres, disciplinas, aulas, avaliações, biblioteca, leitor, busca, painel e exportação. */
const fs = require("fs");
const { devices } = require("playwright");
const { AMOSTRAS: A, novaPagina, dataIso } = require("./lib.cjs");

module.exports = async ({ browser, url, saida, check }) => {
  const { p, erros } = await novaPagina(browser);
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(400);
  };
  const dlg = () => p.getByRole("dialog");
  const save = async () => {
    await dlg().getByRole("button", { name: "Salvar" }).click();
    await p.waitForTimeout(250);
  };
  const main = async () => (await p.locator("main").innerText()).replace(/\s+/g, " ");

  await go("#cursos");
  await p.getByRole("button", { name: "Novo curso" }).first().click();
  await dlg().getByLabel("Nome").fill("Graduação em Enfermagem");
  await save();
  await p.getByRole("button", { name: /Adicionar semestre/ }).click();
  await dlg().getByLabel("Nome").fill("3º semestre");
  await dlg().getByLabel("Situação").selectOption("em-andamento");
  await save();
  await p.getByRole("link", { name: /3º semestre/ }).first().click();
  await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Nova disciplina" }).first().click();
  await dlg().getByLabel("Nome", { exact: true }).fill("Fisiologia");
  await save();
  await p.getByRole("link", { name: /Fisiologia/ }).first().click();
  await p.waitForTimeout(300);
  check(p.url().includes("#disciplina-"), "disciplina criada e aberta");
  await p.getByRole("button", { name: "Nova unidade" }).click();
  await dlg().getByLabel("Nome").fill("Sistema cardiovascular");
  await save();
  await p.getByRole("button", { name: /^Nova aula$/ }).click();
  await dlg().getByLabel("Título").fill("Insuficiência cardíaca");
  await dlg().getByLabel("Assuntos").fill("congestão, diuréticos");
  await save();
  check((await main()).includes("Insuficiência cardíaca"), "aula criada na unidade");
  await p.getByRole("tab", { name: /Avaliações/ }).click();
  await p.getByRole("button", { name: "Nova avaliação" }).click();
  await dlg().getByLabel("Título").fill("P1 de Fisiologia");
  await dlg().getByLabel("Data", { exact: true }).fill(dataIso(5));
  await save();
  check((await main()).includes("P1 de Fisiologia"), "avaliação criada");
  await p.screenshot({ path: `${saida}/01-disciplina.png` });

  // Biblioteca: envio de arquivos (o .xls antigo deve ser recusado com orientação)
  await go("#biblioteca");
  await p.getByRole("button", { name: "Enviar arquivos" }).click();
  await dlg().locator("input[type=file]").setInputFiles(
    ["insuficiencia-cardiaca.pdf", "semiologia.docx", "sinais-vitais.pptx", "resumo-diureticos.txt", "esquema-coracao.png", "planilha-antiga.xls"].map((f) => `${A}/${f}`),
  );
  await p.waitForTimeout(300);
  const discSel = dlg().getByLabel("Disciplina");
  if (await discSel.count()) await discSel.selectOption({ label: "Fisiologia" });
  await dlg().getByLabel("Etiquetas").fill("cardio, P1");
  await dlg().getByRole("button", { name: /^Enviar/ }).click();
  await p.waitForFunction(() => !document.querySelector("[role=dialog]")?.textContent?.includes("Enviando…"), null, { timeout: 30000 });
  await p.waitForTimeout(500);
  const envio = (await dlg().innerText()).replace(/\s+/g, " ");
  check(/xls/i.test(envio) && /(recus|não|Excel|PDF)/i.test(envio), "arquivo .xls recusado com orientação");
  await dlg().getByRole("button", { name: "Concluir" }).click();
  await p.waitForTimeout(400);
  const bib = await main();
  check(["insuficiencia", "semiologia", "sinais", "resumo", "esquema"].every((n) => bib.toLowerCase().includes(n)), "5 materiais na biblioteca");
  await p.screenshot({ path: `${saida}/02-biblioteca.png`, fullPage: true });

  await p.getByRole("link", { name: /insuficiencia/i }).first().click();
  await p.waitForTimeout(2500);
  check((await p.locator("main canvas").count()) > 0, "leitor de PDF desenha as páginas");
  await go("#biblioteca");
  await p.getByRole("link", { name: /semiologia/i }).first().click();
  await p.waitForTimeout(800);
  check((await main()).length > 200, "texto do Word aparece");
  await go("#biblioteca");
  await p.getByRole("link", { name: /sinais/i }).first().click();
  await p.waitForTimeout(800);
  check(/slide/i.test(await main()), "slides do PowerPoint aparecem");

  // Busca sem acento leva à página do PDF
  await go("#busca");
  await p.getByLabel("Buscar na plataforma").fill("insuficiencia congestao");
  await p.waitForTimeout(1500);
  check((await main()).includes("Insuficiência cardíaca"), "busca sem acento encontra a aula");
  const hit = p.getByRole("button", { name: /Página 2/ }).first();
  check((await hit.count()) > 0, "busca encontra trecho na página 2 do PDF");
  await p.screenshot({ path: `${saida}/03-busca.png`, fullPage: true });

  // Anotação
  await go("#biblioteca");
  await p.getByRole("button", { name: "Anotação" }).click();
  await dlg().getByLabel("Título").fill("Dúvidas para a monitoria");
  await dlg().locator("textarea").first().fill("Perguntar sobre a curva de Frank-Starling.");
  await dlg().getByRole("button", { name: /Salvar|Criar/ }).click();
  await p.waitForTimeout(600);
  check((await main()).includes("Dúvidas para a monitoria"), "anotação criada na biblioteca");

  await go("#inicio");
  await p.waitForTimeout(500);
  const painel = await main();
  check(painel.includes("P1 de Fisiologia") && painel.includes("Fisiologia"), "painel mostra disciplina e próxima prova");
  await p.screenshot({ path: `${saida}/04-painel.png`, fullPage: true });

  await go("#configuracoes");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.getByRole("button", { name: /Exportar/ }).first().click()]);
  const j = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  check(j.academico.disciplinas.length === 1 && j.biblioteca.materiais.length === 6 && j.academico.aulas.length === 1, "exportação JSON com cadastros e materiais");

  const m = await (await browser.newContext({ ...devices["iPhone 13"], colorScheme: "dark" })).newPage();
  m.on("pageerror", (e) => erros.push("celular: " + e.message));
  await m.goto(url + "#inicio");
  await m.waitForTimeout(800);
  await m.screenshot({ path: `${saida}/05-celular-painel.png`, fullPage: true });
  return erros;
};

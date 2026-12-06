/** Perfil do curso nas chamadas de IA, modelo de prompt para Fonoaudiologia, prazos no cronograma e exportação .ics. Dados fictícios. */
const fs = require("fs");
const { novaPagina, dataIso } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const { p, erros } = await novaPagina(browser);
  const go = async (hash) => {
    await p.goto(url + hash);
    await p.waitForTimeout(500);
  };
  const dlg = () => p.getByRole("dialog");
  const main = () => p.locator("main");
  const texto = async () => (await main().textContent()) ?? "";

  // ---- Perfil e prompt ----
  log("perfil e prompt");
  await go("#configuracoes");
  check((await main().locator("[data-aviso-prompt]").count()) === 1, "sem curso: aviso de que o prompt fala de Enfermagem");
  check(!(await main().getByRole("button", { name: "Usar o modelo de Fonoaudiologia" }).count()), "sem curso: modelo não oferecido");
  await main().getByLabel("Curso").fill("Fonoaudiologia");
  await main().getByLabel("Instituição").fill("Universidade Fictícia");
  await main().getByLabel("Semestre atual").fill("6º");
  await main().getByLabel("Previsão de formatura (ano)").fill("20x30");
  check((await main().getByLabel("Previsão de formatura (ano)").inputValue()) === "2030", "ano aceita só dígitos");
  await main().getByRole("button", { name: "Ver e ajustar antes de salvar" }).click();
  check((await main().locator("#studyPrompt").inputValue()).includes("ESPECIALISTA EM FONOAUDIOLOGIA"), "modelo carregado para revisar");
  await p.waitForTimeout(1500);
  await p.reload();
  await p.waitForTimeout(1000);
  check((await main().getByLabel("Curso").inputValue()) === "Fonoaudiologia" && (await main().getByLabel("Semestre atual").inputValue()) === "6º", "perfil salvo");
  await main().getByRole("button", { name: "Usar o modelo de Fonoaudiologia" }).click();
  await p.waitForTimeout(400);
  const prompt = await main().locator("#studyPrompt").inputValue();
  check(prompt.includes("FONOAUDIOLOGIA") && !/enfermagem/i.test(prompt), "prompt de Fonoaudiologia ativo");
  check((await texto()).includes("Versão ativa: 3") && (await main().locator("[data-aviso-prompt]").count()) === 0, "nova versão ativa; aviso some");
  check((await texto()).includes("Versão 2") || (await texto()).includes("v2") || (await main().getByText(/Numeração corrigida/).count()) > 0, "versões anteriores continuam no histórico");
  await p.screenshot({ path: `${OUT}/01-perfil-prompt.png`, fullPage: true });

  // A chamada de IA leva o prompt novo e o perfil
  await go("#tutor");
  await main().getByRole("button", { name: "Nova conversa" }).first().click();
  await dlg().getByLabel("Título").fill("Dúvida de teste");
  await dlg().getByRole("radio", { name: /Materiais e conhecimento geral/ }).check();
  await dlg().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(300);
  await main().getByLabel("Sua mensagem").fill("O que é deglutição atípica?");
  await main().getByRole("button", { name: "Enviar" }).click();
  await p.waitForFunction(() => document.querySelectorAll("[data-msg=tutor]").length === 1, null, { timeout: 15000 });
  const chamada = (await p.evaluate(() => window.__iaTeste?.ultimoPrompt)) ?? "";
  check(chamada.includes("ESPECIALISTA EM FONOAUDIOLOGIA"), "IA recebe o prompt de Fonoaudiologia");
  check(chamada.includes("PERFIL DA ESTUDANTE") && chamada.includes("Curso: Fonoaudiologia") && chamada.includes("Semestre atual: 6º") && chamada.includes("Formatura prevista: 2030"), "IA recebe o perfil do curso");
  check(!/professor de Enfermagem/.test(chamada), "tutor sem texto fixo de Enfermagem");

  // ---- Prazos de tarefas no cronograma ----
  log("cronograma");
  await go("#pesquisa");
  await main().getByRole("button", { name: "Novo projeto" }).first().click();
  await dlg().getByLabel("Título do projeto").fill("Projeto fictício");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(400);
  await main().getByRole("tab", { name: /Tarefas/ }).click();
  await main().getByRole("button", { name: "Nova tarefa" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Enviar o resumo");
  await dlg().getByLabel("Prazo (opcional)").fill(dataIso(0));
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(300);
  await main().getByRole("button", { name: "Nova tarefa" }).click();
  await dlg().getByLabel("Título", { exact: true }).fill("Tarefa sem prazo");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(300);

  await go("#cronograma");
  await main().getByRole("button", { name: "Novo compromisso" }).click();
  await dlg().getByLabel("Título").fill("Reunião fictícia");
  await dlg().getByLabel("Data").fill(dataIso(2));
  const hora = dlg().getByLabel(/Horário|Hora/).first();
  if (await hora.count()) await hora.fill("14:30");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(400);
  const crono = await texto();
  check(crono.includes("Prazo: Enviar o resumo"), "prazo de tarefa aparece no cronograma");
  check(!crono.includes("Tarefa sem prazo"), "tarefa sem prazo não aparece");
  await go("#inicio");
  check((await texto()).includes("Prazo: Enviar o resumo"), "prazo de hoje aparece no painel");

  // ---- Exportar para a agenda (.ics) ----
  log("exportação .ics");
  await go("#cronograma");
  await main().getByRole("button", { name: "Levar para a agenda" }).click();
  await dlg().getByLabel("Período").selectOption("1");
  check(((await dlg().locator("[data-ics-total]").textContent()) ?? "").startsWith("2 itens"), "conta os itens do período");
  const [down] = await Promise.all([p.waitForEvent("download"), dlg().getByRole("button", { name: "Baixar o arquivo" }).click()]);
  const ics = fs.readFileSync(await down.path(), "utf8");
  fs.writeFileSync(`${OUT}/agenda.ics`, ics);
  check(down.suggestedFilename().endsWith(".ics") && ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.trim().endsWith("END:VCALENDAR"), "arquivo iCalendar válido");
  check((ics.match(/BEGIN:VEVENT/g) ?? []).length === 2, "2 eventos no arquivo");
  check(ics.includes(`DTSTART;VALUE=DATE:${dataIso(0).replace(/-/g, "")}`) && ics.includes("SUMMARY:Prazo: Enviar o resumo (Projeto fictício)"), "prazo como dia inteiro, com o nome do projeto");
  const t = dataIso(2).replace(/-/g, "");
  check(!(await hora.count()) || (ics.includes(`DTSTART:${t}T143000`) && /DTEND:\d{8}T\d{6}/.test(ics)), "compromisso com horário");
  check(ics.split("\r\n").every((l) => Buffer.byteLength(l, "utf8") <= 75), "linhas com no máximo 75 bytes");
  check(((await dlg().getByRole("status").textContent()) ?? "").includes("2 itens"), "confirma o download");
  await p.screenshot({ path: `${OUT}/02-exportar-agenda.png` });

  return erros;
};

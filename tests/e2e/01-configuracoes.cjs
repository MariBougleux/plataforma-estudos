/** Fase 1: personalização, prompt de estudo com versões, tema; tudo continua depois de recarregar. */
const { novaPagina } = require("./lib.cjs");

module.exports = async ({ browser, url, saida, check }) => {
  const { p, erros } = await novaPagina(browser);
  await p.goto(url + "#inicio");
  await p.getByText("Tudo salvo").first().waitFor();
  await p.screenshot({ path: `${saida}/01-inicio.png` });
  check(await p.getByRole("heading", { level: 1 }).count(), "painel abre");

  await p.goto(url + "#configuracoes");
  await p.locator("#userName").waitFor();
  await p.fill("#userName", "Pessoa de Teste");
  await p.fill("#platformName", "Estudos de Teste");
  await p.getByRole("button", { name: /Sálvia/ }).click();
  await p.fill("#studyPrompt", "Prompt de teste\nlinha 2");
  await p.fill("#promptNote", "teste automático");
  await p.getByRole("button", { name: "Salvar como nova versão" }).click();
  await p.getByText(/Versão \d+ salva e ativada/).waitFor();
  await p.waitForTimeout(1200);

  await p.reload();
  await p.getByText("Tudo salvo").first().waitFor();
  await p.locator("#userName").waitFor();
  check((await p.inputValue("#userName")) === "Pessoa de Teste", "nome salvo depois de recarregar");
  check((await p.locator("aside").first().innerText()).includes("Estudos de Teste"), "nome da plataforma no menu");
  check((await p.evaluate(() => document.documentElement.dataset.accent)) === "salvia", "cor de destaque salva");
  check((await p.inputValue("#studyPrompt")).startsWith("Prompt de teste"), "prompt novo ativo");

  await p.getByText("Histórico de versões").click();
  await p.getByRole("button", { name: "Usar esta versão" }).first().click();
  await p.waitForTimeout(500);
  check(!(await p.inputValue("#studyPrompt")).startsWith("Prompt de teste"), "volta a uma versão anterior do prompt");

  await p.getByRole("button", { name: "Escuro", pressed: false }).click();
  await p.waitForTimeout(200);
  check(await p.evaluate(() => document.documentElement.classList.contains("dark")), "tema escuro");
  await p.screenshot({ path: `${saida}/02-config-escuro.png` });
  await p.getByRole("button", { name: "Claro", pressed: false }).click();

  await p.getByRole("link", { name: "Como usar" }).first().click();
  await p.waitForTimeout(400);
  check(p.url().endsWith("#guia") && (await p.getByRole("heading", { name: "Antes do semestre começar" }).count()) === 1, "guia de uso abre pelo menu");
  await p.screenshot({ path: `${saida}/03-guia.png`, fullPage: true });
  return erros;
};

/** Fase 6: flashcards (baralhos, cartões, imagens, revisão FSRS, desfazer, IA, questão → cartão) e cronograma. */
const path = require("path");
const { novaPagina, AMOSTRAS } = require("./lib.cjs");

module.exports = async ({ browser, url, saida: OUT, check, log }) => {
  const { p, erros } = await novaPagina(browser);
  // Relógio controlado: os passos de aprendizado do FSRS são em minutos e as revisões em dias.
  await p.clock.install({ time: new Date() });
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

  // ---- Baralhos e cartões ----
  log("baralhos e cartões");
  await go("#flashcards");
  check((await texto()).includes("Nenhum baralho ainda"), "flashcards vazio mostra orientação");
  check((await main().getByText("Fase 6").count()) === 0, "página real (sem aviso de fase)");
  await p.getByRole("button", { name: "Novo baralho" }).click();
  await dlg().getByLabel("Nome").fill("Sinais vitais");
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByRole("button", { name: "Criar baralho" }).click();
  await p.waitForTimeout(400);
  check(/#baralho-/.test(p.url()), "criar baralho abre a página do baralho");
  const urlBaralho = p.url();
  check((await texto()).includes("Baralho vazio"), "baralho novo vazio");

  await main().getByRole("button", { name: "Novo cartão" }).click();
  check((await dlg().getByLabel("Baralho").inputValue()) !== "novo", "novo cartão já vem no baralho aberto");
  await dlg().getByLabel("Assunto").fill("Frequência cardíaca");
  await dlg().getByLabel("Frente (pergunta)").fill("Qual é a **frequência cardíaca** normal do adulto?");
  await dlg().getByLabel("Verso (resposta)").fill("De 60 a 100 bpm.");
  await dlg().getByRole("button", { name: "Salvar e criar outro" }).click();
  await p.waitForTimeout(300);
  check((await dlg().textContent()).includes("Cartão salvo."), "salvar e criar outro mantém a janela");
  check((await dlg().getByLabel("Frente (pergunta)").inputValue()) === "", "campos limpos para o próximo");
  check((await dlg().getByLabel("Assunto").inputValue()) === "Frequência cardíaca", "assunto mantido");
  await dlg().getByLabel("Assunto").fill("Anatomia");
  await dlg().getByLabel("Frente (pergunta)").fill("Que estrutura aparece no esquema?");
  await dlg().getByLabel("Verso (resposta)").fill("O coração.");
  await dlg().locator("input[data-imagem=cf-frente]").setInputFiles(path.join(AMOSTRAS, "esquema-coracao.png"));
  await p.waitForTimeout(800);
  check((await dlg().textContent()).includes("Imagem anexada"), "imagem enviada na frente");
  await dlg().getByRole("button", { name: "Pré-visualizar" }).click();
  check((await dlg().locator("img[alt='Imagem da frente']").count()) === 1, "pré-visualização mostra a imagem");
  await dlg().getByRole("button", { name: "Salvar", exact: true }).click();
  await p.waitForTimeout(400);
  check((await texto()).includes("2 cartões") && (await texto()).includes("2 novos"), "baralho com 2 cartões novos");
  await p.screenshot({ path: `${OUT}/01-baralho.png`, fullPage: true });

  // ---- Revisão ----
  log("revisão com FSRS");
  await main().getByRole("button", { name: "Revisar (2)" }).click();
  await p.waitForTimeout(400);
  check(p.url().endsWith("#revisao"), "abre a revisão");
  check((await texto()).includes("Faltam: 2 novos"), "fila com 2 novos");
  check((await main().locator("strong").filter({ hasText: "frequência cardíaca" }).count()) === 1, "frente em Markdown");
  check((await main().locator("[data-verso]").count()) === 0, "verso escondido antes de mostrar");
  await p.keyboard.press("Space");
  await p.waitForTimeout(200);
  check((await main().locator("[data-verso]").count()) === 1, "Espaço mostra a resposta");
  const notas = main().getByRole("group", { name: "Como foi lembrar?" });
  const rotulos = (await notas.textContent()) ?? "";
  check(/Errei1 min/.test(rotulos) && /Bom10 min/.test(rotulos) && /Fácil\d+ dias/.test(rotulos), `cada nota mostra quando o cartão volta (${rotulos.replace(/\(tecla \d\)/g, " ")})`);
  await p.screenshot({ path: `${OUT}/02-revisao.png` });
  await p.keyboard.press("3"); // Bom: passo de 10 min
  await p.waitForTimeout(300);
  check((await main().locator("img[alt='Imagem da frente']").count()) === 1, "segundo cartão mostra a imagem da frente");
  await main().getByRole("button", { name: "Mostrar a resposta" }).click();
  await notas.getByRole("button", { name: /Errei/ }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("2 feitos"), "contador da sessão");
  await main().getByRole("button", { name: "Desfazer" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("1 feito") && (await main().locator("img[alt='Imagem da frente']").count()) === 1, "desfazer volta o cartão");
  await main().getByRole("button", { name: "Mostrar a resposta" }).click();
  await notas.getByRole("button", { name: /Fácil/ }).click();
  await p.waitForTimeout(300);
  // O primeiro (aprendendo, vence em 10 min) é antecipado porque não sobrou mais nada.
  check((await main().locator("strong").filter({ hasText: "frequência cardíaca" }).count()) === 1, "passo de aprendizado antecipado no fim da fila");
  await p.keyboard.press("Space");
  await p.keyboard.press("3");
  await p.waitForTimeout(300);
  check((await texto()).includes("Revisão concluída") && (await texto()).includes("3 cartões revisados"), "sessão concluída com resumo");
  await p.screenshot({ path: `${OUT}/03-fim.png` });

  await go("#flashcards");
  const hoje = (await main().locator("[data-hoje]").textContent()) ?? "";
  check(/Revisados hoje3/.test(hoje) && hoje.includes("100% lembrados"), "resumo do dia (3 revisados)");
  check(/Para revisar0/.test(hoje), "nada para revisar depois da sessão");
  await go("#inicio");
  check(((await main().textContent()) ?? "").includes("3 revisados hoje"), "painel mostra os flashcards do dia");

  // Dias depois: as revisões vencem
  await p.clock.setSystemTime(new Date(Date.now() + 30 * 864e5)); // 30 dias depois
  await go("#flashcards");
  check(/Para revisar2/.test((await main().locator("[data-hoje]").textContent()) ?? ""), "30 dias depois, os 2 cartões vencem");
  check(/Revisados hoje0/.test((await main().locator("[data-hoje]").textContent()) ?? ""), "contador do dia recomeça");

  // ---- IA ----
  log("gerar com a IA");
  await p.goto(urlBaralho);
  await p.waitForTimeout(400);
  await main().getByRole("button", { name: "Gerar com a IA" }).click();
  await dlg().getByLabel("Assunto").fill("Pressão arterial");
  await dlg().getByLabel("Quantidade").selectOption("5");
  await dlg().getByRole("button", { name: "Gerar 5" }).click();
  await p.waitForTimeout(1500);
  check((await texto()).includes("5 cartões gerados"), "IA gerou 5 cartões");
  check((await texto()).includes("7 cartões"), "baralho com 7 cartões");
  await main().getByLabel("Assunto").selectOption("Pressão arterial");
  check((await main().locator("li[data-cartao]").count()) === 5, "filtro por assunto");
  await main().getByLabel("Assunto").selectOption("");

  // Suspender e excluir
  await main().locator("li[data-cartao]").filter({ hasText: "pergunta 5" }).getByRole("button").first().click();
  await main().getByRole("button", { name: "Suspender" }).click();
  await p.waitForTimeout(300);
  check((await texto()).includes("1 suspensos"), "cartão suspenso");
  await confirmar("Excluir", "Excluir este cartão?");
  check((await texto()).includes("6 cartões"), "cartão excluído");

  // ---- Questão → cartão ----
  log("cartão a partir de questão");
  await go("#questoes");
  await p.getByRole("button", { name: "Nova questão" }).click();
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Assunto", { exact: true }).fill("Temperatura");
  await dlg().getByLabel("Enunciado").fill("Qual a temperatura axilar normal?");
  const alts = ["35 a 35,5 °C", "35,8 a 37 °C", "37,5 a 38 °C", "38 a 39 °C"];
  for (let i = 0; i < 4; i++) await dlg().getByLabel(`Alternativa ${"ABCD"[i]}`, { exact: true }).fill(alts[i]);
  await dlg().getByLabel("A alternativa B é a correta").check();
  await dlg().getByRole("button", { name: "Adicionar ao banco" }).click();
  await p.waitForTimeout(500);
  await main().getByRole("button", { name: "Criar flashcard" }).click();
  check((await dlg().getByLabel("Frente (pergunta)").inputValue()).includes("temperatura axilar"), "frente vem do enunciado");
  check((await dlg().getByLabel("Verso (resposta)").inputValue()).includes("**B)** 35,8 a 37 °C"), "verso traz a alternativa correta");
  check((await dlg().getByLabel("Baralho").inputValue()) !== "novo", "usa o baralho da disciplina");
  await dlg().getByRole("button", { name: "Salvar", exact: true }).click();
  await p.waitForTimeout(400);
  check((await texto()).includes("Flashcards desta questão"), "questão mostra o cartão criado");

  // ---- Busca e disciplina ----
  await go("#busca");
  await main().getByRole("searchbox").or(main().locator("input")).first().fill("frequência cardíaca");
  await p.waitForTimeout(500);
  check((await texto()).includes("Flashcards"), "busca encontra o cartão");
  await go("#cursos");
  await p.getByRole("link", { name: /3º semestre/ }).first().click();
  await p.waitForTimeout(300);
  await p.getByRole("link", { name: "Semiologia" }).first().click();
  await p.waitForTimeout(300);
  await main().getByRole("tab", { name: /Prática/ }).click();
  check((await texto()).includes("Flashcards para hoje") && (await main().getByRole("link", { name: "Sinais vitais" }).count()) === 1, "aba Prática da disciplina mostra os flashcards");

  // ---- Configuração: limite de novos ----
  await go("#flashcards");
  await main().getByText("Configurar a revisão").click();
  await main().getByLabel("Cartões novos por dia").fill("2");
  await p.waitForTimeout(800);
  const hoje2 = (await main().locator("[data-hoje]").textContent()) ?? "";
  check(/Novos hoje2/.test(hoje2), `limite de novos por dia respeitado (${hoje2})`);
  await p.screenshot({ path: `${OUT}/04-flashcards.png`, fullPage: true });

  // ---- Cronograma ----
  log("cronograma");
  const dataMais = (n) =>
    p.evaluate((n) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }, n);
  const hojeStr = await dataMais(0);
  await go("#cronograma");
  check((await main().getByText("Fase 6").count()) === 0 && (await main().getByRole("heading", { name: "Cronograma" }).count()) === 1, "cronograma é página real");
  check((await main().locator('[data-visao="semana"]').count()) === 1, "abre na semana");
  check((await main().locator('[data-chip^="f:"]').count()) >= 1, "revisões de flashcards de hoje aparecem no calendário");

  // Compromisso semanal
  await main().getByRole("button", { name: "Novo compromisso" }).click();
  await dlg().getByLabel("Tipo").selectOption("aula");
  await dlg().getByLabel("Título").fill("Aula de Semiologia");
  await dlg().getByLabel("Data", { exact: true }).fill(hojeStr);
  await dlg().getByLabel("Horário").fill("08:00");
  await dlg().getByLabel("Duração (min)").fill("100");
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel(/Repetir toda semana/).check();
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(400);
  check((await main().locator('[data-chip^="e:"]').filter({ hasText: "Aula de Semiologia" }).count()) === 1, "compromisso aparece na semana");
  await main().getByRole("button", { name: "Mês", exact: true }).click();
  await p.waitForTimeout(300);
  check((await main().locator('[data-visao="mes"] [data-chip^="e:"]').count()) >= 4, "repetição semanal aparece em todas as semanas do mês");
  await main().getByRole("button", { name: "Semana", exact: true }).click();
  await main().getByRole("button", { name: "Próximo" }).click();
  await p.waitForTimeout(300);
  await main().locator('[data-chip^="e:"]').first().click();
  await dlg().getByRole("button", { name: "Tirar só este dia" }).click();
  await p.waitForTimeout(300);
  check((await main().locator('[data-chip^="e:"]').count()) === 0, "tirar só um dia da série");
  await main().getByRole("button", { name: "Próximo" }).click();
  await p.waitForTimeout(300);
  check((await main().locator('[data-chip^="e:"]').count()) === 1, "as outras semanas continuam");
  await main().getByRole("button", { name: "Hoje" }).click();

  // Prova (vira avaliação da disciplina)
  await main().getByRole("button", { name: "Novo compromisso" }).click();
  await dlg().getByLabel("Tipo").selectOption("prova");
  await dlg().getByLabel("Título").fill("Prova de Semiologia");
  await dlg().getByLabel("Data", { exact: true }).fill(await dataMais(10));
  await dlg().getByRole("button", { name: "Salvar" }).click();
  check(((await dlg().textContent()) ?? "").includes("escolha qual"), "prova sem disciplina é recusada");
  await dlg().getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await dlg().getByLabel("Conteúdo cobrado").fill("Sinais vitais e exame físico");
  await dlg().getByRole("button", { name: "Salvar" }).click();
  await p.waitForTimeout(400);
  await main().getByRole("button", { name: "Mês", exact: true }).click();
  await p.waitForTimeout(300);
  if (!(await main().locator('[data-chip^="a:"]').count())) await main().getByRole("button", { name: "Próximo" }).click();
  check((await main().locator('[data-chip^="a:"]').filter({ hasText: "Prova de Semiologia" }).count()) === 1, "prova aparece no calendário");
  await main().getByRole("button", { name: "Hoje" }).click();

  // Dia: concluir
  await main().getByRole("button", { name: "Dia", exact: true }).click();
  await p.waitForTimeout(300);
  const toggle = main().getByRole("button", { name: /Concluir: Aula de Semiologia/ });
  await toggle.click();
  await p.waitForTimeout(300);
  check((await main().getByRole("button", { name: /Desmarcar: Aula de Semiologia/ }).getAttribute("aria-pressed")) === "true", "concluir no dia");

  // Cronômetro e registro manual
  log("tempo de estudo");
  await main().locator("[data-cronometro]").getByLabel("Disciplina").selectOption({ label: "Semiologia" });
  await main().getByRole("button", { name: "Começar" }).click();
  await p.waitForTimeout(300);
  const agora = await p.evaluate(() => Date.now());
  await p.clock.setSystemTime(agora + 25 * 60_000);
  await p.clock.runFor(2000);
  check(/^25:0\d$/.test(((await main().locator("[data-relogio]").textContent()) ?? "").trim()), "cronômetro conta o tempo");
  await main().getByRole("button", { name: "Parar" }).click();
  check((await dlg().getByLabel("Minutos estudados").inputValue()) === "25", "parar sugere os minutos contados");
  await dlg().getByLabel("O que estudou").fill("Sinais vitais");
  await dlg().getByRole("button", { name: /^Salvar/ }).click();
  await p.waitForTimeout(300);
  await main().getByRole("button", { name: "Registrar tempo" }).click();
  await dlg().getByText("Registrar tempo de estudo").waitFor();
  await dlg().getByLabel("Minutos", { exact: true }).fill("30");
  await p.waitForFunction(() => !document.querySelector("[role=dialog] button[type=submit]")?.disabled);
  await dlg().getByRole("button", { name: "Registrar" }).click();
  await p.waitForTimeout(300);
  check(((await main().locator("[data-meta]").textContent()) ?? "").includes("55 min"), "meta do dia soma cronômetro e registro manual");
  check(((await texto()) ?? "").includes("Tempo estudado neste dia: 55 min"), "dia lista o tempo estudado");

  // Planejador
  log("planejador");
  await main().getByRole("button", { name: "Planejar estudos" }).click();
  await p.waitForTimeout(400);
  const previa = (await dlg().locator("[data-previa]").textContent()) ?? "";
  check(previa.includes("1ª revisão: Prova de Semiologia") && previa.includes("2ª revisão") && previa.includes("Revisão final"), "revisões espaçadas antes da prova");
  check(previa.includes("Prova em") && previa.includes("7, 3 e 1 dia antes"), "cada bloco explica o motivo");
  const nBlocos = Number(/Aplicar ao cronograma \((\d+)\)/.exec((await dlg().getByRole("button", { name: /Aplicar ao cronograma/ }).textContent()) ?? "")?.[1]);
  for (let i = 0; i < 7; i++) await dlg().getByLabel(`Minutos disponíveis: ${["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][i]}`).fill("0");
  await p.waitForTimeout(300);
  check((await dlg().locator("[data-avisos]").textContent()).includes("Não coube"), "sem tempo livre, o planejador avisa o que não coube");
  for (let i = 0; i < 7; i++) await dlg().getByLabel(`Minutos disponíveis: ${["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][i]}`).fill(i === 0 || i === 6 ? "60" : "120");
  await p.waitForTimeout(300);
  await dlg().getByRole("button", { name: /Aplicar ao cronograma/ }).click();
  await p.waitForTimeout(500);
  check(((await texto()) ?? "").includes(`Plano aplicado: ${nBlocos} blocos`), `plano aplicado (${nBlocos} blocos)`);
  await main().getByRole("button", { name: "Planejar estudos" }).click();
  await p.waitForTimeout(300);
  await dlg().getByRole("button", { name: /Refazer o plano/ }).click();
  await p.waitForTimeout(500);
  await main().getByRole("button", { name: "Planejar estudos" }).click();
  await p.waitForTimeout(300);
  check(((await dlg().textContent()) ?? "").includes(`Já existe um plano com ${nBlocos} blocos`), "refazer troca o plano em vez de duplicar");
  await dlg().getByRole("button", { name: "Cancelar" }).click();
  await main().getByRole("button", { name: "Semana", exact: true }).click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/05-cronograma-semana.png`, fullPage: true });
  await main().getByRole("button", { name: "Mês", exact: true }).click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/06-cronograma-mes.png`, fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/07-cronograma-celular.png`, fullPage: true });
  await p.setViewportSize({ width: 1360, height: 900 });

  // Painel
  await go("#inicio");
  const hojeCard = (await main().locator("[data-hoje-cronograma]").textContent()) ?? "";
  check(hojeCard.includes("Aula: Aula de Semiologia") && hojeCard.includes("Estudado hoje: 55 min"), "painel mostra o dia do cronograma");
  check((await main().getByText("Fase 6").count()) === 0, "painel sem aviso da Fase 6");
  await go("#configuracoes");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.getByRole("button", { name: /Exportar/ }).first().click()]);
  const j = JSON.parse(require("fs").readFileSync(await dl.path(), "utf8"));
  check(
    j.formato === "plataforma-estudos/v6" &&
      j.flashcards.baralhos.length >= 1 &&
      j.flashcards.cartoes.length >= 7 &&
      j.flashcards.cartoes.every((c) => c.agenda && typeof c.agenda.due === "string") &&
      j.flashcards.diasDeRevisao.length >= 1 &&
      j.cronograma.eventos.some((e) => e.titulo === "Aula de Semiologia" && e.repetirSemanal && e.excecoes.length === 1) &&
      j.cronograma.eventos.filter((e) => e.origem === "planejador").length === nBlocos &&
      j.cronograma.sessoesDeEstudo.reduce((n, x) => n + x.minutos, 0) === 55,
    "exportação inclui flashcards, cronograma e tempo de estudo",
  );

  // Excluir o baralho
  await p.goto(urlBaralho);
  await p.waitForTimeout(400);
  await main().getByRole("button", { name: "Excluir o baralho" }).click();
  await main().getByRole("group", { name: "Excluir o baralho e os 7 cartões?" }).getByRole("button", { name: "Excluir" }).click();
  await p.waitForTimeout(400);
  check(p.url().endsWith("#flashcards"), "excluir baralho volta para os flashcards");

  return erros;
};

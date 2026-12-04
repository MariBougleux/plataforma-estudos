/** Fase 4: estudos com IA (simulada), geração em etapas, leitor da apostila, grifos, versões, exportação. */
const fs = require("fs");
const { devices } = require("playwright");
const { AMOSTRAS: A } = require("./lib.cjs");

module.exports = async ({ browser, url: URL0, saida: OUT, check, log }) => {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errors = [];
  const dialogs = [];
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push('uncaught ' + e.message));
  p.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  const go = async (hash) => { await p.goto(URL0 + hash); await p.waitForTimeout(500); };
  const dlg = () => p.getByRole('dialog');
  const painel = () => p.locator('section[aria-label="Geração da apostila"]');
  const esperarFim = async (ms = 90000) => {
    await p.waitForFunction(() => !document.querySelector('section[aria-label="Geração da apostila"]') || /pausada|não começou|outra aba|Parou/.test(document.querySelector('section[aria-label="Geração da apostila"]').textContent) && !document.querySelector('section[aria-label="Geração da apostila"] [role=status]'), null, { timeout: ms });
  };

  // Disciplina mínima
  await go('#cursos');
  await p.getByRole('button', { name: 'Novo curso' }).first().click();
  await dlg().getByLabel('Nome').fill('Graduação em Enfermagem');
  await dlg().getByRole('button', { name: 'Salvar' }).click();
  await p.getByRole('button', { name: /Adicionar semestre/ }).click();
  await dlg().getByLabel('Nome').fill('3º semestre');
  await dlg().getByRole('button', { name: 'Salvar' }).click();
  await p.getByRole('link', { name: /3º semestre/ }).first().click();
  await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Nova disciplina' }).first().click();
  await dlg().getByLabel('Nome', { exact: true }).fill('Fundamentos de Enfermagem');
  await dlg().getByRole('button', { name: 'Salvar' }).click();
  await p.waitForTimeout(300);

  // Materiais
  await go('#biblioteca');
  await p.getByRole('button', { name: 'Enviar arquivos' }).click();
  await dlg().locator('input[type=file]').setInputFiles(['insuficiencia-cardiaca.pdf', 'resumo-diureticos.txt', 'escaneado-sinais-vitais.pdf', 'sinais-vitais.pptx', 'semiologia.docx'].map((f) => `${A}/${f}`));
  await p.waitForTimeout(300);
  const discSel = dlg().getByLabel('Disciplina');
  if (await discSel.count()) await discSel.selectOption({ label: 'Fundamentos de Enfermagem' });
  await dlg().getByRole('button', { name: /^Enviar/ }).click();
  await p.waitForFunction(() => !document.querySelector('[role=dialog]')?.textContent?.includes('Enviando…'), null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const fechar = dlg().getByRole('button', { name: /Fechar|Concluir|OK/ });
  if (await fechar.count()) await fechar.first().click();
  await p.waitForTimeout(400);

  // Estudos com IA
  log('Estudos com IA: formulário');
  await go('#estudos-ia');
  await p.screenshot({ path: `${OUT}/01-estudos-form.png`, fullPage: true });
  await p.getByLabel('Disciplina', { exact: true }).selectOption({ label: 'Fundamentos de Enfermagem' });
  await p.waitForTimeout(200);
  for (const nome of ['Insuficiencia cardiaca', 'Resumo diureticos', 'Escaneado sinais vitais']) {
    await p.getByRole('checkbox', { name: new RegExp(nome, 'i') }).check();
  }
  await p.getByRole('button', { name: 'Tudo, com os extras' }).click();
  await p.getByLabel('Orientação para esta apostila').fill('Foco na prova P1.');
  await p.screenshot({ path: `${OUT}/02-estudos-preenchido.png`, fullPage: true });
  await p.getByRole('button', { name: 'Gerar apostila' }).click();
  await p.waitForTimeout(800);
  check(/#apostila-/.test(p.url()), 'abriu a apostila após gerar');
  await p.screenshot({ path: `${OUT}/03-gerando.png` });
  await esperarFim();
  await p.waitForTimeout(1500);
  check((await painel().count()) === 0, 'geração concluída (painel some)');
  const chamadas = await p.evaluate(() => window.__iaTeste?.chamadas ?? []);
  log('chamadas:', chamadas.length, chamadas.map((c) => `${c.tarefa.slice(0, 40).replace(/\n/g, ' ')}|${c.imagens}img|${c.tier}`).join('\n   '));
  check(chamadas.some((c) => c.imagens > 0), 'leitura do escaneado enviou imagens');
  check(chamadas.every((c) => c.bytes < 262144), 'todas as chamadas abaixo de 256 KiB');
  const ultimo = chamadas.find((c) => /DESENVOLVIMENTO TEÓRICO/.test(c.tarefa));
  check(!!ultimo, 'houve etapa de teoria por assunto');

  await p.screenshot({ path: `${OUT}/04-leitor-topo.png` });
  const secoesN = await p.locator('section[data-secao]').count();
  log('seções na tela:', secoesN);
  check(secoesN >= 15, 'todas as seções aparecem');
  check(await p.locator('aside[data-quadro=importante]').count() > 0, 'quadros de destaque');
  check(await p.locator('table').count() > 0, 'tabelas');
  check(await p.locator('[data-fonte]').count() > 0, 'citações de fonte');
  await p.waitForSelector('[data-diagrama] svg', { timeout: 20000 }).catch(() => {});
  check(await p.locator('[data-diagrama] svg').count() > 0, 'diagrama Mermaid desenhado');
  check(dialogs.length === 0, 'nenhum script do texto foi executado');
  check(await p.locator('a[href^="javascript"]').count() === 0, 'link javascript: não virou link');
  check(await p.locator('a[href="https://www.gov.br/saude"]').count() > 0, 'link https mantido');
  await p.locator('section[data-secao="teoria-1"]').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/05-teoria.png` });
  await p.locator('[data-diagrama]').first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/06-diagrama.png` });
  await p.locator('section[data-secao="objetivas-1"]').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/07-questoes.png` });
  // Responder e conferir
  await p.locator('section[data-secao="objetivas-1"] label').filter({ hasText: 'Alternativa B' }).first().click();
  await p.locator('section[data-secao="objetivas-1"]').getByRole('button', { name: 'Conferir' }).first().click();
  await p.waitForTimeout(200);
  check(await p.locator('section[data-secao="objetivas-1"]').getByText(/Acertou|Resposta:/).count() > 0, 'conferir questão mostra resultado');
  await p.locator('section[data-secao="gabarito"]').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/08-gabarito.png` });
  check(await p.locator('section[data-secao="gabarito"]').getByText('Resposta: B').count() > 0, 'gabarito comentado com respostas');
  await p.locator('section[data-secao="flashcards"]').scrollIntoViewIfNeeded();
  await p.locator('section[data-secao="flashcards"] ul button[aria-pressed]').first().click();
  const svgInfo = await p.evaluate(() => { const s = document.querySelector('[data-diagrama] svg'); return s && { w: s.getAttribute('width'), style: s.getAttribute('style'), vb: s.getAttribute('viewBox'), rect: s.getBoundingClientRect().width }; });
  log('svg:', JSON.stringify(svgInfo));
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${OUT}/09-flashcards.png` });

  // Questões da apostila para o banco de questões
  const secObj = p.locator('section[data-secao="objetivas-1"]');
  await secObj.getByRole('button', { name: /Adicionar ao banco de questões \(10\)/ }).click();
  await p.waitForTimeout(300);
  check(await secObj.getByText('No banco de questões').count() === 1, 'questões da seção entram no banco (sem duplicar)');
  // Flashcards da apostila para um baralho com revisão espaçada
  const secFlash = p.locator('section[data-secao="flashcards"]');
  const nFlash = Number(/\((\d+)\)/.exec((await secFlash.getByRole('button', { name: /Levar para os flashcards/ }).textContent()) ?? '')?.[1]);
  await secFlash.getByRole('button', { name: /Levar para os flashcards/ }).click();
  await p.waitForTimeout(300);
  check(nFlash > 0 && (await secFlash.getByText('Nos flashcards, com revisão espaçada').count()) === 1, `flashcards da seção vão para um baralho (${nFlash})`);

  // Grifo por seleção
  log('grifos');
  await p.evaluate(() => {
    const raiz = document.querySelector('[data-secao-texto="teoria-1"]');
    raiz.querySelector('p:nth-of-type(2)')?.scrollIntoView({ block: 'center' });
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const i = n.data.indexOf('pressão arterial');
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + 'pressão arterial'.length);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
        return;
      }
    }
  });
  await p.waitForSelector('[role=toolbar][aria-label="Grifar o trecho"]', { timeout: 3000 }).catch(() => {});
  check(await p.locator('[role=toolbar][aria-label="Grifar o trecho"]').count() === 1, 'barra de grifo aparece na seleção');
  await p.screenshot({ path: `${OUT}/10-barra-grifo.png` });
  await p.getByRole('button', { name: 'Grifar em rosa' }).click();
  await p.waitForTimeout(600);
  check(await p.evaluate(() => CSS.highlights.has('grifo-rosa')), 'grifo rosa aplicado (CSS highlight)');
  await p.screenshot({ path: `${OUT}/11-grifado.png` });
  // Anotar outro trecho
  await p.evaluate(() => {
    const raiz = document.querySelector('[data-secao-texto="teoria-2"]');
    raiz.querySelector('p:nth-of-type(2)')?.scrollIntoView({ block: 'center' });
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const i = n.data.indexOf('conceito central');
      if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 16); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; }
    }
  });
  await p.waitForSelector('[role=toolbar][aria-label="Grifar o trecho"]', { timeout: 3000 }).catch(() => {});
  await p.getByRole('button', { name: 'Anotar' }).click();
  await dlg().getByLabel('Sua anotação').fill('Rever antes da prova');
  await dlg().getByRole('button', { name: 'Salvar' }).click();
  await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Anotações/ }).click();
  await p.waitForTimeout(300);
  check(await p.getByText('Rever antes da prova').count() > 0, 'nota aparece no painel de anotações');
  await p.screenshot({ path: `${OUT}/12-anotacoes.png` });
  await p.getByRole('button', { name: 'Fechar' }).click();

  // Busca na apostila
  await p.getByPlaceholder('Buscar nesta apostila').fill('pressão');
  await p.waitForTimeout(700);
  const st = await p.getByRole('status').filter({ hasText: / de \d+|Nada/ }).first().textContent();
  log('busca:', st);
  check(/1 de \d+/.test(st || ''), 'busca dentro da apostila encontra');
  check(await p.evaluate(() => CSS.highlights.has('busca-apostila')), 'busca marcada no texto');
  await p.screenshot({ path: `${OUT}/13-busca.png` });
  await p.getByPlaceholder('Buscar nesta apostila').fill('');

  // Complementar
  const compAntes = await p.locator('aside[data-quadro=complementar]:visible').count();
  await p.getByLabel('Mostrar complementar').uncheck();
  await p.waitForTimeout(200);
  const compDepois = await p.locator('aside[data-quadro=complementar]:visible').count();
  check(compAntes > 0 && compDepois === 0, `esconder complementar (${compAntes} → ${compDepois})`);
  check(await p.locator('section[data-origem=complementar]:visible').count() === 0, 'seção de atualização (complementar) escondida');
  await p.getByLabel('Mostrar complementar').check();

  // Estudada e favorita
  await p.locator('section[data-secao="teoria-1"]').getByRole('button', { name: 'Marcar como estudada' }).click();
  await p.locator('section[data-secao="teoria-1"]').getByRole('button', { name: 'Marcar como favorita' }).click();
  await p.waitForTimeout(300);
  check(await p.locator('nav[aria-label="Sumário da apostila"] [aria-label="Estudada"]').count() > 0, 'sumário marca seção estudada');

  // Edição com versão
  log('edição e versões');
  await p.locator('section[data-secao="teoria-1"]').getByRole('button', { name: 'Editar o texto' }).click();
  const ta = dlg().getByLabel('Texto da seção');
  await ta.fill((await ta.inputValue()) + '\n\nParágrafo acrescentado pela estudante.');
  await dlg().getByRole('button', { name: 'Salvar nova versão' }).click();
  await p.waitForTimeout(500);
  check(await p.getByText('Parágrafo acrescentado pela estudante.').count() > 0, 'edição aparece');
  check(await p.evaluate(() => CSS.highlights.has('grifo-rosa')), 'grifo continua após edição');
  await p.locator('section[data-secao="teoria-1"]').getByRole('button', { name: 'Versões anteriores' }).click();
  await p.waitForTimeout(500);
  check(await dlg().getByText('Antes de uma edição').count() > 0, 'versão anterior guardada');
  await p.screenshot({ path: `${OUT}/14-versoes.png` });
  await dlg().getByRole('button', { name: 'Restaurar esta versão' }).click();
  await p.waitForTimeout(500);
  check(await p.getByText('Parágrafo acrescentado pela estudante.').count() === 0, 'restaurar versão');

  // Gerar de novo
  await p.locator('section[data-secao="resumo"]').getByRole('button', { name: 'Gerar de novo com a IA' }).click();
  await dlg().getByRole('button', { name: 'Gerar de novo' }).click();
  await p.waitForTimeout(300);
  await esperarFim();
  await p.waitForTimeout(500);
  const ultimaChamada = (await p.evaluate(() => window.__iaTeste.chamadas)).slice(-1)[0];
  check(/RESUMO RÁPIDO/.test(ultimaChamada.tarefa), 'gerar de novo chamou a etapa certa');

  // Incorporar materiais
  log('incorporar');
  await p.getByRole('button', { name: 'Incorporar materiais' }).click();
  await dlg().getByRole('checkbox', { name: /Sinais vitais/ }).first().check();
  await dlg().getByRole('button', { name: 'Incorporar' }).click();
  await p.waitForTimeout(500);
  await esperarFim();
  await p.waitForTimeout(800);
  check(await p.getByText('Acréscimos dos materiais novos').count() > 0, 'acréscimo incorporado a seção existente');
  check(await p.locator('section[data-secao]').filter({ hasText: 'Assunto novo do material incorporado' }).count() > 0, 'assunto novo virou seção');

  // Exportar Markdown e HTML
  await p.getByRole('button', { name: 'Exportar' }).click();
  const [dl] = await Promise.all([p.waitForEvent('download'), dlg().getByRole('button', { name: /Markdown/ }).click()]);
  const md = fs.readFileSync(await dl.path(), 'utf8');
  fs.writeFileSync(`${OUT}/apostila.md`, md);
  check(md.includes('## Gabarito comentado') && md.includes('**1. Resposta:'), 'Markdown exportado com gabarito');
  const [dl2] = await Promise.all([p.waitForEvent('download'), dlg().getByRole('button', { name: /HTML/ }).click()]);
  const html = fs.readFileSync(await dl2.path(), 'utf8');
  fs.writeFileSync(`${OUT}/apostila.html`, html);
  check(html.includes('<svg') && !html.includes('<script') && !/onclick/i.test(html), 'HTML exportado com diagramas e sem scripts');
  await dlg().getByRole('button', { name: 'Fechar' }).last().click();
  const hp = await browser.newPage();
  await hp.setContent(html);
  await hp.screenshot({ path: `${OUT}/15-export-html.png` });
  await hp.close();

  // Pausar, parar, erro e continuar (nova apostila mais lenta)
  log('pausar / parar / erro');
  await p.evaluate(() => (window.__iaTeste.atrasoMs = 1500));
  await go('#estudos-ia');
  await p.getByRole('checkbox', { name: /Resumo diureticos/ }).check();
  await p.getByRole('button', { name: 'Só teoria e revisão' }).click();
  await p.getByRole('button', { name: 'Gerar apostila' }).click();
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Pausar' }).click();
  await p.waitForTimeout(3000);
  check(/pausada/.test(await painel().textContent()), 'pausar termina a etapa e para');
  await p.getByRole('button', { name: 'Continuar' }).click();
  await p.waitForTimeout(700);
  await p.getByRole('button', { name: 'Parar agora' }).click();
  await p.waitForTimeout(800);
  check(/pausada/.test(await painel().textContent()), 'parar agora interrompe');
  await p.evaluate(() => (window.__iaTeste.falharCom = 'rate_limited'));
  await p.getByRole('button', { name: 'Continuar' }).click();
  await p.waitForTimeout(1500);
  const txt = await painel().textContent();
  check(/limite de uso do seu plano/.test(txt), 'erro de limite explicado');
  await p.screenshot({ path: `${OUT}/16-erro-limite.png` });
  await p.evaluate(() => { window.__iaTeste.falharCom = undefined; window.__iaTeste.atrasoMs = 200; });
  await p.getByRole('button', { name: 'Continuar' }).click();
  await esperarFim();
  await p.waitForTimeout(800);
  check((await painel().count()) === 0, 'continuar depois do erro conclui');

  // Busca geral
  await go('#busca');
  await p.getByLabel('Buscar na plataforma').fill('conceito central');
  await p.waitForTimeout(2500);
  check(await p.getByRole('region', { name: 'Apostilas' }).count() > 0, 'busca geral encontra nas apostilas');
  await p.screenshot({ path: `${OUT}/17-busca-geral.png` });
  const hit = p.getByRole('region', { name: 'Apostilas' }).locator('ul ul button').first();
  if (await hit.count()) {
    await hit.click();
    await p.waitForTimeout(1200);
    check(/#apostila-/.test(p.url()), 'resultado abre a apostila');
  }

  // Importar as demais questões das apostilas
  await go('#questoes');
  check((await p.locator('main').textContent()).includes('10 questões'), 'banco com as 10 da seção');
  await p.getByRole('button', { name: 'Importar das apostilas' }).click();
  const imp = dlg().getByRole('button', { name: /Importar todas \((\d+)\)/ });
  await imp.waitFor({ timeout: 10000 });
  await p.waitForFunction(() => !document.querySelector('[role=dialog]')?.textContent?.includes('Lendo as apostilas'), null, { timeout: 10000 });
  const nFalta = Number((await imp.textContent()).match(/\((\d+)\)/)[1]);
  log('faltam importar:', nFalta);
  check(nFalta >= 20, 'importação encontra discursivas, casos e a segunda parte das objetivas');
  await imp.click();
  await p.waitForTimeout(300);
  check((await dlg().textContent()).includes('entraram no banco') && (await dlg().getByRole('button', { name: 'Importar todas (0)' }).isDisabled()), 'importar todas e não duplica');
  await p.screenshot({ path: `${OUT}/17b-importar.png` });
  await dlg().getByRole('button', { name: 'Fechar' }).first().click();
  check((await p.locator('main').textContent()).includes(`${10 + nFalta} questões`), 'banco com todas as questões das apostilas');

  // Lista, painel, disciplina, material
  await go('#apostilas');
  await p.screenshot({ path: `${OUT}/18-apostilas.png` });
  await go('#inicio');
  await p.screenshot({ path: `${OUT}/19-painel.png`, fullPage: true });
  await go('#biblioteca');
  await p.getByRole('link', { name: /Escaneado sinais vitais/ }).first().click();
  await p.waitForTimeout(800);
  check(await p.getByText(/lido pela IA/).count() > 0, 'material escaneado mostra texto lido pela IA');
  await p.screenshot({ path: `${OUT}/20-material-escaneado.png` });

  // Exportação geral
  await go('#configuracoes');
  const exp = p.getByRole('button', { name: /Exportar/ }).first();
  if (await exp.count()) {
    const [dl3] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), exp.click()]);
    const j = JSON.parse(fs.readFileSync(await dl3.path(), 'utf8'));
    check(j.estudosComIa?.apostilas?.length === 2 && j.estudosComIa.apostilas[0].secoes.length > 0, 'exportação geral inclui apostilas e seções');
  }

  // Escuro e celular
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await go('#apostilas');
  await p.getByRole('link').filter({ hasText: /Apostila de teste/ }).first().click();
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await p.waitForTimeout(800);
  await p.locator('section[data-secao="teoria-1"]').scrollIntoViewIfNeeded();
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/21-escuro.png` });
  const m = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await m.newPage();
  mp.on('pageerror', (e) => errors.push('mobile ' + e.message));
  await mp.goto(URL0 + '#estudos-ia');
  await mp.waitForTimeout(800);
  await mp.screenshot({ path: `${OUT}/22-celular-estudos.png` });
  await m.close();

  return errors;
};


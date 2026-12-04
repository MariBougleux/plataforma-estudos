/**
 * Roda os testes de ponta a ponta: node tests/e2e/rodar.cjs [nome…]
 * Cada teste recebe um navegador limpo (banco simulado vazio) e devolve os erros de console encontrados.
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { servir, pastaSaida, verificador } = require("./lib.cjs");

const pedidos = process.argv.slice(2);
const testes = fs
  .readdirSync(__dirname)
  .filter((f) => /^\d\d-.+\.cjs$/.test(f))
  .sort()
  .filter((f) => !pedidos.length || pedidos.some((p) => f.includes(p)));

(async () => {
  const { url, fechar } = await servir();
  const resumo = [];
  for (const arq of testes) {
    const nome = arq.replace(/\.cjs$/, "");
    console.log(`\n=== ${nome}`);
    const v = verificador();
    const browser = await chromium.launch();
    try {
      const erros = (await require(path.join(__dirname, arq))({ browser, url, saida: pastaSaida(nome), ...v })) ?? [];
      v.check(!erros.length, `sem erros no console${erros.length ? ": " + erros.slice(0, 5).join(" | ") : ""}`);
    } catch (e) {
      v.falhas.push(`parou com erro: ${e.message.split("\n").slice(0, 4).join(" ")}`);
      console.log("  ✗ parou com erro:", e.message.split("\n").slice(0, 6).join("\n"));
    } finally {
      await browser.close();
    }
    resumo.push({ nome, falhas: v.falhas });
  }
  fechar();
  console.log("\n=== Resumo");
  for (const r of resumo) console.log(r.falhas.length ? `✗ ${r.nome}: ${r.falhas.length} falha(s)\n   - ${r.falhas.join("\n   - ")}` : `✓ ${r.nome}`);
  process.exit(resumo.some((r) => r.falhas.length) ? 1 : 0);
})();

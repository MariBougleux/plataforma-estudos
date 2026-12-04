/**
 * Apoio aos testes de ponta a ponta (Playwright) sobre o build de teste (`npm run build:teste` → dist-teste/),
 * que traz banco, arquivos e IA simulados. Nada daqui entra no build publicado.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");

const RAIZ = path.resolve(__dirname, "../..");
const DIST = path.join(RAIZ, "dist-teste");
const AMOSTRAS = path.join(__dirname, "amostras");

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".css": "text/css",
};

/** Serve dist-teste/ numa porta livre; devolve o endereço e como fechar. */
function servir() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) throw new Error("Rode antes: npm run build:teste");
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const arq = path.normalize(path.join(DIST, rel));
    if (!arq.startsWith(DIST) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TIPOS[path.extname(arq)] ?? "application/octet-stream" });
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise((ok) =>
    srv.listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${srv.address().port}/index.html`, fechar: () => srv.close() })),
  );
}

/** Pasta (ignorada pelo git) para capturas de tela e arquivos baixados de um teste. */
function pastaSaida(nome) {
  const d = path.join(__dirname, "saida", nome);
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function verificador() {
  const falhas = [];
  const check = (cond, msg) => {
    if (!cond) falhas.push(msg);
    console.log(cond ? "  ✓" : "  ✗", msg);
  };
  const log = (...a) => console.log("•", ...a);
  return { falhas, check, log };
}

/** Abre uma página nova, registrando erros de console e erros não tratados. */
async function novaPagina(browser, opcoes = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true, ...opcoes });
  const p = await ctx.newPage();
  const erros = [];
  p.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  p.on("pageerror", (e) => erros.push("não tratado: " + e.message));
  p.on("dialog", (d) => {
    erros.push("diálogo do navegador: " + d.message());
    d.dismiss();
  });
  return { ctx, p, erros };
}

/** Data local (AAAA-MM-DD) daqui a `dias` dias. */
function dataIso(dias = 0) {
  const d = new Date(Date.now() + dias * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

module.exports = { RAIZ, AMOSTRAS, servir, pastaSaida, verificador, novaPagina, dataIso };

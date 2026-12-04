/**
 * Gera dist/fonte/projeto.json: todo o código-fonte do projeto, publicado
 * junto com a plataforma no claude.ai. Assim o projeto pode ser retomado em
 * outra sessão sem GitHub (ver README, "Continuar o desenvolvimento").
 *
 * Formato: um array JSON com um arquivo por linha:
 *   {"caminho": "src/App.tsx", "conteudo": "..."}               (texto)
 *   {"caminho": "src/fonts/x.woff2", "base64": "..."}          (binário)
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname } from "node:path";

const BINARY = new Set([".woff2", ".woff", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf"]);
const OUT = "dist/fonte/projeto.json";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter((f) => f && existsSync(f) && statSync(f).isFile())
  .sort();

const lines = files.map((caminho) => {
  const buf = readFileSync(caminho);
  return JSON.stringify(
    BINARY.has(extname(caminho).toLowerCase()) ? { caminho, base64: buf.toString("base64") } : { caminho, conteudo: buf.toString("utf8") },
  );
});

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `[\n${lines.join(",\n")}\n]\n`);
console.log(`${OUT}: ${files.length} arquivos, ${(statSync(OUT).size / 1024).toFixed(0)} KB`);

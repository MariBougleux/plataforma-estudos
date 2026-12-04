/**
 * Recria o projeto a partir de um projeto.json baixado da plataforma
 * publicada (arquivo fonte/projeto.json do artifact).
 *
 *   node restaurar-fonte.mjs projeto.json pasta-destino
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, isAbsolute } from "node:path";

const [, , input, outDir = "plataforma-estudos"] = process.argv;
if (!input) {
  console.error("uso: node restaurar-fonte.mjs projeto.json [pasta-destino]");
  process.exit(1);
}
const entries = JSON.parse(readFileSync(input, "utf8"));
for (const { caminho, conteudo, base64 } of entries) {
  const rel = normalize(caminho);
  if (isAbsolute(rel) || rel.startsWith("..")) throw new Error(`caminho inválido: ${caminho}`);
  const target = join(outDir, rel);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, base64 !== undefined ? Buffer.from(base64, "base64") : conteudo);
}
console.log(`${entries.length} arquivos recriados em ${outDir}. Depois: npm install && npm run build`);

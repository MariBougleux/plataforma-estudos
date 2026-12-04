/**
 * Exportação da apostila: Markdown (texto puro, para editar em outro lugar) e
 * HTML (página completa, com tabelas e diagramas, para abrir no navegador e
 * imprimir ou salvar como PDF).
 */
import { ordemLeitura, GABARITO_ID } from "./plan";
import { dadosMd, gabaritoMd } from "./render-md";
import type { Apostila, Secao } from "./types";
import { formatDateTime } from "@/lib/dates";

export function nomeArquivo(titulo: string, ext: string) {
  const base = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, 80);
  return `${base || "apostila"}.${ext}`;
}

export function apostilaMarkdown(a: Apostila, secoes: Map<string, Secao>, extras: { disciplina?: string; materiais: string[] }): string {
  const partes = [
    `# ${a.titulo}`,
    "",
    [extras.disciplina ? `Disciplina: ${extras.disciplina}` : "", `Materiais: ${extras.materiais.join("; ")}`, `Gerada com a versão ${a.promptVersao} do prompt de estudo`, `Exportada em ${formatDateTime(new Date().toISOString())}`]
      .filter(Boolean)
      .map((l) => `- ${l}`)
      .join("\n"),
    "",
    "> Conteúdo gerado por IA a partir dos materiais. Trechos marcados como COMPLEMENTAR não vêm dos materiais e não têm referência verificada: confira na fonte oficial.",
  ];
  const lista = [...secoes.values()];
  for (const item of ordemLeitura(a.etapas)) {
    if (item.id === GABARITO_ID) {
      const g = gabaritoMd(lista);
      if (g) partes.push("", g);
      continue;
    }
    const s = secoes.get(item.id);
    if (!s) continue;
    const md = s.dados ? dadosMd(s.titulo, s.dados) : s.markdown;
    partes.push("", s.origem === "complementar" ? `${md}\n\n> [!COMPLEMENTAR] Esta seção inteira é complementar (não vem dos materiais).` : md);
  }
  return partes.join("\n").trim() + "\n";
}

const CSS_EXPORT = `
:root{--t:#2d2935;--m:#6b6475;--b:#e2dbd0;--s:#f4efe7}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--t);font:16px/1.7 Georgia,"Times New Roman",serif}
main{max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem 4rem}
h1,h2,h3,h4{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.25}
h1{font-size:2rem;margin:0 0 .5rem}
h2{font-size:1.5rem;margin:3rem 0 1rem;padding-top:1rem;border-top:1px solid var(--b)}
h3{font-size:1.2rem;margin:1.8rem 0 .6rem}
h4{font-size:1.05rem;margin:1.4rem 0 .5rem}
.meta{color:var(--m);font:14px/1.5 system-ui,sans-serif}
table{border-collapse:collapse;width:100%;margin:1rem 0;font:14px/1.45 system-ui,sans-serif}
th,td{border:1px solid var(--b);padding:.45rem .6rem;vertical-align:top;text-align:left}
th{background:var(--s)}
aside{border-left:4px solid #b8a6e0;background:#f6f2fc;border-radius:10px;padding:.6rem 1rem;margin:1rem 0}
aside[data-quadro=importante]{border-color:#b8577a;background:#fbe6ec}
aside[data-quadro=atencao]{border-color:#84694c;background:#f3eadb}
aside[data-quadro=dica]{border-color:#557a58;background:#e4eee2}
aside[data-quadro=complementar]{border-color:#437199;background:#e2eef9}
aside p:first-child{margin-top:0}
aside p:last-child{margin-bottom:0}
blockquote{border-left:4px solid var(--b);margin:1rem 0;padding-left:1rem;color:var(--m)}
code,pre{font-family:ui-monospace,Menlo,monospace;font-size:.9em;background:var(--s);border-radius:4px}
pre{padding:.75rem;white-space:pre-wrap}
figure{margin:1rem 0;text-align:center}
figure svg{max-width:100%;height:auto}
[data-fonte]{font:12px system-ui,sans-serif;background:var(--s);border-radius:4px;padding:0 .3rem;color:var(--m)}
label{display:block;border:1px solid var(--b);border-radius:10px;padding:.35rem .7rem;margin:.3rem 0}
ol,ul{padding-left:1.5rem}
article{break-inside:avoid}
@media print{h2{break-before:page;border:0}body{font-size:12pt}a{color:inherit}}
`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Página HTML a partir do conteúdo que está na tela (inclui os diagramas já desenhados). */
export function apostilaHtml(a: Apostila, conteudo: HTMLElement, meta: string[]): string {
  const clone = conteudo.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-nao-exportar], [data-sem-grifo], input, button, script, style").forEach((el) => el.remove());
  clone.querySelectorAll("*").forEach((el) => {
    el.removeAttribute("class");
    el.removeAttribute("style");
    el.removeAttribute("aria-hidden");
    if (el.tagName === "A" && !/^https:\/\//i.test(el.getAttribute("href") ?? "")) el.removeAttribute("href");
    for (const attr of [...el.attributes]) if (attr.name.startsWith("on")) el.removeAttribute(attr.name);
  });
  // Os SVGs dos diagramas guardam o próprio estilo dentro de <style>, que foi removido acima: recoloca a partir do original.
  const svgsOriginais = conteudo.querySelectorAll("[data-diagrama] svg");
  clone.querySelectorAll("[data-diagrama]").forEach((fig, i) => {
    const svg = svgsOriginais[i];
    fig.replaceChildren();
    if (svg) fig.append(svg.cloneNode(true));
  });
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(a.titulo)}</title>
<style>${CSS_EXPORT}</style>
</head>
<body>
<main>
<h1>${esc(a.titulo)}</h1>
<p class="meta">${meta.map(esc).join("<br>")}</p>
<p class="meta">Conteúdo gerado por IA a partir dos materiais. Trechos marcados como complementares não vêm dos materiais e não têm referência verificada: confira na fonte oficial. Para salvar em PDF: abra este arquivo no navegador, use Imprimir e escolha "Salvar como PDF".</p>
${clone.innerHTML}
</main>
</body>
</html>
`;
}

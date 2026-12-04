/**
 * Plugin do Vite: coloca o JS principal e o CSS gerados dentro do index.html
 * (as fontes já vêm embutidas no CSS). As partes carregadas sob demanda
 * continuam como arquivos em assets/; elas não podem importar nada do JS
 * principal, que deixa de existir como arquivo.
 */
export function inlineIntoHtml() {
  return {
    name: "inline-into-html",
    enforce: "post",
    // "post": roda depois do Vite terminar de ajustar os import() do código.
    generateBundle: { order: "post", handler(_options, bundle) {
      const html = Object.values(bundle).find((f) => f.type === "asset" && f.fileName === "index.html");
      if (!html) return;
      let source = String(html.source);
      const entries = new Set(Object.keys(bundle).filter((n) => bundle[n].type === "chunk" && bundle[n].isEntry));
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === "chunk" && file.isEntry) {
          // U+FFFD literal no HTML é recusado na publicação: vira o escape \uFFFD (igual dentro de strings e regex).
          const code = file.code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--").replace(/\uFFFD/g, "\\uFFFD");
          const tag = new RegExp(`<script[^>]*src="\\.?/?${escapeRe(name)}"[^>]*></script>`);
          if (!tag.test(source)) throw new Error(`script ${name} não encontrado no index.html`);
          source = source.replace(tag, () => "").replace("</body>", () => `<script type="module">${code}</script>\n</body>`);
          delete bundle[name];
        } else if (file.type === "chunk") {
          for (const dep of [...file.imports, ...file.dynamicImports]) {
            if (entries.has(dep))
              throw new Error(`${name} importa do JS principal (${dep}), que fica dentro do index.html`);
          }
        } else if (name.endsWith(".css")) {
          const tag = new RegExp(`<link[^>]*href="\\.?/?${escapeRe(name)}"[^>]*>`);
          if (!tag.test(source)) throw new Error(`css ${name} não encontrado no index.html`);
          const css = String(file.source).replace(/<\/style/gi, "<\\/style");
          source = source.replace(tag, () => `<style>${css}</style>`);
          delete bundle[name];
        }
      }
      html.source = source;
    } },
  };
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

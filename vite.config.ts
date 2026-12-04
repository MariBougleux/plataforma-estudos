import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { inlineIntoHtml } from "./scripts/inline-html.mjs";

// O claude.ai só aceita fontes embutidas na página: o build coloca o JS
// principal, o CSS e as fontes dentro do index.html. As partes pesadas que só
// servem a algumas telas (leitor de PDF, leitura de Word/PowerPoint) ficam em
// arquivos próprios em assets/ e são carregadas quando precisam.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), tailwindcss(), mode === "development" ? null : inlineIntoHtml(), mode === "development" ? null : pdfjsResources()],
  define: {
    __DEV_SHIM__: JSON.stringify(mode === "development" || process.env.VITE_DEV_SHIM === "1"),
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    outDir: "dist",
    assetsInlineLimit: (file: string) => file.endsWith(".woff2"),
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1200,
    modulePreload: false,
    rolldownOptions: {
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        // O worker do PDF vem como .mjs; publicado como .js para ser servido como JavaScript.
        assetFileNames: (info) => (info.names[0]?.endsWith(".mjs") ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]"),
      },
    },
  },
}));

/** Copia para pdfjs/ os recursos que o leitor de PDF baixa sob demanda (decodificadores e fontes padrão). */
function pdfjsResources(): Plugin {
  const root = fileURLToPath(new URL("./node_modules/pdfjs-dist/", import.meta.url));
  const pick: Record<string, (f: string) => boolean> = {
    wasm: (f) => /^(jbig2|openjpeg|qcms)/.test(f) && /\.(wasm|js)$/.test(f),
    // O claude.ai não serve .pfb nem .icc: sem eles o pdf.js usa fontes do sistema e a conversão de cor padrão.
    standard_fonts: (f) => f.endsWith(".ttf"),
  };
  return {
    name: "pdfjs-resources",
    apply: "build",
    generateBundle() {
      for (const [dir, ok] of Object.entries(pick))
        for (const f of readdirSync(root + dir).filter(ok)) this.emitFile({ type: "asset", fileName: `pdfjs/${dir}/${f}`, source: readFileSync(`${root}${dir}/${f}`) });
    },
  };
}

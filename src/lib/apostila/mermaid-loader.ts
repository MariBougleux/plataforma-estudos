/**
 * Mermaid (mapas mentais e fluxogramas), carregado só quando um diagrama aparece.
 * No build, os arquivos ficam em mermaid/ (cópia de node_modules/mermaid/dist).
 */
export type MermaidApi = {
  initialize(config: Record<string, unknown>): void;
  render(id: string, code: string): Promise<{ svg: string }>;
};

let loading: Promise<MermaidApi> | null = null;

export function loadMermaid(): Promise<MermaidApi> {
  const url = import.meta.env.DEV ? "/node_modules/mermaid/dist/mermaid.esm.min.mjs" : new URL("mermaid/mermaid.esm.min.js", document.baseURI).href;
  loading ??= import(/* @vite-ignore */ url).then((m: { default: MermaidApi }) => m.default);
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

let queue: Promise<unknown> = Promise.resolve();
let counter = 0;

/** Desenha um diagrama (um por vez). Lança erro se a sintaxe for inválida. */
export function renderMermaid(code: string, dark: boolean): Promise<string> {
  const run = async () => {
    const m = await loadMermaid();
    m.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: dark ? "dark" : "neutral",
      fontFamily: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
      flowchart: { htmlLabels: false },
    });
    const id = `diagrama-${++counter}`;
    try {
      const { svg } = await m.render(id, code);
      return svg;
    } finally {
      // Em caso de erro, o Mermaid deixa um elemento temporário na página.
      document.getElementById(`d${id}`)?.remove();
      document.getElementById(id)?.remove();
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}

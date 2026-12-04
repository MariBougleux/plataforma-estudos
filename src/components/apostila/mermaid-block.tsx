import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { renderMermaid } from "@/lib/apostila/mermaid-loader";
import { useIsDark } from "@/hooks/use-dark";

/** Fluxograma ou mapa mental. Se a sintaxe vier com erro, mostra o texto do diagrama. */
export function MermaidBlock({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const dark = useIsDark();
  const [state, setState] = useState<"carregando" | "ok" | "erro">("carregando");

  useEffect(() => {
    let alive = true;
    setState("carregando");
    renderMermaid(code, dark).then(
      (svg) => {
        if (!alive || !ref.current) return;
        // SVG gerado pelo Mermaid em modo "strict" (rótulos tratados como texto).
        ref.current.innerHTML = svg;
        const el = ref.current.querySelector("svg");
        el?.removeAttribute("height");
        el?.setAttribute("role", "img");
        setState("ok");
      },
      () => alive && setState("erro"),
    );
    return () => {
      alive = false;
    };
  }, [code, dark]);

  return (
    <figure className="my-4 overflow-x-auto rounded-xl border border-border bg-surface p-3" data-diagrama>
      {state === "carregando" && (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Desenhando o diagrama…
        </p>
      )}
      {state === "erro" && (
        <>
          <p className="mb-2 text-[12.5px] text-muted">Não foi possível desenhar este diagrama. O conteúdo dele:</p>
          <pre className="text-[12.5px] whitespace-pre-wrap text-text">{code}</pre>
        </>
      )}
      <div ref={ref} className={state === "ok" ? "mx-auto [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" : "hidden"} />
    </figure>
  );
}

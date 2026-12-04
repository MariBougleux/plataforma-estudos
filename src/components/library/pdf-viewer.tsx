import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Minus, Plus } from "lucide-react";
import { fetchAsset } from "@/platform/assets";
import type { OpenedPdf, PDFDocumentProxy } from "@/lib/library/pdf-engine";
import { IconButton } from "@/components/ui/icon-button";

/**
 * Leitor de PDF: páginas em sequência, desenhadas só quando chegam perto da
 * tela (e liberadas quando se afastam, para não pesar em PDFs longos).
 */
export function PdfViewer({ assetId, initialPage = 1 }: { assetId: string; initialPage?: number }) {
  const [pdf, setPdf] = useState<OpenedPdf | null>(null);
  const [error, setError] = useState("");
  const [ratio, setRatio] = useState(1.414);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const box = useRef<HTMLDivElement>(null);
  const pageEls = useRef(new Map<number, HTMLDivElement>());

  useEffect(() => {
    let cancelled = false;
    let opened: OpenedPdf | null = null;
    (async () => {
      try {
        const [res, engine] = await Promise.all([fetchAsset(assetId), import("@/lib/library/pdf-engine")]);
        opened = await engine.openPdf(await res.arrayBuffer());
        const first = await opened.doc.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        if (cancelled) return opened.close();
        setRatio(vp.height / vp.width);
        setPdf(opened);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Não foi possível abrir o PDF.");
      }
    })();
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [assetId]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Página atual = a que ocupa o meio da tela.
  useEffect(() => {
    if (!pdf) return;
    const onScroll = () => {
      const mid = window.innerHeight / 2;
      for (const [n, el] of pageEls.current) {
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) {
          setCurrent(n);
          setPageInput(String(n));
          break;
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pdf]);

  // Vai para a página pedida (ex.: vindo da busca).
  useEffect(() => {
    if (pdf && initialPage > 1) requestAnimationFrame(() => goTo(initialPage, "auto"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir o PDF, não a cada página pedida depois
  }, [pdf]);

  const goTo = (n: number, behavior: ScrollBehavior = "smooth") => {
    if (!pdf) return;
    const page = Math.min(pdf.doc.numPages, Math.max(1, n));
    pageEls.current.get(page)?.scrollIntoView({ behavior, block: "start" });
    setCurrent(page);
    setPageInput(String(page));
  };

  const pageWidth = Math.max(200, Math.round(Math.min(width, 980) * zoom));

  return (
    <div ref={box} className="w-full">
      {pdf && (
        <div className="sticky top-16 z-20 -mx-1 mb-4 flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-surface/95 px-2 py-1.5 shadow-sm backdrop-blur">
          <IconButton label="Página anterior" onClick={() => goTo(current - 1)} disabled={current <= 1}>
            <ChevronLeft className="size-4" aria-hidden />
          </IconButton>
          <form
            className="flex items-center gap-1.5 text-[13px] text-muted"
            onSubmit={(e) => {
              e.preventDefault();
              goTo(Number(pageInput) || 1);
            }}
          >
            <label htmlFor="pdf-pagina">Página</label>
            <input
              id="pdf-pagina"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              onBlur={() => goTo(Number(pageInput) || current)}
              className="h-8 w-12 rounded-lg border border-border bg-surface text-center text-[14px] text-text"
            />
            <span>de {pdf.doc.numPages}</span>
          </form>
          <IconButton label="Próxima página" onClick={() => goTo(current + 1)} disabled={current >= pdf.doc.numPages}>
            <ChevronRight className="size-4" aria-hidden />
          </IconButton>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <IconButton label="Diminuir zoom" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} disabled={zoom <= 0.5}>
            <Minus className="size-4" aria-hidden />
          </IconButton>
          <button type="button" className="h-8 rounded-lg px-2 text-[13px] text-muted tabular-nums hover:bg-surface-2" onClick={() => setZoom(1)} title="Ajustar à largura">
            {Math.round(zoom * 100)}%
          </button>
          <IconButton label="Aumentar zoom" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={zoom >= 3}>
            <Plus className="size-4" aria-hidden />
          </IconButton>
        </div>
      )}
      {error ? (
        <p className="rounded-xl bg-danger-soft px-4 py-3 text-[14px] text-text">{error}</p>
      ) : !pdf ? (
        <p className="flex items-center gap-2 py-10 text-[14px] text-muted" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Abrindo o PDF…
        </p>
      ) : (
        <div className="overflow-x-auto pb-6">
          <div className="mx-auto flex flex-col items-center gap-4" style={{ width: pageWidth }}>
            {Array.from({ length: pdf.doc.numPages }, (_, i) => i + 1).map((n) => (
              <PdfPage
                key={n}
                n={n}
                doc={pdf.doc}
                width={pageWidth}
                ratio={ratio}
                register={(el) => (el ? pageEls.current.set(n, el) : pageEls.current.delete(n))}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PdfPage({ n, doc, width, ratio, register }: { n: number; doc: PDFDocumentProxy; width: number; ratio: number; register: (el: HTMLDivElement | null) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ownRatio, setOwnRatio] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current!;
    register(el);
    const io = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => {
      io.disconnect();
      register(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- registra o elemento uma vez, ao montar
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    if (!near) {
      // Libera a memória da página fora da tela.
      c.width = 0;
      c.height = 0;
      return;
    }
    let task: { cancel(): void; promise: Promise<void> } | null = null;
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(n);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setOwnRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      c.width = Math.floor(viewport.width);
      c.height = Math.floor(viewport.height);
      task = page.render({ canvas: c, viewport });
      await task.promise.catch(() => undefined);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, width, doc, n]);

  return (
    <div
      ref={wrap}
      data-pagina={n}
      className="relative scroll-mt-32 overflow-hidden rounded-md bg-white shadow-[0_1px_4px_rgba(0,0,0,0.12)]"
      style={{ width, height: Math.round(width * (ownRatio ?? ratio)) }}
      aria-label={`Página ${n}`}
    >
      <canvas ref={canvas} className="block h-full w-full" />
      <span className="absolute right-2 bottom-1.5 rounded bg-black/40 px-1.5 text-[11px] text-white">{n}</span>
    </div>
  );
}

import { ArrowRight, Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, TONE_CLASSES } from "@/components/ui/card";
import { GUIA } from "@/lib/guia";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";

export default function GuiaPage() {
  return (
    <>
      <PageHeader title="Como usar" description="Um roteiro para começar e para aproveitar cada parte da plataforma. Volte aqui sempre que precisar." />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Seções do guia" className="lg:sticky lg:top-24 lg:self-start">
          <ol className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">
            {GUIA.map((s, i) => (
              <li key={s.id}>
                <a href={`#guia`} onClick={(e) => (e.preventDefault(), document.getElementById(`guia-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }))} className="block rounded-full border border-border px-3 py-1 text-[13px] text-muted transition hover:text-text lg:rounded-lg lg:border-0 lg:py-1.5">
                  {i + 1}. {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex flex-col gap-5">
          {GUIA.map((s, i) => (
            <Card key={s.id} id={`guia-${s.id}`} className="scroll-mt-24">
              <div className="mb-3 flex items-start gap-3">
                <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-xl text-[14px] font-semibold", TONE_CLASSES[s.tom])}>{i + 1}</span>
                <div>
                  <h2 className="font-sans text-[16px] font-semibold tracking-normal text-text">{s.titulo}</h2>
                  <p className="text-[13.5px] text-muted">{s.resumo}</p>
                </div>
              </div>
              <ol className="flex flex-col gap-2.5 pl-11">
                {s.itens.map((it, k) => (
                  <li key={k} className="list-decimal text-[14px] leading-relaxed text-text marker:text-muted">
                    {it.texto}
                    {it.rota && (
                      <a href={href(it.rota)} className="ml-1.5 inline-flex items-center gap-0.5 text-[13px] font-medium whitespace-nowrap text-accent hover:underline">
                        {it.rotulo} <ArrowRight className="size-3.5" aria-hidden />
                      </a>
                    )}
                  </li>
                ))}
              </ol>
              {s.dicas && (
                <div className="mt-4 ml-11 rounded-xl bg-surface-2/70 p-3.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold tracking-wide text-muted uppercase">
                    <Lightbulb className="size-3.5" aria-hidden /> Dicas
                  </p>
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] leading-relaxed text-text">
                    {s.dicas.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}

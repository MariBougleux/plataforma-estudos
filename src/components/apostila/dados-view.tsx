/** Seções geradas como dados: questões, casos avaliativos e flashcards. */
import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DadosSecao } from "@/lib/apostila/types";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";

const LETRAS = ["A", "B", "C", "D"] as const;

function Objetivas({ d, idPrefix, gabaritoId }: { d: Extract<DadosSecao, { tipo: "objetivas" }>; idPrefix: string; gabaritoId: string }) {
  const [resp, setResp] = useState<Record<number, string>>({});
  const [conferidas, setConferidas] = useState<Set<number>>(new Set());
  return (
    <ol className="flex flex-col gap-6">
      {d.questoes.map((q, i) => {
        const n = d.inicio + i;
        const conferida = conferidas.has(n);
        return (
          <li key={i} className="flex flex-col gap-2.5">
            <div className="flex gap-2">
              <span className="font-semibold text-text">{n}.</span>
              <Markdown source={q.enunciado} idPrefix={`${idPrefix}-q${n}`} className="[&>p:first-child]:mt-0 [&>p:last-child]:mb-0" />
            </div>
            <div role="radiogroup" aria-label={`Alternativas da questão ${n}`} className="flex flex-col gap-1.5 pl-6">
              {LETRAS.map((k) => {
                const marcada = resp[n] === k;
                const certa = conferida && k === q.correta;
                const errada = conferida && marcada && k !== q.correta;
                return (
                  <label
                    key={k}
                    className={cn(
                      "flex cursor-pointer gap-2.5 rounded-xl border px-3 py-2 text-[15px] transition",
                      certa ? "border-salvia bg-salvia-soft" : errada ? "border-danger bg-danger-soft" : marcada ? "border-accent bg-accent-soft/50" : "border-border hover:bg-surface-2/60",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${idPrefix}-q${n}`}
                      className="sr-only"
                      checked={marcada}
                      onChange={() => {
                        setResp((r) => ({ ...r, [n]: k }));
                        setConferidas((c) => (c.has(n) ? new Set([...c].filter((x) => x !== n)) : c));
                      }}
                    />
                    <span className="font-semibold">{k})</span>
                    <span className="min-w-0 flex-1">{q.alternativas[k]}</span>
                    {certa && <Check className="size-4 shrink-0 text-salvia" aria-label="Correta" />}
                    {errada && <X className="size-4 shrink-0 text-danger" aria-label="Incorreta" />}
                  </label>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3 pl-6 text-[12.5px] text-muted" data-sem-grifo>
              <Button size="sm" variant="outline" disabled={!resp[n]} onClick={() => setConferidas((c) => new Set(c).add(n))}>
                Conferir
              </Button>
              {conferida && (
                <span>
                  {resp[n] === q.correta ? "Acertou." : `Resposta: ${q.correta}.`}{" "}
                  <a href={`#${gabaritoId}`} onClick={(e) => (e.preventDefault(), document.getElementById(gabaritoId)?.scrollIntoView({ behavior: "smooth" }))} className="text-accent underline underline-offset-2">
                    Ver o comentário no gabarito
                  </a>
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Flashcards({ d }: { d: Extract<DadosSecao, { tipo: "flashcards" }> }) {
  const [viradas, setViradas] = useState<Set<number>>(new Set());
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted" data-sem-grifo>
        <span>Toque num cartão para ver a resposta. Para revisar com repetição espaçada, use "Levar para os flashcards" no fim da seção.</span>
        {viradas.size > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setViradas(new Set())}>
            <RotateCcw className="size-3.5" aria-hidden /> Desvirar todos
          </Button>
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {d.cartoes.map((c, i) => {
          const virado = viradas.has(i);
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={virado}
                onClick={() => setViradas((v) => (v.has(i) ? new Set([...v].filter((x) => x !== i)) : new Set(v).add(i)))}
                className={cn("flex min-h-28 w-full flex-col justify-between gap-2 rounded-2xl border p-4 text-left transition", virado ? "border-salvia bg-salvia-soft" : "border-border bg-surface hover:bg-surface-2/60")}
              >
                <span className="text-[15px] leading-snug text-text">{virado ? c.verso : c.frente}</span>
                <span className="text-[11.5px] text-muted">{virado ? (c.fonte ? `Fonte: ${c.fonte.replace(/^\[?\s*fonte:\s*/i, "").replace(/\]\s*$/, "")}` : "Resposta") : c.assunto || "Pergunta"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function DadosView({ d, idPrefix, gabaritoId }: { d: DadosSecao; idPrefix: string; gabaritoId: string }) {
  switch (d.tipo) {
    case "objetivas":
      return <Objetivas d={d} idPrefix={idPrefix} gabaritoId={gabaritoId} />;
    case "discursivas":
      return (
        <ol className="flex flex-col gap-5">
          {d.questoes.map((q, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-semibold text-text">{i + 1}.</span>
              <div className="min-w-0 flex-1">
                <Markdown source={q.enunciado} idPrefix={`${idPrefix}-d${i}`} className="[&>p:first-child]:mt-0" />
                {q.assunto && <p className="text-[12px] text-muted">{q.assunto}</p>}
              </div>
            </li>
          ))}
        </ol>
      );
    case "casos-avaliativos":
      return (
        <div className="flex flex-col gap-6">
          {d.casos.map((c, i) => (
            <article key={i} className="rounded-2xl border border-border p-4">
              <h3 className="mb-2 font-sans text-[16px] font-semibold text-text">
                Caso {i + 1}
                {c.titulo ? ` — ${c.titulo}` : ""}
              </h3>
              <Markdown source={c.apresentacao} idPrefix={`${idPrefix}-c${i}`} className="[&>p:first-child]:mt-0" />
              <p className="mt-3 text-[14px] font-semibold text-text">Perguntas</p>
              <ol className="mt-1 list-decimal pl-6 text-[15px] leading-relaxed">
                {c.perguntas.map((p, j) => (
                  <li key={j} className="my-1">
                    {p}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      );
    case "flashcards":
      return <Flashcards d={d} />;
  }
}

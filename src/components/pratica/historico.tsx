/** Histórico de respostas de uma questão e links para a teoria relacionada. */
import { useMemo } from "react";
import { BookOpenText } from "lucide-react";
import { Markdown } from "@/components/apostila/markdown";
import { Badge } from "@/components/ui/badge";
import { apostilas } from "@/lib/apostila/store";
import { abrirApostilaEm } from "@/lib/apostila/preselecao";
import { formatDateTime } from "@/lib/dates";
import { simulados } from "@/lib/pratica/store";
import { teoriaRelacionada } from "@/lib/pratica/teoria";
import { href } from "@/lib/router";
import { PESO_RESULTADO } from "@/lib/pratica/registro";
import { formatarTempo } from "@/lib/pratica/simulado";
import { RESULTADO_LABEL, type Historico, type Questao, type Resultado } from "@/lib/pratica/types";
import { letraDe } from "./questao-view";

const TOM: Record<Resultado, "salvia" | "bege" | "rosa"> = { certa: "salvia", parcial: "bege", errada: "rosa" };

export function HistoricoLista({ q, h }: { q: Questao; h?: Historico }) {
  const sims = simulados.useAll();
  const tentativas = h?.tentativas ?? [];
  if (!tentativas.length) return <p className="text-[13.5px] text-muted">Ainda não respondida.</p>;
  const pontos = tentativas.reduce((n, t) => n + PESO_RESULTADO[t.resultado], 0);
  const pct = Math.round((pontos / tentativas.length) * 100);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13.5px] text-text">
        {tentativas.length} {tentativas.length === 1 ? "tentativa" : "tentativas"} · {pct}% de acerto
      </p>
      <ol className="flex flex-col divide-y divide-border rounded-xl border border-border" aria-label="Tentativas, da mais recente para a mais antiga">
        {[...tentativas].reverse().map((t, i) => {
          const sim = t.simuladoId ? sims.find((s) => s.id === t.simuladoId) : undefined;
          return (
            <li key={`${t.em}-${i}`} className="flex flex-col gap-1.5 px-3 py-2.5">
              <div className="flex items-start gap-2 text-[13px]">
                <Badge tone={TOM[t.resultado]} className="shrink-0">
                  {RESULTADO_LABEL[t.resultado]}
                </Badge>
                <span className="min-w-0 text-muted">
                  {[formatDateTime(t.em), q.tipo === "objetiva" && t.escolhida >= 0 ? `marcou ${letraDe(q, t.escolhida)}` : "", t.segundos > 0 ? formatarTempo(t.segundos) : ""].filter(Boolean).join(" · ")}
                  <span className="block">
                    {t.modo === "avulsa" ? (
                      "Fora de simulado"
                    ) : sim ? (
                      <a href={href("simulado", sim.id)} className="text-accent hover:underline">
                        {sim.titulo}
                      </a>
                    ) : (
                      `Simulado (${t.modo === "prova" ? "modo prova" : "modo estudo"})`
                    )}
                  </span>
                </span>
              </div>
              {(t.texto || t.correcaoIa) && (
                <details className="text-[13.5px]">
                  <summary className="cursor-pointer text-muted hover:text-text">Ver a resposta{t.correcaoIa ? " e a correção da IA" : ""}</summary>
                  {t.texto && <p className="mt-2 whitespace-pre-line text-text">{t.texto}</p>}
                  {t.correcaoIa && (
                    <div className="mt-2 rounded-xl bg-lilas-soft/40 px-3 py-2">
                      <Markdown source={t.correcaoIa} idPrefix={`h-${q.id}-${i}`} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />
                    </div>
                  )}
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function TeoriaLinks({ q }: { q: Questao }) {
  const aps = apostilas.useAll();
  const lista = useMemo(() => teoriaRelacionada(q, aps), [q, aps]);
  const origem = q.apostilaId ? aps.find((a) => a.id === q.apostilaId) : undefined;
  if (!lista.length && !origem) return <p className="text-[13.5px] text-muted">Nenhuma seção de teoria com este assunto nas apostilas.</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {lista.map((t) => (
        <li key={`${t.apostilaId}-${t.secaoId}`}>
          <button type="button" onClick={() => abrirApostilaEm(t.apostilaId, t.secaoId)} className="flex items-start gap-2 text-left text-[14px] text-accent hover:underline">
            <BookOpenText className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {t.titulo} <span className="text-muted">· {t.apostila}</span>
            </span>
          </button>
        </li>
      ))}
      {origem && !lista.some((t) => t.apostilaId === origem.id) && (
        <li>
          <a href={href("apostila", origem.id)} className="flex items-start gap-2 text-[14px] text-accent hover:underline">
            <BookOpenText className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Apostila de origem: {origem.titulo}
            </span>
          </a>
        </li>
      )}
    </ul>
  );
}

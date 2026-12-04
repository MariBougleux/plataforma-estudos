import { disciplinas } from "@/lib/academic/store";
import { ASSESSMENT_TYPE_LABELS, type Avaliacao } from "@/lib/academic/types";
import { daysUntil, formatDate, relativeDays } from "@/lib/dates";
import { href } from "@/lib/router";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { Tone } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const ASSESSMENT_TONE: Record<Avaliacao["tipo"], Tone> = {
  prova: "rosa",
  trabalho: "azul",
  seminario: "lilas",
  atividade: "salvia",
  outro: "bege",
};

/** Lista compacta de avaliações; cada item leva à disciplina. */
export function AssessmentList({ items, showSubject, emptyText, limit }: { items: Avaliacao[]; showSubject?: boolean; emptyText: string; limit?: number }) {
  const discs = disciplinas.useAll();
  if (items.length === 0) return <EmptyState title={emptyText} />;
  return (
    <ul className="flex flex-col gap-1">
      {items.slice(0, limit).map((a) => {
        const d = discs.find((x) => x.id === a.disciplinaId);
        const n = daysUntil(a.data);
        return (
          <li key={a.id}>
            <a href={href("disciplina", a.disciplinaId)} className="flex items-start gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-2">
              <div className="w-12 shrink-0 text-center">
                {a.data ? (
                  <>
                    <p className="text-[18px] leading-none font-semibold text-text tabular-nums">{a.data.slice(8, 10)}</p>
                    <p className="mt-0.5 text-[11px] text-muted uppercase">{formatDate(a.data, "curta").split(" ").slice(-1)[0]}</p>
                  </>
                ) : (
                  <p className="text-[12px] text-muted">sem data</p>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-text">{a.titulo}</p>
                <p className="truncate text-[12.5px] text-muted">
                  {showSubject && d ? `${d.nome} · ` : ""}
                  {a.hora ? `${a.hora} · ` : ""}
                  <span className={cn(n !== null && n < 0 && "text-danger", n !== null && n >= 0 && n <= 3 && "font-medium text-text")}>
                    {relativeDays(n)}
                  </span>
                </p>
              </div>
              <Badge tone={ASSESSMENT_TONE[a.tipo]} className="shrink-0">
                {ASSESSMENT_TYPE_LABELS[a.tipo]}
              </Badge>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

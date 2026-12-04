import { CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { aulas, avaliacoes, professores } from "@/lib/academic/store";
import { lessonCountLabel, subjectProgress, upcoming } from "@/lib/academic/queries";
import { ASSESSMENT_TYPE_LABELS, type Disciplina } from "@/lib/academic/types";
import { daysUntil, formatDate, relativeDays } from "@/lib/dates";
import { href } from "@/lib/router";
import { SubjectIcon } from "./pickers";

export function SubjectCard({ d }: { d: Disciplina }) {
  const allAulas = aulas.useAll();
  const allAval = avaliacoes.useAll();
  const profs = professores.useAll();
  const mine = allAulas.filter((a) => a.disciplinaId === d.id);
  const done = mine.filter((a) => a.status === "concluida").length;
  const next = upcoming(
    allAval.filter((a) => a.disciplinaId === d.id),
    ["prova", "trabalho", "seminario", "atividade", "outro"],
  )[0];
  const names = d.professorIds.map((id) => profs.find((p) => p.id === id)?.nome).filter(Boolean);
  return (
    <a href={href("disciplina", d.id)} className="group block rounded-[var(--radius-card)] focus-visible:outline-none">
      <Card className="flex h-full flex-col gap-3 transition group-hover:border-ring/50 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
        <div className="flex items-start gap-3">
          <SubjectIcon icon={d.icone} tone={d.cor} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-snug font-semibold text-text">{d.nome}</p>
            <p className="truncate text-[12.5px] text-muted">{[d.codigo, names.join(", ")].filter(Boolean).join(" · ") || "Sem professor cadastrado"}</p>
          </div>
        </div>
        <div className="mt-auto">
          <ProgressBar value={subjectProgress(d.id, allAulas)} label={`Progresso em ${d.nome}`} />
          <p className="mt-1 text-[12px] text-muted">{mine.length ? lessonCountLabel(done, mine.length) : "Nenhuma aula cadastrada"}</p>
        </div>
        {next && (
          <p className="flex items-center gap-1.5 border-t border-border pt-2.5 text-[12.5px] text-text">
            <CalendarClock className="size-3.5 shrink-0 text-muted" aria-hidden />
            <span className="truncate">
              {ASSESSMENT_TYPE_LABELS[next.tipo]}: {formatDate(next.data, "curta")} ({relativeDays(daysUntil(next.data))})
            </span>
          </p>
        )}
      </Card>
    </a>
  );
}

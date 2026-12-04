import { useState } from "react";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PeriodDialog, SubjectDialog } from "@/components/academic/forms";
import { SubjectCard } from "@/components/academic/subject-card";
import { AssessmentList } from "@/components/academic/assessment-list";
import { avaliacoes, disciplinas, periodos, programas } from "@/lib/academic/store";
import { PERIOD_STATUS_LABELS } from "@/lib/academic/types";
import { deletePeriodo } from "@/lib/cascade";
import { formatDate } from "@/lib/dates";
import { todayLocal } from "@/lib/data/ids";
import { href, navigate } from "@/lib/router";
import { DependentsMessage, STATUS_TONE } from "./cursos";

export default function PeriodoPage({ id }: { id: string }) {
  const loaded = periodos.useLoaded();
  const per = periodos.useItem(id);
  const prog = programas.useItem(per?.programaId);
  const discs = disciplinas.useAll().filter((d) => d.periodoId === id);
  const allAval = avaliacoes.useAll();
  const [dlg, setDlg] = useState<"editar" | "disciplina" | "excluir" | null>(null);

  if (!per) return loaded ? <NotFound what="Semestre" backHref={href("cursos")} backLabel="Voltar para Cursos e disciplinas" /> : <LoadingBlock />;

  const active = discs.filter((d) => !d.arquivada);
  const archived = discs.filter((d) => d.arquivada);
  const ids = new Set(active.map((d) => d.id));
  const today = todayLocal();
  const nextAval = allAval.filter((a) => ids.has(a.disciplinaId) && !a.concluida && (!a.data || a.data >= today));

  return (
    <>
      <Breadcrumbs items={[{ label: "Cursos", href: href("cursos") }, { label: prog?.nome ?? "Curso" }, { label: per.nome }]} />
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[per.status]}>{PERIOD_STATUS_LABELS[per.status]}</Badge>
            {per.inicio && per.fim && (
              <span className="text-[13px] text-muted">
                {formatDate(per.inicio)} a {formatDate(per.fim)}
              </span>
            )}
          </div>
          <h1 className="text-[28px] leading-tight font-medium text-text sm:text-[32px]">{per.nome}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button onClick={() => setDlg("disciplina")}>
            <Plus className="size-4" aria-hidden />
            Nova disciplina
          </Button>
          <IconButton label="Editar semestre" onClick={() => setDlg("editar")}>
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Excluir semestre" tone="danger" onClick={() => setDlg("excluir")}>
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Disciplinas">
          {active.length === 0 ? (
            <EmptyState
              title="Nenhuma disciplina neste semestre"
              description="Cadastre as disciplinas para organizar aulas, avaliações e materiais de cada uma."
              action={
                <Button onClick={() => setDlg("disciplina")}>
                  <Plus className="size-4" aria-hidden />
                  Nova disciplina
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {active.map((d) => (
                <SubjectCard key={d.id} d={d} />
              ))}
            </div>
          )}
          {archived.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-[14px] font-medium text-muted hover:text-text">Arquivadas ({archived.length})</summary>
              <div className="mt-4 grid gap-4 opacity-80 sm:grid-cols-2">
                {archived.map((d) => (
                  <SubjectCard key={d.id} d={d} />
                ))}
              </div>
            </details>
          )}
        </section>
        <Card className="self-start">
          <CardHeader icon={<CalendarClock className="size-4" aria-hidden />} title="Avaliações do semestre" tone="rosa" />
          <AssessmentList items={nextAval} showSubject emptyText="Nenhuma avaliação pendente." />
        </Card>
      </div>

      {dlg === "editar" && <PeriodDialog item={per} programaId={per.programaId} onClose={() => setDlg(null)} />}
      {dlg === "disciplina" && <SubjectDialog periodoId={per.id} onClose={() => setDlg(null)} />}
      {dlg === "excluir" && (
        <ConfirmDialog
          title={`Excluir “${per.nome}”?`}
          message={<DependentsMessage kind="periodo" id={per.id} />}
          onConfirm={() => {
            deletePeriodo(per.id);
            navigate(href("cursos"));
          }}
          onClose={() => setDlg(null)}
        />
      )}
    </>
  );
}

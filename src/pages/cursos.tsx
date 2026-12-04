import { useState } from "react";
import { GraduationCap, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock } from "@/components/ui/loading";
import { ProgressBar } from "@/components/ui/progress";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PeriodDialog, ProfessorDialog, ProgramDialog } from "@/components/academic/forms";
import { aulas, disciplinas, periodos, professores, programas } from "@/lib/academic/store";
import { lessonProgress } from "@/lib/academic/queries";
import { PERIOD_STATUS_LABELS, PROGRAM_TYPE_LABELS, type Periodo, type Professor, type Programa } from "@/lib/academic/types";
import { countDependents, deleteProfessor, deletePrograma } from "@/lib/cascade";
import { formatDate } from "@/lib/dates";
import { href } from "@/lib/router";

type DialogState =
  | { kind: "programa"; item?: Programa }
  | { kind: "periodo"; programaId: string; item?: Periodo }
  | { kind: "professor"; item?: Professor }
  | { kind: "excluir-programa"; item: Programa }
  | { kind: "excluir-professor"; item: Professor }
  | null;

export const STATUS_TONE = { planejado: "bege", "em-andamento": "salvia", concluido: "azul" } as const;

export default function CursosPage() {
  const loaded = programas.useLoaded();
  const list = programas.useAll();
  const [dlg, setDlg] = useState<DialogState>(null);
  const close = () => setDlg(null);

  return (
    <>
      <PageHeader
        title="Cursos e disciplinas"
        description="Curso → semestre → disciplina → unidade → aula. Sem limite de quantidade."
        actions={
          <Button onClick={() => setDlg({ kind: "programa" })}>
            <Plus className="size-4" aria-hidden />
            Novo curso
          </Button>
        }
      />
      {!loaded ? (
        <LoadingBlock />
      ) : list.length === 0 ? (
        <EmptyState
          title="Nenhum curso cadastrado"
          description="Comece cadastrando sua graduação. Depois você adiciona os semestres e, em cada um, as disciplinas. Residência, especialização ou concurso entram da mesma forma, quando chegar a hora."
          action={
            <Button onClick={() => setDlg({ kind: "programa" })}>
              <Plus className="size-4" aria-hidden />
              Cadastrar curso
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {list.map((p) => (
            <ProgramCard
              key={p.id}
              p={p}
              onEdit={() => setDlg({ kind: "programa", item: p })}
              onDelete={() => setDlg({ kind: "excluir-programa", item: p })}
              onAddPeriod={() => setDlg({ kind: "periodo", programaId: p.id })}
            />
          ))}
        </div>
      )}

      {loaded && (
        <ProfessorsCard
          onAdd={() => setDlg({ kind: "professor" })}
          onEdit={(item) => setDlg({ kind: "professor", item })}
          onDelete={(item) => setDlg({ kind: "excluir-professor", item })}
        />
      )}

      {dlg?.kind === "programa" && <ProgramDialog item={dlg.item} onClose={close} />}
      {dlg?.kind === "periodo" && <PeriodDialog item={dlg.item} programaId={dlg.programaId} onClose={close} />}
      {dlg?.kind === "professor" && <ProfessorDialog item={dlg.item} onClose={close} />}
      {dlg?.kind === "excluir-programa" && (
        <ConfirmDialog
          title={`Excluir “${dlg.item.nome}”?`}
          message={<DependentsMessage kind="programa" id={dlg.item.id} />}
          onConfirm={() => deletePrograma(dlg.item.id)}
          onClose={close}
        />
      )}
      {dlg?.kind === "excluir-professor" && (
        <ConfirmDialog
          title={`Excluir ${dlg.item.nome}?`}
          message="O professor sai das disciplinas em que estava. As disciplinas não são alteradas de outra forma."
          onConfirm={() => deleteProfessor(dlg.item.id)}
          onClose={close}
        />
      )}
    </>
  );
}

export function DependentsMessage({ kind, id }: { kind: "programa" | "periodo" | "disciplina"; id: string }) {
  const c = countDependents(kind, id);
  const parts = [
    c.periodos && `${c.periodos} semestre(s)`,
    c.disciplinas && `${c.disciplinas} disciplina(s)`,
    c.aulas && `${c.aulas} aula(s)`,
    c.avaliacoes && `${c.avaliacoes} avaliação(ões)`,
  ].filter(Boolean);
  return (
    <>
      <p>{parts.length ? `Também serão excluídos: ${parts.join(", ")}.` : "Não há outros itens ligados."}</p>
      <p className="mt-2 text-muted">Materiais, apostilas, questões, flashcards, compromissos do cronograma e conversas do tutor não são apagados: só deixam de estar ligados. Esta ação não pode ser desfeita.</p>
    </>
  );
}

function ProgramCard({ p, onEdit, onDelete, onAddPeriod }: { p: Programa; onEdit: () => void; onDelete: () => void; onAddPeriod: () => void }) {
  const pers = periodos.useAll().filter((x) => x.programaId === p.id);
  const discs = disciplinas.useAll();
  const allAulas = aulas.useAll();
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start gap-3">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <GraduationCap className="size-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[21px] leading-tight font-medium text-text">{p.nome}</h2>
          <p className="text-[13px] text-muted">{[PROGRAM_TYPE_LABELS[p.tipo], p.instituicao].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex items-center gap-1">
          <IconButton label="Editar curso" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Excluir curso" tone="danger" onClick={onDelete}>
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {pers.map((per) => {
          const ds = discs.filter((d) => d.periodoId === per.id && !d.arquivada);
          const ids = new Set(ds.map((d) => d.id));
          const progress = lessonProgress(allAulas.filter((a) => ids.has(a.disciplinaId)));
          return (
            <a
              key={per.id}
              href={href("periodo", per.id)}
              className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface-2/40 p-4 transition hover:border-ring/50 hover:bg-surface-2/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[15px] font-semibold text-text">{per.nome}</span>
                <Badge tone={STATUS_TONE[per.status]}>{PERIOD_STATUS_LABELS[per.status]}</Badge>
              </div>
              <span className="text-[12.5px] text-muted">
                {ds.length} disciplina(s)
                {per.inicio && per.fim ? ` · ${formatDate(per.inicio, "curta")} a ${formatDate(per.fim, "curta")}` : ""}
              </span>
              <ProgressBar value={progress} label={`Progresso em ${per.nome}`} />
            </a>
          );
        })}
        <button
          type="button"
          onClick={onAddPeriod}
          className="flex min-h-[112px] items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-[14px] text-muted transition hover:border-ring/60 hover:bg-surface-2/50 hover:text-text"
        >
          <Plus className="size-4" aria-hidden />
          Adicionar semestre
        </button>
      </div>
    </Card>
  );
}

function ProfessorsCard({ onAdd, onEdit, onDelete }: { onAdd: () => void; onEdit: (p: Professor) => void; onDelete: (p: Professor) => void }) {
  const list = professores.useAll();
  const discs = disciplinas.useAll();
  return (
    <Card className="mt-6">
      <CardHeader
        icon={<UserRound className="size-4" aria-hidden />}
        title="Professores"
        tone="azul"
        action={
          <Button size="sm" variant="soft" onClick={onAdd}>
            <Plus className="size-3.5" aria-hidden />
            Novo
          </Button>
        }
      />
      {list.length === 0 ? (
        <EmptyState title="Nenhum professor cadastrado" description="Você também pode cadastrar professores direto na disciplina." />
      ) : (
        <ul className="divide-y divide-border">
          {list.map((p) => {
            const n = discs.filter((d) => d.professorIds.includes(p.id)).length;
            return (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-text">{p.nome}</p>
                  <p className="truncate text-[12.5px] text-muted">{[p.contato, `${n} disciplina(s)`].filter(Boolean).join(" · ")}</p>
                </div>
                <IconButton label={`Editar ${p.nome}`} onClick={() => onEdit(p)}>
                  <Pencil className="size-4" aria-hidden />
                </IconButton>
                <IconButton label={`Excluir ${p.nome}`} tone="danger" onClick={() => onDelete(p)}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

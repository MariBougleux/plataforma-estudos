import { useEffect, useState } from "react";
import { apostilas } from "@/lib/apostila/store";
import { novoEstudoCom } from "@/lib/apostila/preselecao";
import { ApostilaCard } from "@/components/apostila/apostila-card";
import { CircleHelp, Layers, NotebookPen, Sparkles, Timer } from "lucide-react";
import { contar, novosRestantesHoje } from "@/lib/flashcards/fila";
import { revisar } from "@/lib/flashcards/navegar";
import { baralhos, cartoes, useDiaDeHoje } from "@/lib/flashcards/store";
import { usePreferences } from "@/lib/preferences/store";
import { erros, historicos, questoes } from "@/lib/pratica/store";
import { PESO_RESULTADO } from "@/lib/pratica/registro";
import { abrirQuestoesCom, novoSimuladoCom } from "@/lib/pratica/navegar";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, CheckCircle2, Circle, CircleDot, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { ProgressBar } from "@/components/ui/progress";
import { Tabs } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AssessmentDialog, LessonDialog, SubjectDialog, UnitDialog } from "@/components/academic/forms";
import { SubjectIcon } from "@/components/academic/pickers";
import { ASSESSMENT_TONE } from "@/components/academic/assessment-list";
import { AddMaterialButtons } from "@/components/library/add-material";
import { MaterialList } from "@/components/library/material-list";
import { aulas, avaliacoes, disciplinas, moveItem, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { lessonCountLabel, lessonProgress } from "@/lib/academic/queries";
import { ASSESSMENT_TYPE_LABELS, LESSON_STATUS_LABELS, type Aula, type Avaliacao, type Disciplina, type LessonStatus, type Unidade } from "@/lib/academic/types";
import { materiais } from "@/lib/library/store";
import { deleteAula, deleteDisciplina, deleteUnidade } from "@/lib/cascade";
import { daysUntil, formatDate, relativeDays } from "@/lib/dates";
import { nowIso } from "@/lib/data/ids";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { DependentsMessage } from "./cursos";

type Tab = "aulas" | "avaliacoes" | "materiais" | "estudos" | "pratica" | "sobre";
const lastTab = new Map<string, Tab>();

export default function DisciplinaPage({ id }: { id: string }) {
  const loaded = disciplinas.useLoaded();
  const d = disciplinas.useItem(id);
  const per = periodos.useItem(d?.periodoId);
  const prog = programas.useItem(d?.programaId || per?.programaId);
  const myAulas = aulas.useAll().filter((a) => a.disciplinaId === id);
  const myAval = avaliacoes.useAll().filter((a) => a.disciplinaId === id);
  const myMat = materiais.useAll().filter((m) => m.disciplinaId === id);
  const myAps = apostilas.useAll().filter((a) => a.disciplinaId === id);
  const myQs = questoes.useAll().filter((q) => q.disciplinaId === id);
  const profs = professores.useAll();
  const [tab, setTabState] = useState<Tab>(lastTab.get(id) ?? "aulas");
  const setTab = (t: Tab) => (lastTab.set(id, t), setTabState(t));
  const [dlg, setDlg] = useState<"editar" | "excluir" | null>(null);

  // Registra o acesso (para "Acessados recentemente"), no máximo uma vez a cada 10 minutos.
  const exists = !!d;
  useEffect(() => {
    const cur = disciplinas.get(id);
    if (!cur) return;
    if (!cur.ultimoAcesso || Date.now() - new Date(cur.ultimoAcesso).getTime() > 60_000) disciplinas.update(id, { ultimoAcesso: nowIso() });
  }, [id, exists]);

  if (!d) return loaded ? <NotFound what="Disciplina" backHref={href("cursos")} backLabel="Voltar para Cursos e disciplinas" /> : <LoadingBlock />;

  const names = d.professorIds.map((pid) => profs.find((p) => p.id === pid)?.nome).filter(Boolean);
  const done = myAulas.filter((a) => a.status === "concluida").length;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Cursos", href: href("cursos") },
          ...(prog ? [{ label: prog.nome }] : []),
          ...(per ? [{ label: per.nome, href: href("periodo", per.id) }] : []),
          { label: d.nome },
        ]}
      />
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start">
        <SubjectIcon icon={d.icone} tone={d.cor} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] leading-tight font-medium text-text sm:text-[30px]">{d.nome}</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {[d.codigo, d.cargaHoraria ? `${String(d.cargaHoraria).replace(".", ",")} h` : "", names.join(", ")].filter(Boolean).join(" · ") ||
              "Sem código ou professor cadastrado"}
            {d.arquivada && (
              <Badge tone="bege" className="ml-2">
                Arquivada
              </Badge>
            )}
          </p>
          <div className="mt-3 max-w-md">
            <ProgressBar value={lessonProgress(myAulas)} label={`Progresso em ${d.nome}`} />
            <p className="mt-1 text-[12px] text-muted">{myAulas.length ? lessonCountLabel(done, myAulas.length) : "Nenhuma aula cadastrada"}</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setDlg("editar")}>
          <Pencil className="size-4" aria-hidden />
          Editar
        </Button>
      </header>

      <Tabs
        label="Seções da disciplina"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "aulas", label: "Aulas", count: myAulas.length },
          { id: "avaliacoes", label: "Avaliações", count: myAval.length },
          { id: "materiais", label: "Materiais", count: myMat.length },
          { id: "estudos", label: "Estudos com IA", count: myAps.length },
          { id: "pratica", label: "Prática", count: myQs.length },
          { id: "sobre", label: "Sobre" },
        ]}
      />
      {tab === "aulas" && <LessonsTab d={d} />}
      {tab === "avaliacoes" && <AssessmentsTab d={d} items={myAval} />}
      {tab === "materiais" && (
        <section>
          <div className="mb-4 flex flex-wrap gap-2">
            <AddMaterialButtons preset={{ disciplinaId: d.id }} />
          </div>
          <MaterialList items={myMat} emptyText="Nenhum material ligado a esta disciplina." showLesson />
        </section>
      )}
      {tab === "estudos" && (
        <section>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => novoEstudoCom({ materialIds: [], disciplinaId: d.id })}>
              <Sparkles className="size-4" aria-hidden /> Novo estudo com materiais desta disciplina
            </Button>
          </div>
          {myAps.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {myAps.map((a) => (
                <ApostilaCard key={a.id} a={a} />
              ))}
            </div>
          ) : (
            <EmptyState title="Nenhuma apostila desta disciplina" description="Escolha os materiais e a IA gera um estudo dirigido em etapas, com questões e gabarito." />
          )}
        </section>
      )}
      {tab === "pratica" && <PraticaTab id={d.id} total={myQs.length} />}
      {tab === "sobre" && <AboutTab d={d} onEdit={() => setDlg("editar")} onDelete={() => setDlg("excluir")} />}

      {dlg === "editar" && <SubjectDialog item={d} periodoId={d.periodoId} onClose={() => setDlg(null)} />}
      {dlg === "excluir" && (
        <ConfirmDialog
          title={`Excluir “${d.nome}”?`}
          message={<DependentsMessage kind="disciplina" id={d.id} />}
          onConfirm={() => {
            const back = d.periodoId;
            deleteDisciplina(d.id);
            navigate(href("periodo", back));
          }}
          onClose={() => setDlg(null)}
        />
      )}
    </>
  );
}

/** Resumo da prática na disciplina (dados reais do histórico de respostas). */
function PraticaTab({ id, total }: { id: string; total: number }) {
  const hist = historicos.useAll().filter((h) => h.disciplinaId === id && h.tentativas.length);
  const pendentes = erros.useAll().filter((e) => e.disciplinaId === id && e.status === "pendente").length;
  const decks = baralhos.useAll().filter((b) => b.disciplinaId === id);
  const deckIds = new Set(decks.map((b) => b.id));
  const cards = cartoes.useAll().filter((c) => deckIds.has(c.baralhoId));
  const prefs = usePreferences();
  const diaFlash = useDiaDeHoje();
  const flash = contar(cards, novosRestantesHoje(prefs.flashNovosPorDia, diaFlash));
  const tentativas = hist.flatMap((h) => h.tentativas);
  const pct = tentativas.length ? Math.round((tentativas.reduce((n, t) => n + PESO_RESULTADO[t.resultado], 0) / tentativas.length) * 100) : null;
  const itens = [
    ["Questões no banco", String(total)],
    ["Já respondidas", String(hist.length)],
    ["Acertos", pct === null ? "—" : `${pct}%`],
    ["Erros pendentes", String(pendentes)],
    ["Flashcards", String(cards.length)],
    ["Flashcards para hoje", String(flash.paraHoje + flash.novosHoje)],
  ];
  return (
    <section className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {itens.map(([rotulo, v]) => (
          <div key={rotulo} className="rounded-2xl border border-border bg-surface px-4 py-3">
            <dt className="text-[12.5px] text-muted">{rotulo}</dt>
            <dd className="mt-1 text-[22px] font-medium text-text tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {pct !== null && <p className="text-[12.5px] text-muted">Acertos sobre {tentativas.length} respostas; “certa em parte” vale metade.</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="soft" onClick={() => abrirQuestoesCom({ disciplinaId: id })}>
          <CircleHelp className="size-4" aria-hidden /> Questões desta disciplina
        </Button>
        <Button variant="outline" onClick={() => novoSimuladoCom({ disciplinaIds: [id] })} disabled={!total}>
          <Timer className="size-4" aria-hidden /> Simulado desta disciplina
        </Button>
        <Button variant="outline" onClick={() => revisar({ disciplinaId: id })} disabled={!(flash.paraHoje + flash.novosHoje)}>
          <Layers className="size-4" aria-hidden /> Revisar os flashcards
        </Button>
        <a href={href("caderno-de-erros")} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text">
          <NotebookPen className="size-4" aria-hidden /> Caderno de erros
        </a>
      </div>
      {decks.length > 0 && (
        <p className="text-[13px] text-muted">
          Baralhos:{" "}
          {decks.map((b, i) => (
            <span key={b.id}>
              {i > 0 && ", "}
              <a href={href("baralho", b.id)} className="text-accent hover:underline">
                {b.nome}
              </a>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

const NEXT_STATUS: Record<LessonStatus, LessonStatus> = { pendente: "estudando", estudando: "concluida", concluida: "pendente" };
const STATUS_ICON = { pendente: Circle, estudando: CircleDot, concluida: CheckCircle2 };

type LessonDlg =
  | { kind: "unidade"; item?: Unidade }
  | { kind: "aula"; item?: Aula; unidadeId?: string }
  | { kind: "excluir-unidade"; item: Unidade }
  | { kind: "excluir-aula"; item: Aula }
  | null;

function LessonsTab({ d }: { d: Disciplina }) {
  const units = unidades.useAll().filter((u) => u.disciplinaId === d.id);
  const list = aulas.useAll().filter((a) => a.disciplinaId === d.id);
  const mats = materiais.useAll();
  const [dlg, setDlg] = useState<LessonDlg>(null);
  const close = () => setDlg(null);
  const loose = list.filter((a) => !a.unidadeId || !units.some((u) => u.id === a.unidadeId));

  const group = (title: string, items: Aula[], unit?: Unidade, index?: number) => (
    <Card key={unit?.id ?? "sem-unidade"} className="p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-[15px] font-semibold text-text">{title}</h3>
          {unit?.descricao && <p className="truncate text-[12.5px] text-muted">{unit.descricao}</p>}
        </div>
        <span className="text-[12px] text-muted">
          {items.filter((a) => a.status === "concluida").length}/{items.length}
        </span>
        <IconButton label={`Nova aula em ${title}`} onClick={() => setDlg({ kind: "aula", unidadeId: unit?.id ?? "" })}>
          <Plus className="size-4" aria-hidden />
        </IconButton>
        {unit && (
          <>
            <IconButton label="Mover unidade para cima" disabled={index === 0} onClick={() => moveItem(units, unit.id, -1, (uid, ordem) => unidades.update(uid, { ordem }))}>
              <ArrowUp className="size-4" aria-hidden />
            </IconButton>
            <IconButton
              label="Mover unidade para baixo"
              disabled={index === units.length - 1}
              onClick={() => moveItem(units, unit.id, 1, (uid, ordem) => unidades.update(uid, { ordem }))}
            >
              <ArrowDown className="size-4" aria-hidden />
            </IconButton>
            <IconButton label="Editar unidade" onClick={() => setDlg({ kind: "unidade", item: unit })}>
              <Pencil className="size-4" aria-hidden />
            </IconButton>
            <IconButton label="Excluir unidade" tone="danger" onClick={() => setDlg({ kind: "excluir-unidade", item: unit })}>
              <Trash2 className="size-4" aria-hidden />
            </IconButton>
          </>
        )}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-3 text-[13px] text-muted">Nenhuma aula nesta unidade.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((a, i) => {
            const Icon = STATUS_ICON[a.status];
            const nMat = mats.filter((m) => m.aulaId === a.id).length;
            return (
              <li key={a.id} className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3">
                <IconButton
                  label={`${LESSON_STATUS_LABELS[a.status]}. Marcar como ${LESSON_STATUS_LABELS[NEXT_STATUS[a.status]].toLowerCase()}`}
                  onClick={() => aulas.update(a.id, { status: NEXT_STATUS[a.status], atualizadoEm: nowIso() })}
                  className={cn(a.status === "concluida" ? "text-salvia" : a.status === "estudando" ? "text-azul" : "")}
                >
                  <Icon className="size-[19px]" aria-hidden />
                </IconButton>
                <button
                  type="button"
                  onClick={() => setDlg({ kind: "aula", item: a })}
                  className="flex min-w-0 flex-1 flex-col items-start rounded-lg px-1.5 py-1 text-left hover:bg-surface-2"
                >
                  <span className={cn("max-w-full truncate text-[14px] text-text", a.status === "concluida" && "text-muted")}>{a.titulo}</span>
                  <span className="max-w-full truncate text-[12px] text-muted">
                    {[a.data && formatDate(a.data, "semana"), a.assuntos.split("\n")[0]].filter(Boolean).join(" · ") || LESSON_STATUS_LABELS[a.status]}
                  </span>
                </button>
                {nMat > 0 && (
                  <span className="hidden items-center gap-1 text-[12px] text-muted sm:inline-flex" title={`${nMat} material(is)`}>
                    <FileText className="size-3.5" aria-hidden />
                    {nMat}
                  </span>
                )}
                <IconButton label="Mover aula para cima" disabled={i === 0} onClick={() => moveItem(items, a.id, -1, (aid, ordem) => aulas.update(aid, { ordem }))}>
                  <ArrowUp className="size-4" aria-hidden />
                </IconButton>
                <IconButton
                  label="Mover aula para baixo"
                  disabled={i === items.length - 1}
                  onClick={() => moveItem(items, a.id, 1, (aid, ordem) => aulas.update(aid, { ordem }))}
                  className="hidden sm:inline-flex"
                >
                  <ArrowDown className="size-4" aria-hidden />
                </IconButton>
                <IconButton label="Excluir aula" tone="danger" onClick={() => setDlg({ kind: "excluir-aula", item: a })}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setDlg({ kind: "aula" })}>
          <Plus className="size-4" aria-hidden />
          Nova aula
        </Button>
        <Button variant="outline" onClick={() => setDlg({ kind: "unidade" })}>
          <Plus className="size-4" aria-hidden />
          Nova unidade
        </Button>
      </div>
      {list.length === 0 && units.length === 0 ? (
        <EmptyState
          title="Nenhuma aula cadastrada"
          description="Crie unidades temáticas (opcional) e as aulas de cada uma. Marque cada aula como estudada para acompanhar o progresso."
        />
      ) : (
        <>
          {units.map((u, i) =>
            group(
              u.nome,
              list.filter((a) => a.unidadeId === u.id),
              u,
              i,
            ),
          )}
          {loose.length > 0 && group(units.length ? "Sem unidade" : "Aulas", loose)}
        </>
      )}

      {dlg?.kind === "unidade" && <UnitDialog item={dlg.item} disciplinaId={d.id} onClose={close} />}
      {dlg?.kind === "aula" && (
        <LessonDialog
          item={dlg.item}
          disciplinaId={d.id}
          unidadeId={dlg.unidadeId}
          onClose={close}
          extra={
            dlg.item && (
              <div className="rounded-xl border border-border p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-text">Materiais desta aula</p>
                  <div className="flex flex-wrap gap-1.5">
                    <AddMaterialButtons preset={{ disciplinaId: d.id, aulaId: dlg.item.id }} compact />
                  </div>
                </div>
                <MaterialList items={mats.filter((m) => m.aulaId === dlg.item!.id)} emptyText="Nenhum material ligado a esta aula." compact />
              </div>
            )
          }
        />
      )}
      {dlg?.kind === "excluir-unidade" && (
        <ConfirmDialog
          title={`Excluir a unidade “${dlg.item.nome}”?`}
          message="As aulas desta unidade não são apagadas: passam para “Sem unidade”."
          onConfirm={() => deleteUnidade(dlg.item.id)}
          onClose={close}
        />
      )}
      {dlg?.kind === "excluir-aula" && (
        <ConfirmDialog
          title={`Excluir a aula “${dlg.item.titulo}”?`}
          message="As anotações da aula são apagadas. Os materiais continuam na biblioteca e na disciplina. Esta ação não pode ser desfeita."
          onConfirm={() => deleteAula(dlg.item.id)}
          onClose={close}
        />
      )}
    </section>
  );
}

/** Média ponderada das avaliações com nota, na escala de 0 a 10. */
function weightedAverage(items: Avaliacao[]) {
  const graded = items.filter((a) => a.nota !== undefined && a.notaMaxima);
  if (!graded.length) return null;
  let sum = 0;
  let weights = 0;
  for (const a of graded) {
    const w = a.peso ?? 1;
    sum += (a.nota! / a.notaMaxima!) * 10 * w;
    weights += w;
  }
  return weights ? sum / weights : null;
}

function AssessmentsTab({ d, items }: { d: Disciplina; items: Avaliacao[] }) {
  const [dlg, setDlg] = useState<{ kind: "editar"; item?: Avaliacao } | { kind: "excluir"; item: Avaliacao } | null>(null);
  const avg = weightedAverage(items);
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => setDlg({ kind: "editar" })}>
          <Plus className="size-4" aria-hidden />
          Nova avaliação
        </Button>
        {avg !== null && (
          <p className="text-[13.5px] text-muted">
            Média das notas lançadas (0 a 10, com pesos): <strong className="font-semibold text-text">{avg.toFixed(1).replace(".", ",")}</strong>
          </p>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState title="Nenhuma avaliação cadastrada" description="Provas, trabalhos e seminários aparecem no painel inicial e no cronograma." />
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-border">
            {items.map((a) => {
              const n = daysUntil(a.data);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    className="size-[18px] accent-[var(--accent)]"
                    checked={a.concluida}
                    aria-label={a.tipo === "prova" ? "Já fiz" : "Já entreguei"}
                    title={a.tipo === "prova" ? "Já fiz" : "Já entreguei"}
                    onChange={(e) => avaliacoes.update(a.id, { concluida: e.target.checked, atualizadoEm: nowIso() })}
                  />
                  <button type="button" onClick={() => setDlg({ kind: "editar", item: a })} className="min-w-0 flex-1 text-left">
                    <span className={cn("block truncate text-[14px] font-medium text-text", a.concluida && "text-muted line-through decoration-1")}>{a.titulo}</span>
                    <span className="block truncate text-[12.5px] text-muted">
                      {a.data ? `${formatDate(a.data, "semana")}${a.hora ? ` às ${a.hora}` : ""}` : "Sem data"}
                      {!a.concluida && n !== null ? ` · ${relativeDays(n)}` : ""}
                      {a.nota !== undefined ? ` · nota ${String(a.nota).replace(".", ",")}${a.notaMaxima ? `/${String(a.notaMaxima).replace(".", ",")}` : ""}` : ""}
                    </span>
                  </button>
                  <Badge tone={ASSESSMENT_TONE[a.tipo]}>{ASSESSMENT_TYPE_LABELS[a.tipo]}</Badge>
                  <IconButton label="Excluir avaliação" tone="danger" onClick={() => setDlg({ kind: "excluir", item: a })}>
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {dlg?.kind === "editar" && <AssessmentDialog item={dlg.item} disciplinaId={d.id} onClose={() => setDlg(null)} />}
      {dlg?.kind === "excluir" && (
        <ConfirmDialog title={`Excluir “${dlg.item.titulo}”?`} message="Esta ação não pode ser desfeita." onConfirm={() => avaliacoes.remove(dlg.item.id)} onClose={() => setDlg(null)} />
      )}
    </section>
  );
}

function AboutTab({ d, onEdit, onDelete }: { d: Disciplina; onEdit: () => void; onDelete: () => void }) {
  const profs = professores.useAll().filter((p) => d.professorIds.includes(p.id));
  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card>
        <h2 className="mb-2 font-sans text-[15px] font-semibold text-text">Descrição ou ementa</h2>
        {d.descricao ? (
          <p className="font-reading text-[15px] leading-relaxed whitespace-pre-wrap text-text">{d.descricao}</p>
        ) : (
          <p className="text-[13.5px] text-muted">Nenhuma descrição. Use “Editar” para colar a ementa da disciplina.</p>
        )}
        <h2 className="mt-6 mb-2 font-sans text-[15px] font-semibold text-text">Professores</h2>
        {profs.length ? (
          <ul className="flex flex-col gap-2">
            {profs.map((p) => (
              <li key={p.id} className="text-[14px] text-text">
                {p.nome}
                {p.contato && <span className="block text-[12.5px] text-muted">{p.contato}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13.5px] text-muted">Nenhum professor ligado.</p>
        )}
      </Card>
      <Card className="flex flex-col gap-3 self-start">
        <Button variant="outline" onClick={onEdit}>
          <Pencil className="size-4" aria-hidden />
          Editar disciplina
        </Button>
        <Button variant="outline" onClick={() => disciplinas.update(d.id, { arquivada: !d.arquivada, atualizadoEm: nowIso() })}>
          {d.arquivada ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
          {d.arquivada ? "Desarquivar" : "Arquivar"}
        </Button>
        <p className="text-[12px] leading-relaxed text-muted">Arquivar tira a disciplina do painel e da lista do semestre, sem apagar nada.</p>
        <Button variant="danger" onClick={onDelete}>
          <Trash2 className="size-4" aria-hidden />
          Excluir disciplina
        </Button>
      </Card>
    </section>
  );
}

import {
  CalendarClock,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  ClipboardList,
  FilePlus2,
  GraduationCap,
  History,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { Greeting } from "@/components/dashboard/greeting";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, TONE_CLASSES, type Tone } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { SubjectCard } from "@/components/academic/subject-card";
import { SubjectIcon } from "@/components/academic/pickers";
import { AssessmentList } from "@/components/academic/assessment-list";
import { KindIcon } from "@/components/library/kind-icon";
import { aulas, avaliacoes, disciplinas, periodos } from "@/lib/academic/store";
import { activeSubjects, lessonCountLabel, lessonProgress, overdue, upcoming } from "@/lib/academic/queries";
import type { Avaliacao } from "@/lib/academic/types";
import { materiais } from "@/lib/library/store";
import { apostilas } from "@/lib/apostila/store";
import { progresso } from "@/lib/apostila/plan";
import { erros, simulados } from "@/lib/pratica/store";
import { contar, novosRestantesHoje } from "@/lib/flashcards/fila";
import { cartoes, dias as diasFlash, useDiaDeHoje } from "@/lib/flashcards/store";
import { itensDoPeriodo } from "@/lib/agenda/ocorrencias";
import { useAtividadesComContexto } from "@/lib/extra/store";
import { eventos, sessoes } from "@/lib/agenda/store";
import { ROTULO_ITEM } from "@/lib/agenda/types";
import { duracaoTexto } from "@/lib/agenda/datas";
import { minutosNoDia } from "@/components/agenda/cronometro";
import { usePreferences } from "@/lib/preferences/store";
import { formatarTempo } from "@/lib/pratica/simulado";
import { STATUS_LABEL } from "@/components/apostila/apostila-card";
import { ProgressBar } from "@/components/ui/progress";
import { BookOpenText } from "lucide-react";
import { todayLocal } from "@/lib/data/ids";
import { formatDateTime } from "@/lib/dates";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";


/**
 * Painel. Nenhum número aqui é fictício: os blocos usam os dados cadastrados;
 * os dos módulos futuros mostram um estado vazio e a fase.
 */
export default function DashboardPage() {
  const loaded = disciplinas.useLoaded();
  const discs = disciplinas.useAll();
  const pers = periodos.useAll();
  const lessons = aulas.useAll();
  const assessments = avaliacoes.useAll();
  const mats = materiais.useAll();
  const aps = apostilas.useAll();
  const sims = simulados.useAll();
  const errosLista = erros.useAll();
  const errosPendentes = errosLista.filter((e) => e.status === "pendente").length;
  const prefs = usePreferences();
  const diaFlash = useDiaDeHoje();
  const todosCartoes = cartoes.useAll();
  const flashContagem = contar(todosCartoes, novosRestantesHoje(prefs.flashNovosPorDia, diaFlash));
  const evs = eventos.useAll();
  const sess = sessoes.useAll();
  const dFlash = diasFlash.useAll();
  const extras = useAtividadesComContexto();
  const finalizados = sims.filter((x) => x.status === "finalizado" && x.resultado);
  const ultimosFinalizados = [...finalizados].sort((a, b) => b.finalizadoEm.localeCompare(a.finalizadoEm)).slice(0, 5);
  const mediaSimulados = ultimosFinalizados.length ? Math.round(ultimosFinalizados.reduce((n, x) => n + (x.resultado?.nota ?? 0), 0) / ultimosFinalizados.length) : null;

  const active = activeSubjects(discs, pers).sort((a, b) => a.ordem - b.ordem);
  const activeIds = new Set(active.map((d) => d.id));
  const activeLessons = lessons.filter((a) => activeIds.has(a.disciplinaId));
  const progress = lessonProgress(activeLessons);
  const exams = upcoming(assessments, ["prova"]);
  const workKinds: Avaliacao["tipo"][] = ["trabalho", "seminario", "atividade", "outro"];
  const pendingWork = [...overdue(assessments, workKinds), ...upcoming(assessments, workKinds)];
  const today = todayLocal();
  const itensHoje = itensDoPeriodo(
    { eventos: evs, avaliacoes: assessments, aulas: lessons, cartoes: todosCartoes, diasFlash: dFlash, novosRestantes: novosRestantesHoje(prefs.flashNovosPorDia, diaFlash), atividades: extras },
    today,
    today,
    today,
  );
  const estudadoHoje = minutosNoDia(sess, today);

  const recent = [
    ...mats.filter((m) => m.ultimoAcesso).map((m) => ({ kind: "material" as const, id: m.id, at: m.ultimoAcesso, m })),
    ...discs.filter((d) => d.ultimoAcesso).map((d) => ({ kind: "disciplina" as const, id: d.id, at: d.ultimoAcesso, d })),
    ...aps.filter((a) => a.ultimoAcesso).map((a) => ({ kind: "apostila" as const, id: a.id, at: a.ultimoAcesso, a })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);
  const last = recent[0];
  const tituloDe = (r: (typeof recent)[number]) => (r.kind === "material" ? r.m.titulo : r.kind === "apostila" ? r.a.titulo : r.d.nome);
  const lastTitle = last ? tituloDe(last) : "";

  return (
    <>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <Greeting />
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
            {discs.length || mats.length
              ? "Suas disciplinas, datas e materiais, num lugar só."
              : "Este é o seu painel. Ele vai se preenchendo à medida que você cadastra disciplinas, materiais e estudos."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <ButtonLink href={href("biblioteca")} variant="outline">
            <FilePlus2 className="size-4" aria-hidden />
            Adicionar material
          </ButtonLink>
          {last ? (
            <ButtonLink href={href(last.kind, last.id)} title={`Abrir ${lastTitle}`} className="max-w-72">
              <Play className="size-4 shrink-0" aria-hidden />
              <span className="truncate">Continuar: {lastTitle}</span>
            </ButtonLink>
          ) : (
            <Button disabled title="Aparece quando você abrir uma disciplina ou um material">
              <Play className="size-4" aria-hidden />
              Continuar estudando
            </Button>
          )}
        </div>
      </header>

      <section aria-label="Indicadores" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <span className={cn("inline-flex size-8 items-center justify-center rounded-xl", TONE_CLASSES.lilas)} aria-hidden>
            <Target className="size-4" />
          </span>
          {progress === null ? (
            <p className="mt-4 font-display text-[26px] leading-none text-muted/70" aria-label="sem dados">
              —
            </p>
          ) : (
            <p className="mt-4 font-display text-[26px] leading-none text-text tabular-nums">{Math.round(progress * 100)}%</p>
          )}
          <p className="mt-2 text-[13px] text-muted">Progresso acadêmico</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {progress === null
              ? "Cadastre as aulas das disciplinas"
              : lessonCountLabel(activeLessons.filter((a) => a.status === "concluida").length, activeLessons.length)}
          </p>
        </Card>
        <ValueTile
          icon={<Layers className="size-4" />}
          tone="rosa"
          label="Flashcards para hoje"
          value={flashContagem.total ? String(flashContagem.paraHoje + flashContagem.novosHoje) : null}
          sub={flashContagem.total ? (diaFlash?.revisados ? `${diaFlash.revisados} revisados hoje` : `${flashContagem.paraHoje} revisões · ${flashContagem.novosHoje} novos`) : "Crie um baralho para começar"}
          to={href("flashcards")}
        />
        <ValueTile
          icon={<RotateCcw className="size-4" />}
          tone="salvia"
          label="Erros para revisar"
          value={errosLista.length ? String(errosPendentes) : null}
          sub={errosLista.length ? `${errosLista.length - errosPendentes} já dominados` : "Aparecem quando você errar uma questão"}
          to={href("caderno-de-erros")}
        />
        <ValueTile
          icon={<ChartNoAxesCombined className="size-4" />}
          tone="azul"
          label="Acertos nos simulados"
          value={mediaSimulados === null ? null : `${mediaSimulados}%`}
          sub={mediaSimulados === null ? "Faça um simulado para ver" : `Média ${ultimosFinalizados.length === 1 ? "do último simulado" : `dos últimos ${ultimosFinalizados.length}`}`}
          to={href("simulados")}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader
              icon={<GraduationCap className="size-4" />}
              title="Minhas disciplinas"
              action={
                discs.length > 0 && (
                  <a href={href("cursos")} className="text-[13px] text-accent hover:underline">
                    Ver todas
                  </a>
                )
              }
            />
            {!loaded ? (
              <LoadingBlock />
            ) : active.length === 0 ? (
              <EmptyState
                title={discs.length ? "Nenhuma disciplina ativa" : "Nenhuma disciplina cadastrada"}
                description={
                  discs.length
                    ? "As disciplinas arquivadas não aparecem aqui."
                    : "Crie o curso, o semestre e as disciplinas para acompanhar o progresso de cada uma."
                }
                action={
                  <ButtonLink href={href("cursos")} variant="soft" size="sm">
                    Ir para Cursos e disciplinas
                  </ButtonLink>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {active.slice(0, 6).map((d) => (
                  <SubjectCard key={d.id} d={d} />
                ))}
              </div>
            )}
            {active.length > 6 && (
              <p className="mt-3 text-[13px] text-muted">
                e mais {active.length - 6}.{" "}
                <a href={href("cursos")} className="text-accent hover:underline">
                  Ver todas
                </a>
              </p>
            )}
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader icon={<CalendarClock className="size-4" />} tone="rosa" title="Próximas provas" />
              <AssessmentList items={exams} showSubject limit={5} emptyText="Nenhuma prova marcada" />
            </Card>
            <Card className="min-w-0">
              <CardHeader icon={<ClipboardList className="size-4" />} tone="bege" title="Trabalhos pendentes" />
              <AssessmentList items={pendingWork} showSubject limit={6} emptyText="Nenhum trabalho pendente" />
            </Card>
          </div>

          <Card data-hoje-cronograma>
            <CardHeader
              icon={<CalendarDays className="size-4" />}
              tone="azul"
              title="Hoje"
              action={
                <a href={href("cronograma")} className="text-[13px] text-accent hover:underline">
                  Abrir o cronograma
                </a>
              }
            />
            {itensHoje.length ? (
              <ul className="flex flex-col gap-1">
                {itensHoje.slice(0, 8).map((it) => (
                  <TodayItem
                    key={it.key}
                    href={it.fonte.tipo === "flashcards" ? href("flashcards") : it.fonte.tipo === "extra" ? href(it.fonte.origem, it.fonte.origemId) : href("cronograma")}
                    label={`${ROTULO_ITEM[it.tipo]}: ${it.titulo}`}
                    sub={[it.hora || (it.duracao ? duracaoTexto(it.duracao) : ""), it.contexto || discs.find((d) => d.id === it.disciplinaId)?.nome].filter(Boolean).join(" · ")}
                    feito={it.concluido}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState title="Nada marcado para hoje" description="Aulas, avaliações, compromissos e revisões de flashcards com a data de hoje aparecem aqui." />
            )}
            {itensHoje.length > 8 && <p className="mt-2 text-[12.5px] text-muted">e mais {itensHoje.length - 8} no cronograma.</p>}
            <p className="mt-3 text-[12.5px] text-muted">
              Estudado hoje: {duracaoTexto(estudadoHoje) || "0 min"} de {duracaoTexto(prefs.dailyGoalMinutes)} da meta.
            </p>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader icon={<History className="size-4" />} tone="salvia" title="Acessados recentemente" />
              {recent.length === 0 ? (
                <EmptyState title="Nada por aqui ainda" description="As últimas disciplinas e materiais que você abrir." />
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {recent.map((r) => (
                    <li key={r.kind + r.id}>
                      <a href={href(r.kind, r.id)} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                        {r.kind === "material" ? (
                          <KindIcon kind={r.m.tipo} size="sm" />
                        ) : r.kind === "apostila" ? (
                          <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-lg", TONE_CLASSES.lilas)} aria-hidden>
                            <BookOpenText className="size-4" />
                          </span>
                        ) : (
                          <SubjectIcon icon={r.d.icone} tone={r.d.cor} size="sm" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-text">{tituloDe(r)}</span>
                          <span className="block text-[12px] text-muted">{relativeTime(r.at)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="min-w-0">
              <CardHeader
                icon={<ChartNoAxesCombined className="size-4" />}
                tone="lilas"
                title="Simulados"
                action={
                  sims.length > 0 && (
                    <a href={href("simulados")} className="text-[13px] text-accent hover:underline">
                      Ver todos
                    </a>
                  )
                }
              />
              {sims.length === 0 ? (
                <EmptyState
                  title="Nenhum simulado feito"
                  description="Monte um simulado com as questões do banco."
                  action={
                    <ButtonLink href={href("simulados")} variant="soft" size="sm">
                      Fazer um simulado
                    </ButtonLink>
                  }
                />
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {[...sims.filter((x) => x.status === "andamento"), ...ultimosFinalizados].slice(0, 5).map((x) => (
                    <li key={x.id}>
                      <a href={href("simulado", x.id)} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-text">{x.titulo}</span>
                          <span className="block text-[12px] text-muted">
                            {x.status === "andamento"
                              ? `Em andamento · ${Object.values(x.respostas).filter((r) => r.escolhida >= 0 || r.texto.trim()).length}/${x.questaoIds.length} respondidas`
                              : `${relativeTime(x.finalizadoEm)} · ${formatarTempo(x.segundos)}`}
                          </span>
                        </span>
                        {x.resultado && x.status === "finalizado" ? (
                          <span className="shrink-0 text-[15px] font-medium text-text tabular-nums">{x.resultado.nota.toLocaleString("pt-BR")}%</span>
                        ) : (
                          <Play className="size-4 shrink-0 text-accent" aria-label="Continuar" />
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader
              icon={<Sparkles className="size-4" />}
              title="Primeiros passos"
              action={
                <a href={href("guia")} className="text-[12.5px] font-medium text-accent hover:underline">
                  Como usar
                </a>
              }
            />
            <SetupChecklist />
          </Card>

          <Card>
            <CardHeader
              icon={<BookOpenText className="size-4" />}
              tone="lilas"
              title="Apostilas"
              action={
                aps.length > 0 && (
                  <a href={href("apostilas")} className="text-[13px] text-accent hover:underline">
                    Ver todas
                  </a>
                )
              }
            />
            {aps.length === 0 ? (
              <EmptyState
                title="Nenhuma apostila ainda"
                description="Gere um estudo dirigido a partir dos seus materiais."
                action={
                  <ButtonLink href={href("estudos-ia")} variant="soft" size="sm">
                    Estudos com IA
                  </ButtonLink>
                }
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {aps.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <a href={href("apostila", a.id)} className="block rounded-xl px-2 py-1.5 hover:bg-surface-2">
                      <span className="block truncate text-[13.5px] font-medium text-text">{a.titulo}</span>
                      {a.status === "concluida" ? (
                        <span className="block text-[12px] text-muted">
                          {a.concluidas.length} de {a.etapas.filter((e) => e.status === "feita").length} seções estudadas
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 text-[12px] text-muted">
                          <span className="shrink-0">{STATUS_LABEL[a.status]}</span>
                          <ProgressBar value={progresso(a.etapas).fracao} label={`Geração de ${a.titulo}`} className="flex-1" />
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={<FilePlus2 className="size-4" />} tone="bege" title="Atalhos" />
            <div className="grid grid-cols-2 gap-2">
              <Shortcut href="#biblioteca" icon={<FilePlus2 className="size-4" />} tone="bege" label="Material" />
              <Shortcut href="#cursos" icon={<GraduationCap className="size-4" />} tone="lilas" label="Disciplinas" />
              <Shortcut href="#busca" icon={<Search className="size-4" />} tone="azul" label="Buscar" />
              <Shortcut href="#estudos-ia" icon={<Sparkles className="size-4" />} tone="rosa" label="Gerar estudo" />
              <Shortcut href="#questoes" icon={<CircleHelp className="size-4" />} tone="salvia" label="Questões" />
              <Shortcut href="#flashcards" icon={<Layers className="size-4" />} tone="bege" label="Flashcards" />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function TodayItem({ href: to, label, sub, feito }: { href: string; label: string; sub: string; feito?: boolean }) {
  return (
    <li>
      <a href={to} className="block rounded-xl px-2 py-1.5 hover:bg-surface-2">
        <span className={cn("block truncate text-[14px] font-medium text-text", feito && "text-muted line-through")}>{label}</span>
        {sub && <span className="block truncate text-[12.5px] text-muted">{sub}</span>}
      </a>
    </li>
  );
}

const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
function relativeTime(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return rtf.format(-min, "minute");
  const h = Math.round(min / 60);
  if (h < 24) return rtf.format(-h, "hour");
  const d = Math.round(h / 24);
  return d < 30 ? rtf.format(-d, "day") : formatDateTime(iso);
}

function ValueTile({ icon, label, tone, value, sub, to }: { icon: React.ReactNode; label: string; tone: Tone; value: string | null; sub: string; to: string }) {
  return (
    <a href={to} className="block rounded-[var(--radius-card)] transition hover:brightness-[0.98] dark:hover:brightness-110">
      <Card className="h-full p-4">
        <span className={cn("inline-flex size-8 items-center justify-center rounded-xl", TONE_CLASSES[tone])} aria-hidden>
          {icon}
        </span>
        {value === null ? (
          <p className="mt-4 font-display text-[26px] leading-none text-muted/70" aria-label="sem dados">
            —
          </p>
        ) : (
          <p className="mt-4 font-display text-[26px] leading-none text-text tabular-nums">{value}</p>
        )}
        <p className="mt-2 text-[13px] text-muted">{label}</p>
        <p className="mt-0.5 text-[11.5px] text-muted">{sub}</p>
      </Card>
    </a>
  );
}

function Shortcut({ href, icon, label, tone }: { href: string; icon: React.ReactNode; label: string; tone: Tone }) {
  return (
    <ButtonLink
      href={href}
      variant="outline"
      className="h-auto justify-start gap-2.5 rounded-2xl px-3 py-2.5 text-[13px]"
    >
      <span className={cn("inline-flex size-7 items-center justify-center rounded-lg", TONE_CLASSES[tone])} aria-hidden>
        {icon}
      </span>
      {label}
    </ButtonLink>
  );
}

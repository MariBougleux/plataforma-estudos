/**
 * Cronograma: calendário (dia, semana, mês) com compromissos, avaliações,
 * aulas e revisões de flashcards; cronômetro de estudo; planejador.
 */
import { useMemo, useState } from "react";
import { CalendarArrowDown, CalendarPlus, ChevronLeft, ChevronRight, Sparkles, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingBlock } from "@/components/ui/loading";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { CronometroCard } from "@/components/agenda/cronometro";
import { EventoFormDialog } from "@/components/agenda/evento-form";
import { ItemDialog } from "@/components/agenda/item-dialog";
import { PlanejadorDialog } from "@/components/agenda/planejador-dialog";
import { ExportarAgendaDialog } from "@/components/agenda/exportar-agenda";
import { VisaoDia, VisaoMes, VisaoSemana } from "@/components/agenda/visoes";
import { aulas, avaliacoes, disciplinas } from "@/lib/academic/store";
import { todayLocal } from "@/lib/data/ids";
import { localDateOf } from "@/lib/dates";
import { diaCurto, diaDaSemana, diaPorExtenso, duracaoTexto, fimDoMes, gradeDoMes, inicioDaSemana, nomeDoMes, somarDias, somarMeses } from "@/lib/agenda/datas";
import { itensDoPeriodo, porDia } from "@/lib/agenda/ocorrencias";
import { useAtividadesComContexto } from "@/lib/extra/store";
import { eventos, sessoes } from "@/lib/agenda/store";
import { ROTULO_ITEM, type ItemAgenda, type TipoItem } from "@/lib/agenda/types";
import { novosRestantesHoje } from "@/lib/flashcards/fila";
import { baralhos, cartoes, dias as diasFlash, useDiaDeHoje } from "@/lib/flashcards/store";
import { usePreferences } from "@/lib/preferences/store";
import { cn } from "@/lib/utils";

type Visao = "dia" | "semana" | "mes";
const VISOES: { id: Visao; label: string }[] = [
  { id: "dia", label: "Dia" },
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mês" },
];

// Volta para o mesmo lugar ao sair e entrar de novo na página.
let lembrado: { visao: Visao; data: string } | null = null;

export default function CronogramaPage() {
  const eventosOk = eventos.useLoaded();
  const sessoesOk = sessoes.useLoaded();
  const pronto = eventosOk && sessoesOk;
  const [visao, setVisaoState] = useState<Visao>(lembrado?.visao ?? "semana");
  const [data, setDataState] = useState(lembrado?.data ?? todayLocal());
  const [disc, setDisc] = useState("");
  const [aberto, setAberto] = useState<ItemAgenda | null>(null);
  const [novo, setNovo] = useState<{ data: string } | null>(null);
  const [planejando, setPlanejando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [exportando, setExportando] = useState(false);

  const setVisao = (v: Visao) => ((lembrado = { visao: v, data }), setVisaoState(v));
  const setData = (d: string) => ((lembrado = { visao, data: d }), setDataState(d));
  const irParaDia = (d: string) => ((lembrado = { visao: "dia", data: d }), setDataState(d), setVisaoState("dia"));

  const prefs = usePreferences();
  const evs = eventos.useAll();
  const avs = avaliacoes.useAll();
  const lessons = aulas.useAll();
  const decks = baralhos.useAll();
  const cards = cartoes.useAll();
  const dFlash = diasFlash.useAll();
  const diaHoje = useDiaDeHoje();
  const sess = sessoes.useAll();
  disciplinas.useAll();
  const extras = useAtividadesComContexto();

  const [de, ate] = useMemo<[string, string]>(() => {
    if (visao === "dia") return [data, data];
    if (visao === "semana") return [inicioDaSemana(data), somarDias(inicioDaSemana(data), 6)];
    const g = gradeDoMes(data);
    return [g[0][0], g[g.length - 1][6]];
  }, [visao, data]);

  const itens = useMemo(() => {
    const doDisc = <T extends { disciplinaId: string }>(l: T[]) => (disc ? l.filter((x) => x.disciplinaId === disc) : l);
    const decksDoDisc = new Set(decks.filter((b) => b.disciplinaId === disc).map((b) => b.id));
    const lista = itensDoPeriodo(
      {
        eventos: doDisc(evs),
        avaliacoes: doDisc(avs),
        aulas: doDisc(lessons),
        cartoes: disc ? cards.filter((c) => decksDoDisc.has(c.baralhoId)) : cards,
        diasFlash: dFlash,
        novosRestantes: novosRestantesHoje(prefs.flashNovosPorDia, diaHoje),
        atividades: disc ? [] : extras,
      },
      de,
      ate,
    );
    return disc ? lista.map((i) => (i.tipo === "flashcards" ? { ...i, disciplinaId: disc } : i)) : lista;
  }, [disc, evs, avs, lessons, decks, cards, dFlash, diaHoje, prefs.flashNovosPorDia, extras, de, ate]);
  const mapa = useMemo(() => porDia(itens), [itens]);
  const todosDoPeriodo = (d1: string, d2: string) =>
    itensDoPeriodo({ eventos: evs, avaliacoes: avs, aulas: lessons, cartoes: [], diasFlash: dFlash, novosRestantes: 0, atividades: extras }, d1, d2);
  const nomeDoItem = (it: ItemAgenda) => it.contexto || (it.disciplinaId ? (disciplinas.get(it.disciplinaId)?.nome ?? "") : "");
  const livre = (d: string) => prefs.disponibilidade[diaDaSemana(d)] ?? 0;

  // O item aberto acompanha as mudanças (concluir, editar).
  const abertoAtual = aberto ? (itens.find((i) => i.key === aberto.key) ?? aberto) : null;

  const passo = (n: number) => setData(visao === "dia" ? somarDias(data, n) : visao === "semana" ? somarDias(data, 7 * n) : somarMeses(data, n));
  const titulo =
    visao === "dia" ? diaPorExtenso(data) : visao === "semana" ? `${diaCurto(de)} – ${diaCurto(ate)} de ${ate.slice(0, 4)}` : nomeDoMes(data);
  const hoje = todayLocal();
  const contemHoje = visao === "mes" ? hoje.slice(0, 7) === data.slice(0, 7) : hoje >= de && hoje <= ate;

  const tiposNoPeriodo = [...new Set(itens.filter((i) => visao !== "mes" || (i.data >= data.slice(0, 8) + "01" && i.data <= fimDoMes(data))).map((i) => i.tipo))] as TipoItem[];
  const sessoesDoDia = visao === "dia" ? sess.filter((s) => s.fim && localDateOf(s.inicio) === data) : [];

  return (
    <>
      <PageHeader
        title="Cronograma"
        description="Aulas, provas, trabalhos, revisões e metas num só calendário, com o tempo de estudo e um planejador que distribui o que falta até as provas."
        actions={
          <>
            <Button onClick={() => setNovo({ data: visao === "dia" ? data : hoje })}>
              <CalendarPlus className="size-4" aria-hidden /> Novo compromisso
            </Button>
            <Button variant="soft" onClick={() => setPlanejando(true)}>
              <Sparkles className="size-4" aria-hidden /> Planejar estudos
            </Button>
            <Button variant="outline" onClick={() => setExportando(true)}>
              <CalendarArrowDown className="size-4" aria-hidden /> Levar para a agenda
            </Button>
          </>
        }
      />
      {aviso && (
        <p role="status" className="mb-4 rounded-xl bg-salvia-soft px-3 py-2 text-[13.5px] text-text">
          {aviso}
        </p>
      )}

      <div className="mb-6">
        <CronometroCard />
      </div>

      <Card className="p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="inline-flex rounded-full bg-surface-2 p-0.5" role="group" aria-label="Visualização">
            {VISOES.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={visao === v.id}
                onClick={() => setVisao(v.id)}
                className={cn("h-8 rounded-full px-3.5 text-[13px] font-medium transition", visao === v.id ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => passo(-1)} aria-label="Anterior" className="px-2">
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <Button size="sm" variant={contemHoje ? "ghost" : "outline"} onClick={() => setData(hoje)}>
              Hoje
            </Button>
            <Button size="sm" variant="ghost" onClick={() => passo(1)} aria-label="Próximo" className="px-2">
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
          <h2 className="min-w-0 flex-1 font-sans text-[16px] font-semibold text-text first-letter:uppercase" aria-live="polite" data-titulo-periodo>
            {titulo}
          </h2>
          <div className="w-full sm:w-56">
            <label htmlFor="cr-filtro" className="sr-only">
              Filtrar por disciplina
            </label>
            <DisciplinaSelect id="cr-filtro" value={disc} onChange={(e) => setDisc(e.target.value)} vazio="Todas as disciplinas" className="h-9" />
          </div>
        </div>

        {!pronto ? (
          <LoadingBlock />
        ) : visao === "dia" ? (
          <VisaoDia data={data} itens={mapa.get(data) ?? []} livre={livre(data)} onAbrir={setAberto} onNovo={(d) => setNovo({ data: d })} />
        ) : visao === "semana" ? (
          <VisaoSemana inicio={de} porDia={mapa} livre={livre} onAbrir={setAberto} onDia={irParaDia} />
        ) : (
          <VisaoMes mes={data} porDia={mapa} onAbrir={setAberto} onDia={irParaDia} />
        )}

        {tiposNoPeriodo.length > 0 && (
          <p className="mt-3 text-[12px] text-muted">
            Neste período: {tiposNoPeriodo.map((t) => ROTULO_ITEM[t].toLowerCase()).join(", ")}.
          </p>
        )}
      </Card>

      {visao === "dia" && sessoesDoDia.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 font-sans text-[15px] font-semibold text-text">Tempo estudado neste dia: {duracaoTexto(sessoesDoDia.reduce((n, s) => n + s.minutos, 0))}</h2>
          <ul className="flex flex-col gap-1">
            {sessoesDoDia.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-[13.5px] hover:bg-surface-2" data-sessao={s.id}>
                <span className="w-24 shrink-0 text-muted tabular-nums">
                  {new Date(s.inicio).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · {s.minutos} min
                </span>
                <span className="min-w-0 flex-1 truncate text-text">{[disciplinas.get(s.disciplinaId)?.nome, s.descricao].filter(Boolean).join(" · ") || (s.origem === "manual" ? "Registro manual" : "Cronômetro")}</span>
                <Button size="sm" variant="ghost" aria-label="Apagar este registro" onClick={() => sessoes.remove(s.id)}>
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {abertoAtual && <ItemDialog item={abertoAtual} onClose={() => setAberto(null)} />}
      {novo && <EventoFormDialog inicial={{ data: novo.data, disciplinaId: disc }} onClose={() => setNovo(null)} />}
      {exportando && <ExportarAgendaDialog gerar={todosDoPeriodo} nomeDe={nomeDoItem} onClose={() => setExportando(false)} />}
      {planejando && (
        <PlanejadorDialog
          onClose={() => setPlanejando(false)}
          onAplicado={(n) => setAviso(n ? `Plano aplicado: ${n} ${n === 1 ? "bloco de estudo marcado" : "blocos de estudo marcados"}. Cada um mostra por que foi marcado.` : "Plano removido do cronograma.")}
        />
      )}
    </>
  );
}

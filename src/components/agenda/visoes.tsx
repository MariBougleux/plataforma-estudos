/** Visualizações do cronograma: dia, semana e mês. */
import { Check, Circle, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES, type Tone } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { disciplinas } from "@/lib/academic/store";
import { alternarItem, podeConcluir, rotuloConcluir } from "@/lib/agenda/acoes";
import { SEMANA_CURTA, diaCurto, duracaoTexto, gradeDoMes, horaMais, listaDeDias, somarDias } from "@/lib/agenda/datas";
import { ROTULO_ITEM, TOM_ITEM, type ItemAgenda } from "@/lib/agenda/types";
import { todayLocal } from "@/lib/data/ids";
import { cn } from "@/lib/utils";

type Abrir = (it: ItemAgenda) => void;

const PONTO: Record<Tone, string> = { accent: "bg-accent", lilas: "bg-lilas", rosa: "bg-rosa", salvia: "bg-salvia", azul: "bg-azul", bege: "bg-bege" };

function useNomeDisciplina() {
  const discs = disciplinas.useAll();
  return (id: string) => discs.find((d) => d.id === id)?.nome ?? "";
}

/** Minutos ocupados por estudo no dia (o que o planejador e você marcaram), para comparar com o tempo livre. */
export function minutosPlanejados(itens: ItemAgenda[]): number {
  return itens.filter((i) => i.tipo === "estudo" || i.tipo === "revisao" || i.tipo === "simulado" || i.tipo === "flashcards").reduce((n, i) => n + i.duracao, 0);
}

function Chip({ it, onAbrir, compacto }: { it: ItemAgenda; onAbrir: Abrir; compacto?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onAbrir(it)}
      data-chip={it.key}
      title={`${it.contexto || ROTULO_ITEM[it.tipo]}: ${it.titulo}`}
      className={cn(
        "flex w-full min-w-0 gap-1 rounded-lg px-1.5 text-left transition hover:brightness-[0.97] dark:hover:brightness-110",
        compacto ? "items-center py-0.5 text-[11.5px]" : "items-start py-1 text-[12.5px] leading-snug",
        TONE_CLASSES[TOM_ITEM[it.tipo]],
        it.concluido && "opacity-60",
      )}
    >
      {it.concluido && <Check className={cn("size-3 shrink-0", !compacto && "mt-0.5")} aria-label="concluído" />}
      {it.hora && <span className="shrink-0 tabular-nums">{it.hora}</span>}
      <span className={cn("min-w-0 font-medium", compacto ? "truncate" : "line-clamp-2 break-words", it.concluido && "line-through")}>{it.titulo}</span>
    </button>
  );
}

// ---- Dia ----

export function VisaoDia({ data, itens, livre, onAbrir, onNovo }: { data: string; itens: ItemAgenda[]; livre: number; onAbrir: Abrir; onNovo: (data: string) => void }) {
  const nome = useNomeDisciplina();
  const planejado = minutosPlanejados(itens);
  return (
    <div className="flex flex-col gap-3" data-visao="dia">
      <p className="text-[13px] text-muted">
        Tempo livre para estudar: <strong className="font-medium text-text">{duracaoTexto(livre) || "nenhum"}</strong>
        {planejado > 0 && (
          <>
            {" "}
            · Planejado: <strong className={cn("font-medium", planejado > livre ? "text-danger" : "text-text")}>{duracaoTexto(planejado)}</strong>
          </>
        )}
      </p>
      {itens.length === 0 ? (
        <EmptyState
          title="Nada marcado neste dia"
          action={
            <Button size="sm" variant="soft" onClick={() => onNovo(data)}>
              <Plus className="size-4" aria-hidden /> Adicionar
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {itens.map((it) => (
            <li key={it.key} data-linha={it.key} className={cn("flex items-start gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5", it.concluido && "bg-surface-2/60")}>
              {podeConcluir(it) ? (
                <button
                  type="button"
                  onClick={() => alternarItem(it)}
                  aria-label={`${rotuloConcluir(it)}: ${it.titulo}`}
                  aria-pressed={it.concluido}
                  className={cn("mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition", it.concluido ? "border-salvia bg-salvia text-surface" : "border-border text-transparent hover:border-salvia hover:text-salvia")}
                >
                  <Check className="size-3.5" aria-hidden />
                </button>
              ) : (
                <Circle className="mt-1 size-5 shrink-0 text-rosa" aria-hidden />
              )}
              <button type="button" onClick={() => onAbrir(it)} className="min-w-0 flex-1 text-left">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={cn("rounded-full px-2 py-px text-[11px] font-medium", TONE_CLASSES[TOM_ITEM[it.tipo]])}>{ROTULO_ITEM[it.tipo]}</span>
                  <span className="text-[12.5px] text-muted tabular-nums">{it.hora ? (it.duracao ? `${it.hora}–${horaMais(it.hora, it.duracao)}` : it.hora) : it.duracao ? duracaoTexto(it.duracao) : "Dia todo"}</span>
                  {it.fonte.tipo === "evento" && it.fonte.evento.origem === "planejador" && (
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-muted">
                      <Sparkles className="size-3" aria-hidden /> planejador
                    </span>
                  )}
                </span>
                <span className={cn("mt-0.5 block text-[14.5px] font-medium text-text", it.concluido && "text-muted line-through")}>{it.titulo}</span>
                {(it.disciplinaId || it.contexto || it.descricao) && <span className="block truncate text-[12.5px] text-muted">{[it.contexto || nome(it.disciplinaId), it.descricao.split("\n")[0]].filter(Boolean).join(" · ")}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---- Semana ----

export function VisaoSemana({
  inicio,
  porDia,
  livre,
  onAbrir,
  onDia,
}: {
  inicio: string;
  porDia: Map<string, ItemAgenda[]>;
  livre: (data: string) => number;
  onAbrir: Abrir;
  onDia: (data: string) => void;
}) {
  const hoje = todayLocal();
  const dias = listaDeDias(inicio, somarDias(inicio, 6));
  return (
    <div className="grid gap-2 lg:grid-cols-7" data-visao="semana">
      {dias.map((d) => {
        const itens = porDia.get(d) ?? [];
        const plan = minutosPlanejados(itens);
        const l = livre(d);
        return (
          <section key={d} aria-label={diaCurto(d)} data-dia={d} className={cn("flex min-w-0 flex-col gap-1.5 rounded-2xl border border-border bg-surface p-2 lg:min-h-48", d === hoje && "border-accent/60 ring-1 ring-accent/30")}>
            <button type="button" onClick={() => onDia(d)} className="flex items-baseline justify-between gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-surface-2" title="Ver o dia">
              <span className="text-[12px] font-medium text-muted uppercase">{SEMANA_CURTA[dias.indexOf(d)]}</span>
              <span className={cn("text-[15px] font-semibold text-text tabular-nums", d === hoje && "text-accent")}>{diaCurto(d)}</span>
            </button>
            {itens.map((it) => (
              <Chip key={it.key} it={it} onAbrir={onAbrir} />
            ))}
            {!itens.length && <span className="px-1 text-[12px] text-muted/70 lg:mt-1">—</span>}
            {(l > 0 || plan > 0) && (
              <span className={cn("mt-auto px-1 pt-1 text-[11px] text-muted", plan > l && "text-danger")} title="Estudo planejado / tempo livre">
                {duracaoTexto(plan) || "0 min"} de {duracaoTexto(l) || "0 min"}
              </span>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ---- Mês ----

export function VisaoMes({ mes, porDia, onAbrir, onDia }: { mes: string; porDia: Map<string, ItemAgenda[]>; onAbrir: Abrir; onDia: (data: string) => void }) {
  const hoje = todayLocal();
  const semanas = gradeDoMes(mes);
  const mesAtual = mes.slice(0, 7);
  return (
    <div data-visao="mes" className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="grid grid-cols-7 border-b border-border bg-surface-2/60" aria-hidden>
        {SEMANA_CURTA.map((s) => (
          <span key={s} className="px-2 py-1.5 text-center text-[11.5px] font-medium text-muted uppercase">
            {s}
          </span>
        ))}
      </div>
      {semanas.map((sem) => (
        <div key={sem[0]} className="grid grid-cols-7 border-b border-border last:border-b-0">
          {sem.map((d) => {
            const itens = porDia.get(d) ?? [];
            const fora = d.slice(0, 7) !== mesAtual;
            return (
              <div key={d} data-dia={d} className={cn("flex min-h-16 min-w-0 flex-col gap-0.5 border-r border-border p-1 last:border-r-0 sm:min-h-24", fora && "bg-surface-2/40")}>
                <button
                  type="button"
                  onClick={() => onDia(d)}
                  aria-label={`${diaCurto(d)}: ${itens.length ? `${itens.length} ${itens.length === 1 ? "item" : "itens"}` : "nada marcado"}`}
                  className={cn(
                    "inline-flex size-7 items-center justify-center self-start rounded-full text-[12.5px] tabular-nums hover:bg-surface-2",
                    fora ? "text-muted" : "text-text",
                    d === hoje && "bg-accent font-semibold text-surface hover:bg-accent dark:text-bg",
                  )}
                >
                  {Number(d.slice(8))}
                </button>
                {/* No celular, só pontinhos; a partir do tablet, os títulos. */}
                <div className="flex flex-wrap gap-0.5 px-0.5 sm:hidden" aria-hidden>
                  {itens.slice(0, 4).map((it) => (
                    <span key={it.key} className={cn("size-1.5 rounded-full", PONTO[TOM_ITEM[it.tipo]])} />
                  ))}
                </div>
                <div className="hidden flex-col gap-0.5 sm:flex">
                  {itens.slice(0, 3).map((it) => (
                    <Chip key={it.key} it={it} onAbrir={onAbrir} compacto />
                  ))}
                  {itens.length > 3 && (
                    <button type="button" onClick={() => onDia(d)} className="px-1.5 text-left text-[11px] text-muted hover:text-text">
                      +{itens.length - 3} mais
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

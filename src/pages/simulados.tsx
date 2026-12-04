import { useMemo, useState, type ReactNode } from "react";
import { Play, Timer, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Select, TextInput } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock } from "@/components/ui/loading";
import { disciplinas } from "@/lib/academic/store";
import { historicos, questoes, simulados } from "@/lib/pratica/store";
import { takeConfigSimulado } from "@/lib/pratica/navegar";
import { CONFIG_PADRAO, candidatas, criarSimulado, formatarTempo } from "@/lib/pratica/simulado";
import { formatDateTime } from "@/lib/dates";
import { href, navigate } from "@/lib/router";
import { sortPt } from "@/lib/text";
import { cn } from "@/lib/utils";
import {
  DIFICULDADES,
  DIFICULDADE_LABEL,
  FILTROS_SELECAO,
  FILTRO_SELECAO_LABEL,
  MAX_QUESTOES_SIMULADO,
  MODOS_SIMULADO,
  MODO_SIMULADO_LABEL,
  TIPOS_QUESTAO,
  TIPO_QUESTAO_LABEL,
  type ConfigSimulado,
  type Simulado,
} from "@/lib/pratica/types";

const DESCRICAO_MODO = {
  estudo: "Confere cada questão na hora, com o gabarito comentado.",
  prova: "Gabarito e nota só depois de finalizar, como numa prova.",
} as const;

function alternar<T>(lista: T[], v: T) {
  return lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v];
}

function Marcavel({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] transition", checked ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}

export default function SimuladosPage() {
  const lista = simulados.useAll();
  const loaded = simulados.useLoaded();
  const qs = questoes.useAll();
  const qsOk = questoes.useLoaded();
  const discs = disciplinas.useAll();
  const [c, setC] = useState<ConfigSimulado>(() => ({ ...CONFIG_PADRAO, ...takeConfigSimulado() }));
  const [comTempo, setComTempo] = useState(c.minutos > 0);
  const set = (p: Partial<ConfigSimulado>) => setC((x) => ({ ...x, ...p }));

  const discsComQuestoes = useMemo(() => discs.filter((d) => qs.some((q) => q.disciplinaId === d.id)), [discs, qs]);
  const semDisciplina = qs.some((q) => !q.disciplinaId);
  const assuntos = useMemo(
    () => [...new Set(qs.filter((q) => !c.disciplinaIds.length || c.disciplinaIds.includes(q.disciplinaId)).map((q) => q.assunto).filter(Boolean))].sort(sortPt),
    [qs, c.disciplinaIds],
  );
  // Assuntos marcados que saíram da lista (trocou a disciplina) deixam de valer.
  const config: ConfigSimulado = { ...c, assuntos: c.assuntos.filter((a) => assuntos.includes(a)), minutos: comTempo ? c.minutos || 30 : 0 };
  historicos.useAll(); // o filtro "inéditas / que errei" depende do histórico
  const disponiveis = candidatas(config, qs).length;
  const vai = Math.min(disponiveis, config.quantidade);

  const comecar = () => {
    if (!vai) return;
    navigate(href("simulado", criarSimulado(config)));
  };

  const andamento = lista.filter((s) => s.status === "andamento");
  const finalizados = lista.filter((s) => s.status === "finalizado");

  return (
    <>
      <PageHeader title="Simulados" description="Monte um simulado com as questões do banco. Dá para parar e continuar depois: o progresso fica salvo." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHeader icon={<Timer className="size-4" aria-hidden />} title="Novo simulado" />
          {!qsOk ? (
            <LoadingBlock />
          ) : qs.length === 0 ? (
            <EmptyState
              title="O banco de questões está vazio"
              description="Os simulados usam as questões do banco. Cadastre, gere com a IA ou importe das apostilas."
              action={
                <ButtonLink href={href("questoes")} size="sm" variant="soft">
                  Ir para o banco de questões
                </ButtonLink>
              }
            />
          ) : (
            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                comecar();
              }}
            >
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-text">Disciplinas</legend>
                <div className="flex flex-wrap gap-2">
                  <Marcavel checked={!c.disciplinaIds.length} onChange={() => set({ disciplinaIds: [] })}>
                    Todas
                  </Marcavel>
                  {discsComQuestoes.map((d) => (
                    <Marcavel key={d.id} checked={c.disciplinaIds.includes(d.id)} onChange={() => set({ disciplinaIds: alternar(c.disciplinaIds, d.id) })}>
                      {d.nome}
                    </Marcavel>
                  ))}
                </div>
                {semDisciplina && c.disciplinaIds.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Questões sem disciplina só entram com “Todas”.</p>}
              </fieldset>

              {assuntos.length > 0 && (
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium text-text">Assuntos</legend>
                  <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
                    <Marcavel checked={!config.assuntos.length} onChange={() => set({ assuntos: [] })}>
                      Todos
                    </Marcavel>
                    {assuntos.map((a) => (
                      <Marcavel key={a} checked={config.assuntos.includes(a)} onChange={() => set({ assuntos: alternar(config.assuntos, a) })}>
                        {a}
                      </Marcavel>
                    ))}
                  </div>
                </fieldset>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium text-text">Tipos</legend>
                  <div className="flex flex-wrap gap-2">
                    {TIPOS_QUESTAO.map((t) => (
                      <Marcavel key={t} checked={c.tipos.includes(t)} onChange={() => set({ tipos: alternar(c.tipos, t) })}>
                        {TIPO_QUESTAO_LABEL[t]}
                      </Marcavel>
                    ))}
                  </div>
                  {!c.tipos.length && <p className="mt-1.5 text-[12px] text-muted">Nenhum marcado: entram todos os tipos.</p>}
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium text-text">Dificuldade</legend>
                  <div className="flex flex-wrap gap-2">
                    {DIFICULDADES.map((d) => (
                      <Marcavel key={d} checked={c.dificuldades.includes(d)} onChange={() => set({ dificuldades: alternar(c.dificuldades, d) })}>
                        {DIFICULDADE_LABEL[d]}
                      </Marcavel>
                    ))}
                  </div>
                  {!c.dificuldades.length && <p className="mt-1.5 text-[12px] text-muted">Nenhuma marcada: qualquer dificuldade.</p>}
                </fieldset>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Quais questões" htmlFor="sim-filtro">
                  <Select id="sim-filtro" value={c.filtro} onChange={(e) => set({ filtro: e.target.value as ConfigSimulado["filtro"] })}>
                    {FILTROS_SELECAO.map((f) => (
                      <option key={f} value={f}>
                        {FILTRO_SELECAO_LABEL[f]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Quantidade" htmlFor="sim-qtd">
                  <TextInput id="sim-qtd" type="number" min={1} max={MAX_QUESTOES_SIMULADO} value={c.quantidade} onChange={(e) => set({ quantidade: Math.max(1, Math.min(MAX_QUESTOES_SIMULADO, Number(e.target.value) || 1)) })} />
                </Field>
                <Field label="Cronômetro" htmlFor="sim-min">
                  <div className="flex items-center gap-2">
                    <label className="flex shrink-0 items-center gap-1.5 text-[13px] text-text">
                      <input type="checkbox" checked={comTempo} onChange={(e) => setComTempo(e.target.checked)} className="size-4 accent-[var(--accent)]" />
                      Ligado
                    </label>
                    <TextInput id="sim-min" type="number" min={1} max={600} disabled={!comTempo} value={comTempo ? c.minutos || 30 : ""} onChange={(e) => set({ minutos: Math.max(1, Math.min(600, Number(e.target.value) || 1)) })} aria-label="Minutos" />
                    <span className="text-[13px] text-muted">min</span>
                  </div>
                </Field>
              </div>

              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-[13.5px] text-text">
                  <input type="checkbox" checked={c.embaralharQuestoes} onChange={(e) => set({ embaralharQuestoes: e.target.checked })} className="size-4 accent-[var(--accent)]" />
                  Embaralhar as questões
                </label>
                <label className="flex items-center gap-2 text-[13.5px] text-text">
                  <input type="checkbox" checked={c.embaralharAlternativas} onChange={(e) => set({ embaralharAlternativas: e.target.checked })} className="size-4 accent-[var(--accent)]" />
                  Embaralhar as alternativas
                </label>
              </div>

              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-text">Modo</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {MODOS_SIMULADO.map((m) => (
                    <label key={m} className={cn("flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 transition", c.modo === m ? "border-accent bg-accent-soft/50" : "border-border hover:bg-surface-2/60")}>
                      <span className="flex items-center gap-2 text-[14px] font-medium text-text">
                        <input type="radio" name="modo-simulado" checked={c.modo === m} onChange={() => set({ modo: m })} className="accent-[var(--accent)]" />
                        {MODO_SIMULADO_LABEL[m]}
                      </span>
                      <span className="pl-6 text-[12.5px] text-muted">{DESCRICAO_MODO[m]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <Button type="submit" disabled={!vai}>
                  <Play className="size-4" aria-hidden /> Começar
                </Button>
                <p className="text-[13px] text-muted" role="status">
                  {disponiveis === 0
                    ? "Nenhuma questão do banco atende a esses filtros."
                    : `${disponiveis} ${disponiveis === 1 ? "questão disponível" : "questões disponíveis"}${disponiveis > config.quantidade ? `; o simulado terá ${config.quantidade}` : disponiveis < config.quantidade ? `; o simulado terá ${disponiveis}` : ""}.`}
                </p>
              </div>
            </form>
          )}
        </Card>

        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader icon={<Play className="size-4" aria-hidden />} title="Em andamento" tone="bege" />
            {!loaded ? <LoadingBlock /> : andamento.length === 0 ? <p className="text-[13.5px] text-muted">Nenhum simulado pela metade.</p> : <ListaSimulados lista={andamento} />}
          </Card>
          <Card>
            <CardHeader icon={<Timer className="size-4" aria-hidden />} title="Finalizados" tone="salvia" />
            {!loaded ? <LoadingBlock /> : finalizados.length === 0 ? <p className="text-[13.5px] text-muted">Os resultados aparecem aqui.</p> : <ListaSimulados lista={finalizados} />}
          </Card>
        </div>
      </div>
    </>
  );
}

function ListaSimulados({ lista }: { lista: Simulado[] }) {
  const [apagar, setApagar] = useState("");
  return (
    <ul className="flex flex-col divide-y divide-border">
      {lista.map((s) => {
        const respondidas = Object.values(s.respostas).filter((r) => r.escolhida >= 0 || r.texto.trim()).length;
        return (
          <li key={s.id} className="flex items-start gap-2 py-2.5 first:pt-0 last:pb-0">
            <a href={href("simulado", s.id)} className="min-w-0 flex-1 rounded-lg hover:underline">
              <span className="block truncate text-[14px] text-text">{s.titulo}</span>
              <span className="block text-[12px] text-muted">
                {s.status === "finalizado" && s.resultado
                  ? `Nota ${s.resultado.nota.toLocaleString("pt-BR")}% · ${s.resultado.certas}/${s.questaoIds.length} certas · ${formatDateTime(s.finalizadoEm)}`
                  : `${respondidas}/${s.questaoIds.length} respondidas${s.segundos ? ` · ${formatarTempo(s.segundos)}` : ""} · ${formatDateTime(s.criadoEm)}`}
              </span>
            </a>
            {apagar === s.id ? (
              <span className="flex shrink-0 items-center gap-1">
                <Button size="sm" variant="danger" onClick={() => simulados.remove(s.id)}>
                  Excluir
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setApagar("")}>
                  Não
                </Button>
              </span>
            ) : (
              <IconButton label={`Excluir o simulado ${s.titulo}`} tone="danger" onClick={() => setApagar(s.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}

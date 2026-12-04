/**
 * Desempenho: indicadores calculados só com os dados registrados
 * (respostas, simulados, tempo de estudo, flashcards, apostilas e erros).
 */
import { useMemo, useState } from "react";
import { BookOpenText, CircleHelp, Clock, Layers } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, TONE_CLASSES, type Tone } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { GraficoColunas, GraficoLinha, Medidor } from "@/components/desempenho/graficos";
import { disciplinas } from "@/lib/academic/store";
import { apostilas } from "@/lib/apostila/store";
import { sessoes } from "@/lib/agenda/store";
import { duracaoTexto } from "@/lib/agenda/datas";
import { todayLocal } from "@/lib/data/ids";
import { formatDate, localDateOf } from "@/lib/dates";
import {
  PERIODOS,
  agrupar,
  assuntosDificeis,
  cartoesDificeis,
  errosPendentesPorAssunto,
  evolucaoAcertos,
  filtroDoPeriodo,
  flashcardsNoPeriodo,
  historicoSimulados,
  pct,
  placar,
  progressoApostilas,
  sessoesDoFiltro,
  taxa,
  tempoPorBalde,
  tentativas,
  type PeriodoId,
} from "@/lib/desempenho/calculo";
import { baralhos, cartoes, dias as diasFlash } from "@/lib/flashcards/store";
import { erros, historicos, simulados } from "@/lib/pratica/store";
import { formatarTempo } from "@/lib/pratica/simulado";
import { href } from "@/lib/router";
import { resumoTexto } from "@/lib/pratica/navegar";
import { cn } from "@/lib/utils";

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

export default function DesempenhoPage() {
  const histOk = historicos.useLoaded();
  const sessOk = sessoes.useLoaded();
  const pronto = histOk && sessOk;
  const [periodo, setPeriodo] = useState<PeriodoId>("30");
  const [disc, setDisc] = useState("");
  const hist = historicos.useAll();
  const sess = sessoes.useAll();
  const sims = simulados.useAll();
  const dFlash = diasFlash.useAll();
  const cards = cartoes.useAll();
  const decks = baralhos.useAll();
  const aps = apostilas.useAll();
  const errs = erros.useAll();
  const discs = disciplinas.useAll();
  const nomeDisc = (id: string) => discs.find((d) => d.id === id)?.nome ?? "Sem disciplina";

  const hoje = todayLocal();
  const f = useMemo(() => filtroDoPeriodo(periodo, hoje, disc), [periodo, hoje, disc]);
  const ts = useMemo(() => tentativas(hist, f), [hist, f]);
  const geral = placar(ts);
  const questoesDistintas = new Set(ts.map((t) => t.questaoId)).size;
  const evolucao = useMemo(() => evolucaoAcertos(ts, f), [ts, f]);
  const sessF = useMemo(() => sessoesDoFiltro(sess, f), [sess, f]);
  const minutos = sessF.reduce((n, s) => n + s.minutos, 0);
  const tempo = useMemo(() => tempoPorBalde(sessF, f), [sessF, f]);
  // Flashcards: o resumo diário não guarda a disciplina; com filtro de disciplina, só os cartões difíceis são filtrados.
  const flash = flashcardsNoPeriodo(dFlash, f);
  const porDisc = [...agrupar(ts, (t) => t.disciplinaId)].sort((a, b) => b[1].n - a[1].n);
  const tempoDisc = new Map<string, number>();
  for (const s of sessF) tempoDisc.set(s.disciplinaId, (tempoDisc.get(s.disciplinaId) ?? 0) + s.minutos);
  const discIds = [...new Set([...porDisc.map(([id]) => id), ...tempoDisc.keys()])];
  const fracos = assuntosDificeis(ts).slice(0, 8);
  const porAssunto = [...agrupar(ts, (t) => `${t.disciplinaId}|${t.assunto}` as string)].filter(([k]) => k.split("|")[1]).sort((a, b) => b[1].n - a[1].n);
  const errosAssunto = errosPendentesPorAssunto(errs, disc).slice(0, 8);
  const dificeis = cartoesDificeis(cards, decks, disc).slice(0, 8);
  const progresso = progressoApostilas(aps, disc);
  const simHist = historicoSimulados(sims, f);
  const nadaAinda = !hist.length && !sess.length && !sims.length && !dFlash.length && !aps.length;
  const rotuloPeriodo = periodo === "tudo" ? "desde o começo" : `nos últimos ${periodo} dias`;
  const vazioGrafico = (t: string) => <EmptyState title={t} description={`Nada registrado ${rotuloPeriodo}.`} />;

  return (
    <>
      <PageHeader title="Desempenho" description="Seus números, calculados só com o que você registrou na plataforma: respostas, simulados, tempo de estudo, flashcards e apostilas." />

      <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filtros">
        <div className="inline-flex rounded-full bg-surface-2 p-0.5" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={periodo === p.id}
              onClick={() => setPeriodo(p.id)}
              className={cn("h-8 rounded-full px-3.5 text-[13px] font-medium transition", periodo === p.id ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")}
            >
              {p.rotulo}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="de-disc" className="sr-only">
            Disciplina
          </label>
          <DisciplinaSelect id="de-disc" value={disc} onChange={(e) => setDisc(e.target.value)} vazio="Todas as disciplinas" className="h-9" />
        </div>
      </div>

      {!pronto ? (
        <LoadingBlock />
      ) : nadaAinda ? (
        <EmptyState
          title="Ainda não há o que medir"
          description="Os indicadores aparecem quando você responde questões, faz simulados, revisa flashcards, marca seções de apostila como estudadas ou registra tempo de estudo. Nada aqui é estimado."
          action={
            <ButtonLink href={href("questoes")} variant="soft" size="sm">
              Ir para o banco de questões
            </ButtonLink>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-label="Resumo" className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-resumo>
            <Tile icon={<CircleHelp className="size-4" />} tone="lilas" label="Acertos" value={pct(taxa(geral))} sub={geral.n ? `${plural(geral.n, "resposta", "respostas")} · ${plural(geral.certas, "certa", "certas")}, ${geral.parciais} em parte` : "Nenhuma resposta no período"} />
            <Tile icon={<CircleHelp className="size-4" />} tone="azul" label="Questões respondidas" value={geral.n ? questoesDistintas.toLocaleString("pt-BR") : "—"} sub={geral.n ? `${plural(ts.filter((t) => t.simulado).length, "resposta em simulado", "respostas em simulados")}` : "—"} />
            <Tile icon={<Clock className="size-4" />} tone="salvia" label="Tempo de estudo" value={minutos ? duracaoTexto(minutos) : "—"} sub={minutos ? `${plural(sessF.length, "registro", "registros")} (cronômetro e manual)` : "Use o cronômetro do cronograma"} />
            <Tile icon={<Layers className="size-4" />} tone="rosa" label="Flashcards revisados" value={flash.revisados ? flash.revisados.toLocaleString("pt-BR") : "—"} sub={flash.revisados ? `${pct(flash.lembrados)} lembrados · ${plural(flash.diasComRevisao, "dia", "dias")}${disc ? " (todas as disciplinas)" : ""}` : "Nenhuma revisão no período"} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <GraficoLinha
                titulo={`Acertos por ${evolucao.length && evolucao[0].de !== evolucao[0].ate ? "semana" : "dia"}`}
                pontos={evolucao}
                formatar={(v) => `${Math.round(v * 100)}%`}
                detalhe={(p) => (p.n ? plural(p.n, "resposta", "respostas") : "sem respostas")}
                colunaValor="Acertos"
                vazio={vazioGrafico("Sem respostas no período")}
              />
            </Card>
            <Card>
              <GraficoColunas
                titulo={`Tempo de estudo por ${tempo.length && tempo[0].de !== tempo[0].ate ? "semana" : "dia"}`}
                pontos={tempo}
                formatar={(v) => duracaoTexto(Math.round(v)) || "0"}
                detalhe={(p) => (p.n ? plural(p.n, "registro", "registros") : "nada registrado")}
                colunaValor="Tempo"
                vazio={vazioGrafico("Sem tempo de estudo registrado")}
              />
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Por disciplina" />
              {discIds.length ? (
                <table className="w-full text-[13.5px]" data-tabela="disciplinas">
                  <thead className="text-left text-[12px] text-muted">
                    <tr>
                      <th className="pb-2 font-medium">Disciplina</th>
                      <th className="w-[40%] pb-2 font-medium">Acertos</th>
                      <th className="pb-2 pl-2 text-right font-medium">Respostas</th>
                      <th className="pb-2 pl-3 text-right font-medium">Tempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {discIds.map((id) => {
                      const p = porDisc.find(([d]) => d === id)?.[1];
                      return (
                        <tr key={id || "sem"} className="border-t border-border">
                          <td className="py-2 pr-2">{id ? <a href={href("disciplina", id)} className="text-text hover:underline">{nomeDisc(id)}</a> : <span className="text-muted">Sem disciplina</span>}</td>
                          <td className="py-2 pr-2">
                            <Medidor valor={p ? taxa(p) : null} rotulo={`Acertos em ${nomeDisc(id)}`} />
                          </td>
                          <td className="py-2 text-right tabular-nums">{p?.n ?? 0}</td>
                          <td className="py-2 pl-3 text-right whitespace-nowrap tabular-nums">{duracaoTexto(tempoDisc.get(id) ?? 0) || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                vazioGrafico("Nada registrado")
              )}
            </Card>

            <Card>
              <CardHeader title="Por assunto" />
              {porAssunto.length ? (
                <ul className="flex max-h-80 flex-col gap-1 overflow-auto" data-tabela="assuntos">
                  {porAssunto.map(([k, p]) => (
                    <li key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(7rem,40%)] items-center gap-3 border-b border-border py-1.5 last:border-0">
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] text-text">{k.slice(k.indexOf("|") + 1)}</span>
                        <span className="block truncate text-[12px] text-muted">
                          {disc ? "" : `${nomeDisc(k.split("|")[0])} · `}
                          {plural(p.n, "resposta", "respostas")}
                        </span>
                      </span>
                      <Medidor valor={taxa(p)} rotulo={`Acertos em ${k.slice(k.indexOf("|") + 1)}`} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="Sem respostas com assunto" description="O assunto vem da questão; as questões das apostilas e as geradas pela IA já trazem." />
              )}
            </Card>
          </div>

          <Card data-dificuldades>
            <CardHeader title="Onde você tem mais dificuldade" tone="rosa" />
            <div className="grid gap-6 md:grid-cols-3">
              <div>
                <h3 className="mb-2 text-[13px] font-medium text-text">Assuntos com menos de 60% de acerto</h3>
                {fracos.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {fracos.map((a) => (
                      <li key={a.disciplinaId + a.assunto}>
                        <span className="block text-[13.5px] text-text">{a.assunto}</span>
                        <span className="block text-[12px] text-muted">
                          {pct(a.taxa)} em {plural(a.placar.n, "resposta", "respostas")}
                          {disc ? "" : ` · ${nomeDisc(a.disciplinaId)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">Nenhum assunto com pelo menos 3 respostas abaixo de 60% {rotuloPeriodo}.</p>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-[13px] font-medium text-text">Erros pendentes no caderno</h3>
                {errosAssunto.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {errosAssunto.map((e) => (
                      <li key={e.disciplinaId + e.assunto} className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-[13.5px] text-text">{e.assunto}</span>
                        <span className="shrink-0 text-[12.5px] text-muted tabular-nums">{plural(e.n, "erro", "erros")}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">Nenhum erro pendente.</p>
                )}
                <a href={href("caderno-de-erros")} className="mt-2 inline-block text-[12.5px] text-accent hover:underline">
                  Abrir o caderno de erros
                </a>
              </div>
              <div>
                <h3 className="mb-2 text-[13px] font-medium text-text">Flashcards mais esquecidos</h3>
                {dificeis.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {dificeis.map((c) => (
                      <li key={c.id}>
                        <a href={href("baralho", c.baralhoId)} className="block truncate text-[13.5px] text-text hover:underline">
                          {resumoTexto(c.frente, 70)}
                        </a>
                        <span className="block text-[12px] text-muted">esquecido {plural(c.agenda.lapses, "vez", "vezes")}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">Nenhum cartão esquecido 3 vezes ou mais.</p>
                )}
              </div>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader icon={<BookOpenText className="size-4" />} tone="lilas" title="Progresso das apostilas" />
              {progresso.length ? (
                <ul className="flex flex-col gap-2" data-tabela="apostilas">
                  {progresso.slice(0, 10).map((x) => (
                    <li key={x.apostila.id} className="grid grid-cols-[minmax(0,1fr)_minmax(7rem,40%)] items-center gap-3">
                      <a href={href("apostila", x.apostila.id)} className="min-w-0">
                        <span className="block truncate text-[13.5px] text-text hover:underline">{x.apostila.titulo}</span>
                        <span className="block text-[12px] text-muted">
                          {x.estudadas} de {plural(x.prontas, "seção estudada", "seções estudadas")}
                        </span>
                      </a>
                      <Medidor valor={x.fracao} rotulo={`Progresso de ${x.apostila.titulo}`} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="Nenhuma apostila pronta" />
              )}
            </Card>

            <Card>
              <CardHeader title="Simulados" tone="azul" />
              {simHist.length ? (
                <table className="w-full text-[13.5px]" data-tabela="simulados">
                  <thead className="text-left text-[12px] text-muted">
                    <tr>
                      <th className="pb-2 font-medium">Simulado</th>
                      <th className="pb-2 font-medium">Data</th>
                      <th className="pb-2 text-right font-medium">Questões</th>
                      <th className="pb-2 pl-3 text-right font-medium">Tempo</th>
                      <th className="pb-2 text-right font-medium">Nota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simHist.slice(0, 12).map((s) => (
                      <tr key={s.id} className="border-t border-border">
                        <td className="max-w-0 py-2 pr-2">
                          <a href={href("simulado", s.id)} className="block truncate text-text hover:underline">
                            {s.titulo}
                          </a>
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap text-muted">{formatDate(localDateOf(s.finalizadoEm), "curta")}</td>
                        <td className="py-2 text-right tabular-nums">{s.questaoIds.length}</td>
                        <td className="py-2 text-right whitespace-nowrap tabular-nums">{formatarTempo(s.segundos)}</td>
                        <td className="py-2 text-right font-medium tabular-nums">{s.resultado!.nota.toLocaleString("pt-BR")}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyState title="Nenhum simulado finalizado" description={`Nenhum ${rotuloPeriodo}${disc ? " com esta disciplina" : ""}.`} />
              )}
            </Card>
          </div>

          <p className="text-[12.5px] leading-relaxed text-muted">
            Como é calculado: acerto = certas + metade das "em parte", dividido pelo total de respostas (avulsas e em simulados). Tempo de estudo = cronômetro e registros manuais
            {flash.minutos ? `; as revisões de flashcards somaram mais ${duracaoTexto(flash.minutos)} no período` : ""}. Um assunto entra nas dificuldades com 3 respostas ou mais.
          </p>
        </div>
      )}
    </>
  );
}

function Tile({ icon, label, tone, value, sub }: { icon: React.ReactNode; label: string; tone: Tone; value: string; sub: string }) {
  return (
    <Card className="p-4" data-tile={label}>
      <span className={cn("inline-flex size-8 items-center justify-center rounded-xl", TONE_CLASSES[tone])} aria-hidden>
        {icon}
      </span>
      <p className={cn("mt-4 font-display text-[26px] leading-none tabular-nums", value === "—" ? "text-muted/70" : "text-text")}>{value}</p>
      <p className="mt-2 text-[13px] text-muted">{label}</p>
      <p className="mt-0.5 text-[11.5px] text-muted">{sub}</p>
    </Card>
  );
}

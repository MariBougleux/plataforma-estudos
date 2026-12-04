import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Clock, ExternalLink, Flag, RotateCcw, Save, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/field";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { Tabs } from "@/components/ui/tabs";
import { Alternativas, Enunciado, Gabarito, QuestaoMeta, letraDe } from "@/components/pratica/questao-view";
import { AutoAvaliacao, ResultadoFaixa } from "@/components/pratica/responder";
import { limiteTextoResposta, questoes, simulados } from "@/lib/pratica/store";
import { resultadoObjetiva } from "@/lib/pratica/registro";
import {
  autoavaliar,
  conferirObjetiva,
  erradasDe,
  estadoQuestao,
  finalizar,
  formatarTempo,
  guardarResposta,
  irPara,
  refazerErradas,
  restante,
  revelarModelo,
  salvarTempo,
  somarTempo,
} from "@/lib/pratica/simulado";
import { formatDateTime } from "@/lib/dates";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { MODO_SIMULADO_LABEL, type Questao, type Simulado } from "@/lib/pratica/types";

export default function SimuladoPage({ id }: { id: string }) {
  const loaded = simulados.useLoaded();
  const s = simulados.useItem(id);
  const qsOk = questoes.useLoaded();
  if (!s) return loaded ? <NotFound what="Simulado" backHref={href("simulados")} backLabel="Voltar para os simulados" /> : <LoadingBlock />;
  if (!qsOk) return <LoadingBlock />;
  return s.status === "andamento" ? <Execucao s={s} /> : <Resultado s={s} />;
}

function useQuestoesDo(s: Simulado) {
  const todas = questoes.useAll();
  return useMemo(() => {
    const m = new Map(todas.map((q) => [q.id, q]));
    return s.questaoIds.map((id) => m.get(id));
  }, [todas, s.questaoIds]);
}

const COR_ESTADO = {
  branco: "border-border bg-surface text-muted",
  respondida: "border-accent/50 bg-accent-soft text-accent",
  certa: "border-salvia bg-salvia-soft text-salvia",
  parcial: "border-bege bg-bege-soft text-bege",
  errada: "border-danger bg-danger-soft text-danger",
} as const;
const NOME_ESTADO = { branco: "em branco", respondida: "respondida", certa: "certa", parcial: "certa em parte", errada: "errada" } as const;

function Grade({ s, lista, atual, onIr }: { s: Simulado; lista: (Questao | undefined)[]; atual?: number; onIr: (i: number) => void }) {
  return (
    <nav aria-label="Questões do simulado">
      <ol className="flex flex-wrap gap-1.5">
        {lista.map((q, i) => {
          const e = estadoQuestao(s, q);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => onIr(i)}
                aria-current={i === atual ? "step" : undefined}
                aria-label={`Questão ${i + 1}, ${NOME_ESTADO[e]}`}
                className={cn("inline-flex size-9 items-center justify-center rounded-lg border text-[13px] font-medium tabular-nums transition hover:brightness-95", COR_ESTADO[e], i === atual && "ring-2 ring-ring ring-offset-1 ring-offset-surface")}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ---- Fazendo o simulado ----

function Execucao({ s }: { s: Simulado }) {
  const lista = useQuestoesDo(s);
  const [seg, setSeg] = useState(s.segundos);
  const segRef = useRef(seg);
  segRef.current = seg;
  const entrou = useRef(Date.now());
  const total = s.questaoIds.length;
  const qid = s.questaoIds[s.atual];
  const q = lista[s.atual];
  const resta = restante(s, seg);
  const emBranco = s.questaoIds.filter((id) => {
    const r = s.respostas[id];
    return !r || (r.escolhida < 0 && !r.texto.trim());
  }).length;

  // Cronômetro: conta enquanto o simulado está aberto; grava a cada 15 s e ao sair.
  useEffect(() => {
    const t = setInterval(() => setSeg((x) => x + 1), 1000);
    const gravar = setInterval(() => salvarTempo(s, segRef.current), 15_000);
    const oculto = () => document.visibilityState === "hidden" && salvarTempo(s, segRef.current);
    document.addEventListener("visibilitychange", oculto);
    return () => {
      clearInterval(t);
      clearInterval(gravar);
      document.removeEventListener("visibilitychange", oculto);
      salvarTempo(s, segRef.current);
    };
    // O simulado é o mesmo enquanto a página está aberta; as funções leem a versão mais recente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id]);

  const tempoNaQuestao = () => {
    const d = Math.round((Date.now() - entrou.current) / 1000);
    entrou.current = Date.now();
    return d;
  };
  const sairDaQuestao = () => somarTempo(s, qid, tempoNaQuestao());
  const ir = (i: number) => {
    if (i === s.atual) return;
    sairDaQuestao();
    irPara(s, i);
    window.scrollTo({ top: 0 });
  };
  const encerrar = (tempoEsgotado = false) => {
    sairDaQuestao();
    finalizar(s, { tempoEsgotado, segundos: segRef.current });
    window.scrollTo({ top: 0 });
  };

  // Tempo esgotado: finaliza sozinho.
  useEffect(() => {
    if (resta === 0) encerrar(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resta]);

  return (
    <>
      <Breadcrumbs items={[{ label: "Simulados", href: href("simulados") }, { label: s.titulo }]} />
      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[24px] leading-tight font-medium text-text">{s.titulo}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <Badge tone={s.config.modo === "prova" ? "rosa" : "azul"}>{MODO_SIMULADO_LABEL[s.config.modo]}</Badge>
            Questão {s.atual + 1} de {total}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium tabular-nums", resta !== null && resta <= 60 ? "bg-danger-soft text-danger" : "bg-surface-2 text-text")}
            role="timer"
            aria-label={resta !== null ? "Tempo restante" : "Tempo gasto"}
          >
            <Clock className="size-4" aria-hidden /> {formatarTempo(resta ?? seg)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              sairDaQuestao();
              salvarTempo(s, segRef.current);
              navigate(href("simulados"));
            }}
          >
            <Save className="size-4" aria-hidden /> Salvar e sair
          </Button>
          <ConfirmButton question={emBranco ? `Finalizar com ${emBranco} em branco?` : "Finalizar o simulado?"} confirmLabel="Finalizar" variant="outline" onConfirm={() => encerrar()}>
            <Flag className="size-4" aria-hidden /> Finalizar
          </ConfirmButton>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <Card className="min-w-0">
          {q ? (
            <QuestaoNoSimulado key={q.id} s={s} q={q} n={s.atual + 1} antesDeConferir={sairDaQuestao} />
          ) : (
            <p className="text-[14px] text-muted">Esta questão foi excluída do banco. Ela conta como em branco.</p>
          )}
          <div className="mt-6 flex items-center justify-between gap-2 border-t border-border pt-4">
            <Button variant="ghost" onClick={() => ir(s.atual - 1)} disabled={s.atual === 0}>
              <ArrowLeft className="size-4" aria-hidden /> Anterior
            </Button>
            {s.atual < total - 1 ? (
              <Button variant="soft" onClick={() => ir(s.atual + 1)}>
                Próxima <ArrowRight className="size-4" aria-hidden />
              </Button>
            ) : (
              <ConfirmButton question={emBranco ? `Finalizar com ${emBranco} em branco?` : "Finalizar o simulado?"} confirmLabel="Finalizar" variant="outline" onConfirm={() => encerrar()}>
                <Flag className="size-4" aria-hidden /> Finalizar
              </ConfirmButton>
            )}
          </div>
        </Card>
        <Card className="h-fit lg:sticky lg:top-20">
          <p className="mb-3 text-[13px] font-medium text-text">Questões</p>
          <Grade s={s} lista={lista} atual={s.atual} onIr={ir} />
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            {total - emBranco} de {total} respondidas.{" "}
            {s.config.modo === "estudo" ? "Confira cada uma para ver o gabarito." : "O gabarito aparece depois de finalizar."}
            {s.config.minutos ? ` Ao fim do tempo, o simulado é finalizado sozinho.` : ""}
          </p>
        </Card>
      </div>
    </>
  );
}

function QuestaoNoSimulado({ s, q, n, antesDeConferir }: { s: Simulado; q: Questao; n: number; antesDeConferir: () => void }) {
  const r = s.respostas[q.id];
  const estudo = s.config.modo === "estudo";
  const conferida = !!r?.conferida;
  const prefixo = `sim-${s.id}-${q.id}`;
  const max = limiteTextoResposta(s.questaoIds.length);
  const ordem = s.ordemAlternativas[q.id];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-semibold text-text">{n}.</span>
        <QuestaoMeta q={q} />
      </div>
      <Enunciado q={q} idPrefix={prefixo} />
      {q.tipo === "objetiva" ? (
        <>
          <Alternativas q={q} ordem={ordem} escolhida={r?.escolhida ?? -1} onEscolher={(i) => guardarResposta(s, q.id, { escolhida: i })} revelar={estudo && conferida} name={prefixo} />
          {estudo && !conferida && (
            <div>
              <Button
                variant="outline"
                disabled={!r || r.escolhida < 0}
                onClick={() => {
                  antesDeConferir();
                  conferirObjetiva(s, q);
                }}
              >
                Conferir
              </Button>
            </div>
          )}
          {estudo && conferida && r && (
            <>
              <ResultadoFaixa resultado={resultadoObjetiva(q, r.escolhida)}>{r.escolhida !== q.correta && <p>A correta é a {letraDe(q, q.correta, ordem)}.</p>}</ResultadoFaixa>
              <Gabarito q={q} idPrefix={prefixo} ordem={ordem} />
            </>
          )}
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-text">Sua resposta</span>
            <TextArea
              value={r?.texto ?? ""}
              readOnly={conferida}
              maxLength={max}
              rows={q.tipo === "caso" ? 9 : 6}
              onChange={(e) => guardarResposta(s, q.id, { texto: e.target.value.slice(0, max) })}
            />
            <span className="text-right text-[11.5px] text-muted tabular-nums">
              {(r?.texto.length ?? 0).toLocaleString("pt-BR")}/{max.toLocaleString("pt-BR")}
            </span>
          </label>
          {estudo && !conferida && (
            <div>
              <Button
                variant="outline"
                onClick={() => {
                  antesDeConferir();
                  revelarModelo(s, q.id);
                }}
              >
                Ver o gabarito e avaliar
              </Button>
            </div>
          )}
          {estudo && conferida && (
            <>
              <Gabarito q={q} idPrefix={prefixo} />
              {r?.resultado ? <ResultadoFaixa resultado={r.resultado} /> : <AutoAvaliacao q={q} texto={r?.texto ?? ""} idPrefix={prefixo} onAvaliar={(res, cia) => autoavaliar(s, q, res, cia)} />}
            </>
          )}
        </>
      )}
    </div>
  );
}

// ---- Resultado ----

type Aba = "todas" | "erradas" | "branco" | "avaliar";

function Resultado({ s }: { s: Simulado }) {
  const lista = useQuestoesDo(s);
  const [aba, setAba] = useState<Aba>("todas");
  const r = s.resultado;
  const total = s.questaoIds.length;
  const estados = lista.map((q) => estadoQuestao(s, q));
  const aAvaliar = lista.filter((q, i) => q && q.tipo !== "objetiva" && estados[i] === "respondida").length;
  const nErradas = erradasDe(s).length;
  const filtradas = lista
    .map((q, i) => ({ q, i, e: estados[i] }))
    .filter(({ q, e }) => (aba === "todas" ? true : aba === "erradas" ? e === "errada" || e === "parcial" : aba === "branco" ? e === "branco" : !!q && q.tipo !== "objetiva" && e === "respondida"));

  const refazer = () => {
    const id = refazerErradas(s);
    if (id) navigate(href("simulado", id));
  };

  return (
    <>
      <Breadcrumbs items={[{ label: "Simulados", href: href("simulados") }, { label: s.titulo }]} />
      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[24px] leading-tight font-medium text-text">{s.titulo}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <Badge tone={s.config.modo === "prova" ? "rosa" : "azul"}>{MODO_SIMULADO_LABEL[s.config.modo]}</Badge>
            Finalizado em {formatDateTime(s.finalizadoEm)} · {formatarTempo(s.segundos)}
            {s.tempoEsgotado && <Badge tone="rosa">Tempo esgotado</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={refazer} disabled={!nErradas}>
            <RotateCcw className="size-4" aria-hidden /> Refazer as erradas{nErradas ? ` (${nErradas})` : ""}
          </Button>
          <ButtonLink href={href("simulados")} variant="outline">
            Novo simulado
          </ButtonLink>
          <ConfirmButton
            question="Excluir este simulado?"
            confirmLabel="Excluir"
            onConfirm={() => {
              simulados.remove(s.id);
              navigate(href("simulados"));
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Excluir
          </ConfirmButton>
        </div>
      </header>

      {r && (
        <Card className="mb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="shrink-0">
              <p className="text-[13px] text-muted">Aproveitamento</p>
              <p className="text-[40px] leading-none font-medium text-text tabular-nums" data-nota>
                {r.nota.toLocaleString("pt-BR")}%
              </p>
            </div>
            <dl className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Certas", r.certas, "text-salvia"],
                ["Em parte", r.parciais, "text-bege"],
                ["Erradas", r.erradas, "text-danger"],
                ["Em branco", r.emBranco, "text-muted"],
              ].map(([rotulo, v, cor]) => (
                <div key={rotulo as string} className="rounded-xl bg-surface-2/60 px-3 py-2">
                  <dt className="text-[12px] text-muted">{rotulo}</dt>
                  <dd className={cn("text-[22px] font-medium tabular-nums", cor as string)}>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
            {total} {total === 1 ? "questão" : "questões"}. Em branco conta como erro; “em parte” vale metade.
            {aAvaliar > 0 && ` ${aAvaliar} ${aAvaliar === 1 ? "resposta escrita ainda não foi avaliada e fica fora da nota" : "respostas escritas ainda não foram avaliadas e ficam fora da nota"} até você avaliar.`}
          </p>
          <div className="mt-4">
            <Grade s={s} lista={lista} onIr={(i) => document.getElementById(`res-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} />
          </div>
        </Card>
      )}

      <Tabs
        label="Filtrar o gabarito"
        value={aba}
        onChange={setAba}
        tabs={[
          { id: "todas", label: "Todas", count: total },
          { id: "erradas", label: "Erradas", count: nErradas },
          { id: "branco", label: "Em branco", count: estados.filter((e) => e === "branco").length },
          ...(aAvaliar ? [{ id: "avaliar" as const, label: "Para avaliar", count: aAvaliar }] : []),
        ]}
      />
      <div className="flex flex-col gap-4">
        {filtradas.length === 0 && <p className="text-[14px] text-muted">Nada aqui.</p>}
        {filtradas.map(({ q, i }) => (
          <Card key={i} id={`res-${i}`} className="scroll-mt-24">
            {q ? <GabaritoQuestao s={s} q={q} n={i + 1} /> : <p className="text-[14px] text-muted">{i + 1}. Questão excluída do banco.</p>}
          </Card>
        ))}
      </div>
    </>
  );
}

function GabaritoQuestao({ s, q, n }: { s: Simulado; q: Questao; n: number }) {
  const r = s.respostas[q.id];
  const prefixo = `res-${s.id}-${q.id}`;
  const ordem = s.ordemAlternativas[q.id];
  const e = estadoQuestao(s, q);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-semibold text-text">{n}.</span>
        <QuestaoMeta q={q} />
        <span className={cn("rounded-full border px-2 py-0.5 text-[11.5px] font-medium", COR_ESTADO[e])}>{e === "respondida" ? "para avaliar" : NOME_ESTADO[e]}</span>
        <a href={href("questao", q.id)} className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-text">
          Abrir a questão <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      <Enunciado q={q} idPrefix={prefixo} />
      {q.tipo === "objetiva" ? (
        <>
          <Alternativas q={q} ordem={ordem} escolhida={r?.escolhida ?? -1} revelar name={prefixo} disabled />
          {(!r || r.escolhida < 0) && <p className="text-[13px] text-muted">Você deixou em branco.</p>}
        </>
      ) : (
        <div className="rounded-xl border border-border px-3.5 py-2.5">
          <p className="mb-1 text-[12.5px] font-medium text-muted">Sua resposta</p>
          <p className="text-[14.5px] whitespace-pre-line text-text">{r?.texto.trim() || "Em branco."}</p>
        </div>
      )}
      <Gabarito q={q} idPrefix={prefixo} ordem={ordem} />
      {q.tipo !== "objetiva" && r?.texto.trim() && !r.resultado && <AutoAvaliacao q={q} texto={r.texto} idPrefix={prefixo} onAvaliar={(res, cia) => autoavaliar(s, q, res, cia)} />}
    </div>
  );
}

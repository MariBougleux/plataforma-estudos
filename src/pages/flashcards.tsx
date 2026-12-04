import { useMemo, useState } from "react";
import { BrainCircuit, CalendarClock, Download, Layers, Play, Plus, Settings2, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Select, TextInput } from "@/components/ui/field";
import { LoadingBlock } from "@/components/ui/loading";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { BaralhoFormDialog } from "@/components/flashcards/baralho-form";
import { CartaoFormDialog } from "@/components/flashcards/cartao-form";
import { GerarCartoesDialog } from "@/components/flashcards/gerar-dialog";
import { ImportarCartoesDialog } from "@/components/flashcards/importar-dialog";
import { disciplinas } from "@/lib/academic/store";
import { todayLocal } from "@/lib/data/ids";
import { formatDate, parseLocalDate } from "@/lib/dates";
import { contar, novosRestantesHoje, previsaoPorDia } from "@/lib/flashcards/fila";
import { revisar } from "@/lib/flashcards/navegar";
import { baralhos, cartoes, useDiaDeHoje } from "@/lib/flashcards/store";
import { updatePreferences, usePreferences } from "@/lib/preferences/store";
import { href, navigate } from "@/lib/router";

type Dlg = "cartao" | "baralho" | "gerar" | "importar" | null;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Os próximos N dias (AAAA-MM-DD), a partir de hoje. */
function proximosDias(n: number): string[] {
  const hoje = parseLocalDate(todayLocal())!;
  return Array.from({ length: n }, (_, i) => todayLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i)));
}

export default function FlashcardsPage() {
  const decks = baralhos.useAll();
  const todos = cartoes.useAll();
  const cartoesOk = cartoes.useLoaded();
  const baralhosOk = baralhos.useLoaded();
  const loaded = cartoesOk && baralhosOk;
  const discs = disciplinas.useAll();
  const prefs = usePreferences();
  const dia = useDiaDeHoje();
  const [disc, setDisc] = useState("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [aviso, setAviso] = useState("");

  const novosRestantes = novosRestantesHoje(prefs.flashNovosPorDia, dia);
  const decksVisiveis = disc ? decks.filter((b) => b.disciplinaId === disc) : decks;
  const idsVisiveis = new Set(decksVisiveis.map((b) => b.id));
  const cartoesVisiveis = disc ? todos.filter((c) => idsVisiveis.has(c.baralhoId)) : todos;
  const geral = contar(cartoesVisiveis, novosRestantes);
  const paraAgora = geral.paraHoje + geral.novosHoje;

  const porBaralho = useMemo(() => {
    const m = new Map<string, typeof todos>();
    for (const c of todos) m.set(c.baralhoId, [...(m.get(c.baralhoId) ?? []), c]);
    return m;
  }, [todos]);

  const dias7 = useMemo(() => proximosDias(7), []);
  const previsao = previsaoPorDia(cartoesVisiveis, dias7);
  const lembrou = dia && dia.revisados ? Math.round(((dia.dificil + dia.bom + dia.facil) / dia.revisados) * 100) : null;

  const acoes = (
    <>
      <Button onClick={() => setDlg("cartao")}>
        <Plus className="size-4" aria-hidden /> Novo cartão
      </Button>
      <Button variant="outline" onClick={() => setDlg("baralho")}>
        <Layers className="size-4" aria-hidden /> Novo baralho
      </Button>
      <Button variant="soft" onClick={() => setDlg("gerar")}>
        <Sparkles className="size-4" aria-hidden /> Gerar com a IA
      </Button>
      <Button variant="outline" onClick={() => setDlg("importar")}>
        <Download className="size-4" aria-hidden /> Importar das apostilas
      </Button>
    </>
  );

  return (
    <>
      <PageHeader title="Flashcards" description="Cartões de frente e verso com repetição espaçada (FSRS): cada cartão volta perto do dia em que você o esqueceria." actions={acoes} />
      {aviso && (
        <p className="mb-4 rounded-xl bg-salvia-soft px-3 py-2 text-[13.5px] text-text" role="status">
          {aviso}
        </p>
      )}
      {!loaded ? (
        <LoadingBlock />
      ) : decks.length === 0 ? (
        <EmptyState
          title="Nenhum baralho ainda"
          description="Crie um baralho e escreva os cartões, peça para a IA gerar a partir dos seus materiais ou importe os flashcards das apostilas. Depois é só revisar um pouco por dia."
        />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2" data-hoje>
              <CardHeader icon={<BrainCircuit className="size-4" />} tone="rosa" title={disc ? `Hoje em ${discs.find((d) => d.id === disc)?.nome ?? "esta disciplina"}` : "Hoje"} />
              <dl className="grid grid-cols-3 gap-3">
                <Numero rotulo="Para revisar" valor={geral.paraHoje} />
                <Numero rotulo="Novos hoje" valor={geral.novosHoje} detalhe={geral.novos > geral.novosHoje ? `de ${geral.novos} novos` : undefined} />
                <Numero rotulo="Revisados hoje" valor={dia?.revisados ?? 0} detalhe={lembrou !== null ? `${lembrou}% lembrados` : undefined} />
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button onClick={() => revisar(disc ? { disciplinaId: disc } : {})} disabled={!paraAgora}>
                  <Play className="size-4" aria-hidden /> {paraAgora ? `Revisar agora (${paraAgora})` : "Nada para revisar agora"}
                </Button>
                {!paraAgora && geral.total > 0 && (
                  <span className="text-[13px] text-muted">{geral.novos && !novosRestantes ? "O limite de cartões novos de hoje já foi usado." : "Tudo em dia. Volte amanhã."}</span>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader icon={<CalendarClock className="size-4" />} tone="azul" title="Próximos 7 dias" />
              <ol className="grid grid-cols-7 gap-1 text-center" aria-label="Revisões previstas por dia">
                {dias7.map((d, i) => (
                  <li key={d} className="flex flex-col items-center gap-1 rounded-xl bg-surface-2/60 px-0.5 py-2">
                    <span className="text-[11px] text-muted">{i === 0 ? "hoje" : formatDate(d, "semana").split(",")[0]}</span>
                    <span className="text-[15px] font-medium text-text tabular-nums">{previsao[i]}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[12px] text-muted">Revisões já marcadas pelo FSRS (sem contar os novos).</p>
            </Card>
          </div>

          <section aria-labelledby="baralhos-titulo">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="baralhos-titulo" className="font-sans text-[17px] font-semibold text-text">
                Baralhos
              </h2>
              <DisciplinaSelect aria-label="Disciplina" vazio="Todas as disciplinas" value={disc} onChange={(e) => setDisc(e.target.value)} className="sm:w-64" />
            </div>
            {decksVisiveis.length === 0 ? (
              <EmptyState title="Nenhum baralho nesta disciplina" />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {decksVisiveis.map((b) => {
                  const cs = porBaralho.get(b.id) ?? [];
                  const c = contar(cs, novosRestantes);
                  const agora = c.paraHoje + c.novosHoje;
                  return (
                    <li key={b.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
                      <div className="min-w-0">
                        <a href={href("baralho", b.id)} className="block truncate text-[15px] font-medium text-text hover:text-accent hover:underline">
                          {b.nome}
                        </a>
                        <p className="truncate text-[12.5px] text-muted">{discs.find((d) => d.id === b.disciplinaId)?.nome ?? "Sem disciplina"}</p>
                      </div>
                      <p className="text-[13px] text-muted">
                        <span className={agora ? "font-medium text-text" : ""}>{c.paraHoje} para revisar</span> · {c.novosHoje} {c.novosHoje === 1 ? "novo" : "novos"} hoje · {plural(c.total, "cartão", "cartões")}
                      </p>
                      <div className="mt-auto flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => revisar({ baralhoId: b.id })} disabled={!agora}>
                          <Play className="size-3.5" aria-hidden /> Revisar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => navigate(href("baralho", b.id))}>
                          Ver cartões
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <ConfigRevisao />
        </div>
      )}

      {dlg === "cartao" && <CartaoFormDialog disciplinaId={disc} onClose={() => setDlg(null)} />}
      {dlg === "baralho" && <BaralhoFormDialog disciplinaId={disc} onClose={() => setDlg(null)} onSaved={(id) => navigate(href("baralho", id))} />}
      {dlg === "gerar" && (
        <GerarCartoesDialog
          disciplinaId={disc}
          onClose={() => setDlg(null)}
          onDone={(ids, baralhoId) => {
            setDlg(null);
            setAviso(`${plural(ids.length, "cartão gerado", "cartões gerados")} em ${baralhos.get(baralhoId)?.nome ?? "um baralho"}. Eles entram na revisão como novos.`);
          }}
        />
      )}
      {dlg === "importar" && <ImportarCartoesDialog onClose={() => setDlg(null)} />}
    </>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: number; detalhe?: string }) {
  return (
    <div className="rounded-2xl bg-surface-2/60 px-3 py-3">
      <dt className="text-[12.5px] text-muted">{rotulo}</dt>
      <dd className="mt-1 font-display text-[26px] leading-none text-text tabular-nums">{valor}</dd>
      {detalhe && <dd className="mt-1 text-[11.5px] text-muted">{detalhe}</dd>}
    </div>
  );
}

const RETENCOES = [80, 85, 90, 95];

function ConfigRevisao() {
  const prefs = usePreferences();
  return (
    <Card>
      <details>
        <summary className="flex cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
          <span className="inline-flex size-8 items-center justify-center rounded-xl bg-surface-2 text-muted" aria-hidden>
            <Settings2 className="size-4" />
          </span>
          <span className="font-sans text-[15px] font-semibold text-text">Configurar a revisão e como o FSRS funciona</span>
        </summary>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Field label="Retenção desejada" htmlFor="cfg-ret" hint="A chance de lembrar que o FSRS tenta manter. Mais alta = revisões mais frequentes. 90% é o equilíbrio recomendado.">
              <Select id="cfg-ret" value={prefs.flashRetencao} onChange={(e) => updatePreferences({ flashRetencao: Number(e.target.value) })}>
                {[...new Set([...RETENCOES, prefs.flashRetencao])]
                  .sort((a, b) => a - b)
                  .map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Cartões novos por dia" htmlFor="cfg-novos" hint="Quantos cartões novos entram na revisão a cada dia. Cada novo gera revisões nos dias seguintes.">
              <TextInput id="cfg-novos" type="number" min={0} max={500} value={prefs.flashNovosPorDia} onChange={(e) => updatePreferences({ flashNovosPorDia: Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0))) })} />
            </Field>
          </div>
          <div className="flex flex-col gap-2 text-[13.5px] leading-relaxed text-muted">
            <p>
              <strong className="text-text">FSRS</strong> (Free Spaced Repetition Scheduler, versão 6) é um algoritmo aberto, o mesmo usado no Anki. Para cada cartão ele estima a <em>estabilidade</em> (em quantos dias a chance de lembrar cai para 90%) e a <em>dificuldade</em>.
            </p>
            <ul className="list-disc pl-5">
              <li>
                <strong className="text-text">Errei</strong>: o cartão volta em minutos e o intervalo recomeça curto.
              </li>
              <li>
                <strong className="text-text">Difícil</strong>: lembrou com esforço; o intervalo cresce pouco.
              </li>
              <li>
                <strong className="text-text">Bom</strong>: lembrou; o intervalo cresce normalmente.
              </li>
              <li>
                <strong className="text-text">Fácil</strong>: lembrou na hora; o intervalo cresce mais.
              </li>
            </ul>
            <p>Novos passam por passos de 1 e 10 minutos antes de ir para dias. Cada botão mostra quando o cartão vai voltar.</p>
          </div>
        </div>
      </details>
    </Card>
  );
}

import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ExternalLink, Layers, Loader2, MessagesSquare, RotateCcw, Sparkles, Target, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, TextArea } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { Markdown } from "@/components/apostila/markdown";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { Alternativas, Enunciado, Gabarito, QuestaoMeta } from "@/components/pratica/questao-view";
import { HistoricoLista, TeoriaLinks } from "@/components/pratica/historico";
import { GerarIaDialog } from "@/components/pratica/gerar-ia-dialog";
import { CartaoFormDialog } from "@/components/flashcards/cartao-form";
import { rascunhoDeQuestao } from "@/lib/flashcards/de-questao";
import { baralhos } from "@/lib/flashcards/store";
import { useIa } from "@/components/pratica/use-ia";
import { erros, historicos, questoes } from "@/lib/pratica/store";
import { explicarErro } from "@/lib/pratica/ia";
import { perguntarNoTutor } from "@/lib/tutor/navegar";
import { resumoTexto } from "@/lib/pratica/navegar";
import { CONFIG_PADRAO, criarComQuestoes } from "@/lib/pratica/simulado";
import { formatDate, formatDateTime, localDateOf } from "@/lib/dates";
import { href, navigate } from "@/lib/router";
import { sortPt } from "@/lib/text";
import { cn } from "@/lib/utils";
import { ACERTOS_PARA_DOMINAR, MAX_QUESTOES_SIMULADO, MOTIVOS_ERRO, MOTIVO_ERRO_LABEL, type ErroCaderno, type Questao } from "@/lib/pratica/types";

type Status = "pendente" | "dominada" | "todas";

export default function CadernoDeErrosPage() {
  const lista = erros.useAll();
  const loaded = erros.useLoaded();
  const qs = questoes.useAll();
  const qsOk = questoes.useLoaded();
  const [disc, setDisc] = useState("");
  const [assunto, setAssunto] = useState("");
  const [status, setStatus] = useState<Status>("pendente");
  const [motivo, setMotivo] = useState("");
  const [ordem, setOrdem] = useState<"recentes" | "mais-erradas">("recentes");
  const [aberta, setAberta] = useState("");
  const [gerar, setGerar] = useState(false);

  const mapa = useMemo(() => new Map(qs.map((q) => [q.id, q])), [qs]);
  const pendentes = lista.filter((e) => e.status === "pendente").length;

  const assuntos = useMemo(() => [...new Set(lista.filter((e) => !disc || e.disciplinaId === disc).map((e) => e.assunto).filter(Boolean))].sort(sortPt), [lista, disc]);

  /** Assuntos com mais erros pendentes (para revisar primeiro). */
  const maisErrados = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of lista) if (e.status === "pendente" && e.assunto && (!disc || e.disciplinaId === disc)) m.set(e.assunto, (m.get(e.assunto) ?? 0) + e.vezesErrada);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [lista, disc]);

  const visiveis = useMemo(() => {
    const r = lista.filter(
      (e) =>
        (!disc || e.disciplinaId === disc) &&
        (!assunto || e.assunto === assunto) &&
        (status === "todas" || e.status === status) &&
        (!motivo || (motivo === "sem" ? !e.motivo : e.motivo === motivo)),
    );
    return ordem === "mais-erradas" ? [...r].sort((a, b) => b.vezesErrada - a.vezesErrada || b.ultimaEm.localeCompare(a.ultimaEm)) : r;
  }, [lista, disc, assunto, status, motivo, ordem]);

  const questoesVisiveis = visiveis.map((e) => mapa.get(e.id)).filter((q): q is Questao => !!q);

  const revisao = () => {
    const alvo = visiveis.filter((e) => e.status === "pendente").map((e) => mapa.get(e.id)).filter((q): q is Questao => !!q).slice(0, MAX_QUESTOES_SIMULADO);
    if (!alvo.length) return;
    const data = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
    const id = criarComQuestoes({ ...CONFIG_PADRAO, tipos: [], modo: "estudo", quantidade: alvo.length, disciplinaIds: disc ? [disc] : [], assuntos: assunto ? [assunto] : [] }, alvo, {
      titulo: `Revisão do caderno de erros${assunto ? ` · ${assunto}` : ""} · ${data}`,
    });
    navigate(href("simulado", id));
  };
  const nRevisao = Math.min(MAX_QUESTOES_SIMULADO, visiveis.filter((e) => e.status === "pendente" && mapa.has(e.id)).length);

  const orientacaoParecidas = () => {
    const exemplos = questoesVisiveis
      .filter((q) => erros.get(q.id)?.status === "pendente")
      .slice(0, 5)
      .map((q) => `- ${resumoTexto(q.enunciado, 150)}`)
      .join("\n");
    return `Questões novas que treinem os mesmos conceitos destas que eu errei (sem repeti-las):\n${exemplos}`.slice(0, 1000);
  };

  return (
    <>
      <PageHeader
        title="Caderno de erros"
        description="Toda questão errada (ou certa só em parte) entra aqui sozinha, no banco ou nos simulados. Ela sai da lista de pendentes depois de 2 acertos seguidos."
        actions={
          <>
            <Button onClick={revisao} disabled={!nRevisao}>
              <Target className="size-4" aria-hidden /> Revisão direcionada{nRevisao ? ` (${nRevisao})` : ""}
            </Button>
            <Button variant="soft" onClick={() => setGerar(true)} disabled={!questoesVisiveis.length}>
              <Sparkles className="size-4" aria-hidden /> Gerar questões parecidas
            </Button>
          </>
        }
      />
      {!loaded || !qsOk ? (
        <LoadingBlock />
      ) : lista.length === 0 ? (
        <EmptyState title="Nenhum erro registrado" description="Quando você errar uma questão no banco ou num simulado, ela aparece aqui com a alternativa marcada, a correta e a explicação." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="rounded-full bg-danger-soft px-2.5 py-1 text-danger">
              {pendentes} {pendentes === 1 ? "pendente" : "pendentes"}
            </span>
            <span className="rounded-full bg-salvia-soft px-2.5 py-1 text-salvia">
              {lista.length - pendentes} {lista.length - pendentes === 1 ? "dominada" : "dominadas"}
            </span>
            {maisErrados.length > 0 && <span className="ml-1 text-muted">Mais erros em:</span>}
            {maisErrados.map(([a, n]) => (
              <button
                key={a}
                type="button"
                onClick={() => setAssunto(assunto === a ? "" : a)}
                aria-pressed={assunto === a}
                className={cn("rounded-full border px-2.5 py-1 transition", assunto === a ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}
              >
                {a} · {n}
              </button>
            ))}
          </div>
          <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-5">
            <DisciplinaSelect aria-label="Disciplina" vazio="Todas as disciplinas" value={disc} onChange={(e) => (setDisc(e.target.value), setAssunto(""))} className="col-span-2 lg:col-span-1" />
            <Select aria-label="Assunto" value={assunto} onChange={(e) => setAssunto(e.target.value)}>
              <option value="">Todos os assuntos</option>
              {assuntos.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select aria-label="Situação" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              <option value="pendente">Pendentes</option>
              <option value="dominada">Dominadas</option>
              <option value="todas">Todas</option>
            </Select>
            <Select aria-label="Motivo do erro" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              <option value="">Qualquer motivo</option>
              <option value="sem">Motivo não anotado</option>
              {MOTIVOS_ERRO.map((m) => (
                <option key={m} value={m}>
                  {MOTIVO_ERRO_LABEL[m]}
                </option>
              ))}
            </Select>
            <Select aria-label="Ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}>
              <option value="recentes">Erradas mais recentemente</option>
              <option value="mais-erradas">Mais vezes erradas</option>
            </Select>
          </div>
          {visiveis.length === 0 ? (
            <EmptyState title={status === "pendente" ? "Nenhum erro pendente com esses filtros." : "Nada com esses filtros."} />
          ) : (
            <ul className="flex flex-col gap-3" aria-label="Erros">
              {visiveis.map((e) => (
                <ItemErro key={e.id} e={e} q={mapa.get(e.id)} aberto={aberta === e.id} onAbrir={() => setAberta(aberta === e.id ? "" : e.id)} />
              ))}
            </ul>
          )}
        </>
      )}
      {gerar && (
        <GerarIaDialog
          inicial={{ disciplinaId: disc || questoesVisiveis[0]?.disciplinaId || "", assunto: assunto, orientacao: orientacaoParecidas() }}
          onClose={() => setGerar(false)}
          onDone={(ids) => {
            setGerar(false);
            navigate(ids.length === 1 ? href("questao", ids[0]) : href("questoes"));
          }}
        />
      )}
    </>
  );
}

function ItemErro({ e, q, aberto, onAbrir }: { e: ErroCaderno; q?: Questao; aberto: boolean; onAbrir: () => void }) {
  const painel = `erro-${e.id}`;
  return (
    <li>
      <Card className="p-0">
        <button type="button" onClick={onAbrir} aria-expanded={aberto} aria-controls={painel} className="flex w-full items-start gap-3 px-5 py-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] leading-snug text-text">{q ? resumoTexto(q.enunciado) : "Questão excluída do banco"}</span>
            {q && <QuestaoMeta q={q} className="mt-1.5" />}
            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-muted">
              <Badge tone={e.status === "dominada" ? "salvia" : "rosa"}>{e.status === "dominada" ? "Dominada" : "Pendente"}</Badge>
              Errada {e.vezesErrada} {e.vezesErrada === 1 ? "vez" : "vezes"} · última em {formatDate(localDateOf(e.ultimaEm), "curta")}
              {e.status === "pendente" && e.acertosSeguidos > 0 && ` · ${e.acertosSeguidos}/${ACERTOS_PARA_DOMINAR} acertos seguidos`}
              {e.motivo && ` · ${MOTIVO_ERRO_LABEL[e.motivo]}`}
            </span>
          </span>
          <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted transition", aberto && "rotate-180")} aria-hidden />
        </button>
        {aberto && (
          <div id={painel} className="border-t border-border px-5 py-5">
            {q ? (
              <DetalheErro e={e} q={q} />
            ) : (
              <Button variant="danger" size="sm" onClick={() => erros.remove(e.id)}>
                <Trash2 className="size-4" aria-hidden /> Remover do caderno
              </Button>
            )}
          </div>
        )}
      </Card>
    </li>
  );
}

function DetalheErro({ e, q }: { e: ErroCaderno; q: Questao }) {
  const h = historicos.useItem(q.id);
  const avail = useAiAvailability();
  const ia = useIa();
  const [anotacao, setAnotacao] = useState(e.anotacao);
  const [flash, setFlash] = useState(false);
  const decks = baralhos.useAll();
  const prefixo = `ce-${q.id}`;
  const rascunho = () => {
    const r = rascunhoDeQuestao(q);
    return e.anotacao.trim() ? { ...r, verso: `${r.verso ?? ""}\n\n**Lembrete:** ${e.anotacao.trim()}`.trim() } : r;
  };

  const explicar = async () => {
    const texto = await ia.run((o) => explicarErro(q, e.ultimaEscolhida, e.ultimoTexto, o));
    if (texto) erros.update(e.id, { explicacaoIa: texto });
  };

  const levarAoTutor = () => {
    const letra = (i: number) => String.fromCharCode(65 + i);
    const partes = [`Errei esta questão${q.assunto ? ` (assunto: ${q.assunto})` : ""}. Me ajude a entender o erro.`, "", q.enunciado.trim()];
    if (q.tipo === "objetiva") {
      partes.push("", ...q.alternativas.map((a, i) => `${letra(i)}) ${a}`), "", `Marquei: ${e.ultimaEscolhida >= 0 ? letra(e.ultimaEscolhida) : "em branco"}. Gabarito: ${q.correta >= 0 ? letra(q.correta) : "?"}.`);
    } else {
      if (q.perguntas.length) partes.push("", ...q.perguntas.map((p, i) => `${i + 1}. ${p}`));
      partes.push("", `Minha resposta: ${e.ultimoTexto.trim() || "em branco"}`);
    }
    perguntarNoTutor({ disciplinaId: q.disciplinaId, modo: "erro", texto: partes.join("\n").slice(0, 8000) });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Enunciado q={q} idPrefix={prefixo} />
        {q.tipo === "objetiva" ? (
          <>
            <Alternativas q={q} escolhida={e.ultimaEscolhida} revelar name={prefixo} disabled />
            {e.ultimaEscolhida < 0 && <p className="text-[13px] text-muted">Da última vez, ficou em branco.</p>}
          </>
        ) : (
          <div className="rounded-xl border border-danger/40 bg-danger-soft/40 px-3.5 py-2.5">
            <p className="mb-1 text-[12.5px] font-medium text-muted">Sua última resposta</p>
            <p className="text-[14.5px] whitespace-pre-line text-text">{e.ultimoTexto.trim() || "Em branco."}</p>
          </div>
        )}
        <Gabarito q={q} idPrefix={prefixo} />

        <section aria-label="Explicação da IA" className="flex flex-col gap-2">
          {e.explicacaoIa ? (
            <div className="rounded-2xl border border-lilas/40 bg-lilas-soft/40 px-4 py-3">
              <p className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-lilas">
                <Sparkles className="size-3.5" aria-hidden /> Por que você errou (IA)
              </p>
              <Markdown source={e.explicacaoIa} idPrefix={`${prefixo}-ex`} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />
            </div>
          ) : null}
          {avail !== "indisponivel" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="soft" onClick={explicar} disabled={ia.rodando}>
                {ia.rodando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                {ia.rodando ? "Explicando…" : e.explicacaoIa ? "Explicar de novo" : "Explicar o erro com a IA"}
              </Button>
              {ia.rodando && (
                <Button size="sm" variant="ghost" onClick={ia.cancelar}>
                  Cancelar
                </Button>
              )}
            </div>
          )}
          {ia.erro && <p className="text-[13px] text-danger">{ia.erro}</p>}
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-text">Por que errei?</legend>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVOS_ERRO.map((m) => (
              <label key={m} className={cn("cursor-pointer rounded-full border px-2.5 py-1 text-[12.5px] transition", e.motivo === m ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}>
                <input type="radio" name={`${prefixo}-motivo`} className="sr-only" checked={e.motivo === m} onChange={() => erros.update(e.id, { motivo: m })} />
                {MOTIVO_ERRO_LABEL[m]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-text">Anotação</span>
          <TextArea
            value={anotacao}
            maxLength={4000}
            rows={3}
            onChange={(ev) => setAnotacao(ev.target.value)}
            onBlur={() => anotacao !== e.anotacao && erros.update(e.id, { anotacao })}
            placeholder="O que lembrar da próxima vez"
          />
          <span className="text-[11.5px] text-muted">Salva ao sair do campo.</span>
        </label>
        <div className="flex flex-col gap-2">
          <a href={href("questao", q.id)} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent hover:underline">
            <RotateCcw className="size-4" aria-hidden /> Responder de novo
          </a>
          <button type="button" onClick={() => setFlash(true)} className="inline-flex items-center gap-1.5 text-left text-[13.5px] text-muted hover:text-text">
            <Layers className="size-4" aria-hidden /> Criar flashcard deste erro
          </button>
          {avail !== "indisponivel" && (
            <button type="button" onClick={levarAoTutor} className="inline-flex items-center gap-1.5 text-left text-[13.5px] text-muted hover:text-text">
              <MessagesSquare className="size-4" aria-hidden /> Perguntar ao tutor
            </button>
          )}
          {e.status === "pendente" ? (
            <button type="button" onClick={() => erros.update(e.id, { status: "dominada" })} className="inline-flex items-center gap-1.5 text-left text-[13.5px] text-muted hover:text-text">
              <CheckCircle2 className="size-4" aria-hidden /> Marcar como dominada
            </button>
          ) : (
            <button type="button" onClick={() => erros.update(e.id, { status: "pendente", acertosSeguidos: 0 })} className="inline-flex items-center gap-1.5 text-left text-[13.5px] text-muted hover:text-text">
              <RotateCcw className="size-4" aria-hidden /> Voltar para as pendentes
            </button>
          )}
          <button type="button" onClick={() => erros.remove(e.id)} className="inline-flex items-center gap-1.5 text-left text-[13.5px] text-muted hover:text-danger">
            <Trash2 className="size-4" aria-hidden /> Remover do caderno
          </button>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium text-text">Teoria relacionada</p>
          <TeoriaLinks q={q} />
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium text-text">Desempenho nesta questão</p>
          <HistoricoLista q={q} h={h} />
          <p className="mt-2 text-[12px] text-muted">No caderno desde {formatDateTime(e.criadoEm)}.</p>
        </div>
        <a href={href("questao", q.id)} className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-text">
          Abrir a questão no banco <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      {flash && <CartaoFormDialog inicial={rascunho()} baralhoId={decks.find((b) => b.disciplinaId === q.disciplinaId)?.id} disciplinaId={q.disciplinaId} onClose={() => setFlash(false)} />}
    </div>
  );
}

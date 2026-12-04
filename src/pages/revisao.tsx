/**
 * Sessão de revisão dos flashcards: mostra a frente, a resposta e as quatro
 * notas do FSRS (com o intervalo de cada uma). Cada nota é gravada na hora.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Pause, Pencil, Undo2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { CartaoFormDialog } from "@/components/flashcards/cartao-form";
import { FaceCartao } from "@/components/flashcards/face";
import { disciplinas } from "@/lib/academic/store";
import { nowIso } from "@/lib/data/ids";
import { escolherProximo, montarFila, noEscopo, novosRestantesHoje, type Escopo } from "@/lib/flashcards/fila";
import { avaliar, intervaloTexto, prever, type Previsao } from "@/lib/flashcards/fsrs";
import { takeEscopo } from "@/lib/flashcards/navegar";
import { baralhos, cartoes, dias, registrarNoDia, useDiaDeHoje } from "@/lib/flashcards/store";
import { NOTAS, NOTA_LABEL, type Cartao, type Nota } from "@/lib/flashcards/types";
import { formatarTempo } from "@/lib/pratica/simulado";
import { usePreferences } from "@/lib/preferences/store";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";

const COR_NOTA: Record<Nota, string> = {
  1: "border-danger/40 bg-danger-soft text-danger",
  2: "border-bege/40 bg-bege-soft text-bege",
  3: "border-salvia/40 bg-salvia-soft text-salvia",
  4: "border-azul/40 bg-azul-soft text-azul",
};

export default function RevisaoPage() {
  const [escopo] = useState<Escopo>(() => takeEscopo());
  const cartoesOk = cartoes.useLoaded();
  const baralhosOk = baralhos.useLoaded();
  const diasOk = dias.useLoaded();
  const pronto = cartoesOk && baralhosOk && diasOk;
  const b = baralhos.useItem(escopo.baralhoId);
  const disc = disciplinas.useItem(escopo.disciplinaId);
  const rotulo = [b?.nome ?? (escopo.disciplinaId ? (disc?.nome ?? "Disciplina") : "Todos os baralhos"), escopo.assunto].filter(Boolean).join(" · ");
  return (
    <>
      <Breadcrumbs items={[{ label: "Flashcards", href: href("flashcards") }, ...(b ? [{ label: b.nome, href: href("baralho", b.id) }] : []), { label: "Revisão" }]} />
      <h1 className="mb-1 text-[26px] leading-tight font-medium text-text">Revisão</h1>
      <p className="mb-6 text-[14px] text-muted">{rotulo}</p>
      {pronto ? <Sessao escopo={escopo} /> : <LoadingBlock />}
    </>
  );
}

type Feito = { id: string; antes: Pick<Cartao, "agenda" | "revisoes">; nota: Nota; novo: boolean; em: string; segundos: number };

function Sessao({ escopo }: { escopo: Escopo }) {
  const prefs = usePreferences();
  const dia = useDiaDeHoje();
  const retencao = prefs.flashRetencao / 100;
  // A fila é montada uma vez, no começo da sessão.
  const [fila] = useState<string[]>(() => {
    const lista = cartoes.all().filter((c) => noEscopo(c, escopo, baralhos.get));
    return montarFila(lista, novosRestantesHoje(prefs.flashNovosPorDia, dia));
  });
  const [tick, setTick] = useState(0);
  const todos = cartoes.useAll(); // acompanha edições e exclusões
  const escolha = useMemo(() => {
    void tick;
    void todos;
    return escolherProximo(fila, cartoes.get, new Date());
  }, [fila, tick, todos]);
  const atual = cartoes.useItem(escolha.id ?? undefined);
  const [revelado, setRevelado] = useState<{ id: string; previsao: Previsao; em: Date } | null>(null);
  const mostradoEm = useRef(Date.now());
  const [feitos, setFeitos] = useState<Feito[]>([]);
  const [editando, setEditando] = useState<Cartao | null>(null);
  const mostrando = revelado && revelado.id === atual?.id ? revelado : null;

  // Começa a contar o tempo quando um cartão novo aparece.
  useEffect(() => {
    mostradoEm.current = Date.now();
  }, [escolha.id]);

  // Esperando um passo de aprendizado: confere de novo a cada 15 segundos.
  useEffect(() => {
    if (escolha.id || !escolha.proximaEm) return;
    const t = setInterval(() => setTick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, [escolha.id, escolha.proximaEm]);

  const mostrar = useCallback(() => {
    if (!atual) return;
    const em = new Date();
    setRevelado({ id: atual.id, previsao: prever(atual.agenda, em, retencao), em });
  }, [atual, retencao]);

  const responder = useCallback(
    (nota: Nota) => {
      if (!atual || !mostrando) return;
      const agora = new Date();
      const segundos = Math.min(120, (Date.now() - mostradoEm.current) / 1000);
      const novo = atual.agenda.state === 0;
      const feito: Feito = { id: atual.id, antes: { agenda: atual.agenda, revisoes: atual.revisoes }, nota, novo, em: agora.toISOString(), segundos };
      cartoes.update(atual.id, { ...avaliar(atual, nota, agora, retencao, segundos, mostrando.previsao), atualizadoEm: nowIso() });
      registrarNoDia({ em: feito.em, nota, novo, segundos });
      setFeitos((f) => [...f, feito]);
      setRevelado(null);
      setTick((n) => n + 1);
    },
    [atual, mostrando, retencao],
  );

  const desfazer = useCallback(() => {
    const ultimo = feitos[feitos.length - 1];
    if (!ultimo) return;
    cartoes.update(ultimo.id, ultimo.antes);
    registrarNoDia({ em: ultimo.em, nota: ultimo.nota, novo: ultimo.novo, segundos: ultimo.segundos }, -1);
    setFeitos((f) => f.slice(0, -1));
    setRevelado(null);
    setTick((n) => n + 1);
  }, [feitos]);

  // Atalhos: Espaço ou Enter mostra a resposta; 1 a 4 dão a nota.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editando || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, select, [role=dialog]")) return;
      if (!mostrando && (e.key === " " || e.key === "Enter") && !alvo?.closest("button, a")) {
        e.preventDefault();
        mostrar();
      } else if (mostrando && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        responder(Number(e.key) as Nota);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editando, mostrando, mostrar, responder]);

  const total = feitos.length;
  const lembrados = feitos.filter((f) => f.nota > 1).length;
  const tempo = Math.round(feitos.reduce((n, f) => n + f.segundos, 0));
  const r = escolha.restantes;

  if (!fila.length)
    return (
      <EmptyState
        title="Nada para revisar agora"
        description="Não há revisões vencidas nem cartões novos disponíveis hoje neste recorte."
        action={
          <ButtonLink href={href("flashcards")} variant="soft" size="sm">
            Voltar aos flashcards
          </ButtonLink>
        }
      />
    );

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted" aria-live="polite">
        <span>
          Faltam: <strong className="font-medium text-azul">{r.novos} novos</strong> · <strong className="font-medium text-danger">{r.aprendendo} aprendendo</strong> · <strong className="font-medium text-salvia">{r.revisao} revisões</strong>
        </span>
        <span>
          {total} {total === 1 ? "feito" : "feitos"} nesta sessão
        </span>
        <span className="ml-auto flex gap-1">
          <Button size="sm" variant="ghost" onClick={desfazer} disabled={!total}>
            <Undo2 className="size-3.5" aria-hidden /> Desfazer
          </Button>
        </span>
      </div>

      {atual ? (
        <Card className="flex min-h-[320px] flex-col gap-5 p-6 sm:p-8" data-revisao={atual.id}>
          <div className="flex items-start justify-between gap-3 text-[12px] text-muted">
            <span>{[baralhos.get(atual.baralhoId)?.nome, atual.assunto].filter(Boolean).join(" · ")}</span>
            <span className="flex shrink-0 gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEditando(atual)}>
                <Pencil className="size-3.5" aria-hidden /> Editar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => (cartoes.update(atual.id, { suspenso: true, atualizadoEm: nowIso() }), setRevelado(null))}>
                <Pause className="size-3.5" aria-hidden /> Suspender
              </Button>
            </span>
          </div>
          <FaceCartao texto={atual.frente} imagem={atual.imagemFrente} idPrefix={`rf-${atual.id}`} rotuloImagem="Imagem da frente" className="text-[17px]" />
          {mostrando ? (
            <>
              <hr className="border-border" />
              <div data-verso>
                <FaceCartao texto={atual.verso} imagem={atual.imagemVerso} idPrefix={`rv-${atual.id}`} rotuloImagem="Imagem do verso" className="text-[17px]" />
                {atual.fonte && <p className="mt-3 text-[12px] text-muted">{atual.fonte}</p>}
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Como foi lembrar?">
                {NOTAS.map((n) => (
                  <button key={n} type="button" onClick={() => responder(n)} className={cn("flex flex-col items-center gap-0.5 rounded-2xl border px-3 py-2.5 transition hover:brightness-[0.97] dark:hover:brightness-110", COR_NOTA[n])}>
                    <span className="text-[14.5px] font-semibold">{NOTA_LABEL[n]}</span>
                    <span className="text-[12px] opacity-80">{intervaloTexto(mostrando.previsao[n].due, mostrando.em)}</span>
                    <span className="sr-only">(tecla {n})</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-auto flex flex-col items-center gap-2">
              <Button onClick={mostrar} className="min-w-56" data-autofocus>
                Mostrar a resposta
              </Button>
              <span className="text-[12px] text-muted">ou aperte Espaço</span>
            </div>
          )}
        </Card>
      ) : (
        <Card className="flex flex-col items-start gap-3 p-6" data-fim>
          <h2 className="font-sans text-[18px] font-semibold text-text">{escolha.proximaEm ? "Pausa: os próximos ainda não venceram" : "Revisão concluída"}</h2>
          {total > 0 && (
            <p className="text-[14px] text-text">
              {total} {total === 1 ? "cartão revisado" : "cartões revisados"} · {Math.round((lembrados / total) * 100)}% lembrados · {formatarTempo(tempo)}
            </p>
          )}
          {escolha.proximaEm ? (
            <p className="flex items-center gap-2 text-[13.5px] text-muted">
              <Clock className="size-4" aria-hidden />
              {r.aprendendo} {r.aprendendo === 1 ? "cartão em aprendizado volta" : "cartões em aprendizado voltam"} em {intervaloTexto(escolha.proximaEm)}. Deixe a página aberta ou volte mais tarde.
            </p>
          ) : (
            <p className="text-[13.5px] text-muted">As próximas revisões já estão marcadas pelo FSRS.</p>
          )}
          <ButtonLink href={href("flashcards")} variant="soft" size="sm">
            Voltar aos flashcards
          </ButtonLink>
        </Card>
      )}

      {editando && <CartaoFormDialog cartao={editando} onClose={() => setEditando(null)} />}
    </div>
  );
}

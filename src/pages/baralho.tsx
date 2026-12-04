import { useMemo, useState } from "react";
import { ChevronDown, Pause, Pencil, Play, Plus, RotateCcw, Search, Sparkles, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, inputClasses } from "@/components/ui/field";
import { LoadingBlock } from "@/components/ui/loading";
import { BaralhoFormDialog } from "@/components/flashcards/baralho-form";
import { CartaoFormDialog } from "@/components/flashcards/cartao-form";
import { FaceCartao } from "@/components/flashcards/face";
import { GerarCartoesDialog } from "@/components/flashcards/gerar-dialog";
import { disciplinas } from "@/lib/academic/store";
import { nowIso, todayLocal } from "@/lib/data/ids";
import { formatDate, formatDateTime, localDateOf } from "@/lib/dates";
import { contar, ehDificil, novosRestantesHoje, venceHoje } from "@/lib/flashcards/fila";
import { chanceDeLembrar, intervaloTexto, recomecar } from "@/lib/flashcards/fsrs";
import { revisar } from "@/lib/flashcards/navegar";
import { baralhos, cartoes, excluirBaralho, excluirCartao, useDiaDeHoje } from "@/lib/flashcards/store";
import { ESTADO_LABEL, NOTA_LABEL, ORIGEM_CARTAO_LABEL, type Cartao } from "@/lib/flashcards/types";
import { resumoTexto } from "@/lib/pratica/navegar";
import { usePreferences } from "@/lib/preferences/store";
import { href, navigate } from "@/lib/router";
import { fold, matchesAll, sortPt, terms } from "@/lib/text";
import { cn } from "@/lib/utils";

type Filtro = "todos" | "hoje" | "novos" | "aprendendo" | "revisao" | "dificeis" | "suspensos";
const FILTROS: { id: Filtro; label: string }[] = [
  { id: "todos", label: "Todos os cartões" },
  { id: "hoje", label: "Para revisar hoje" },
  { id: "novos", label: "Novos" },
  { id: "aprendendo", label: "Aprendendo" },
  { id: "revisao", label: "Em revisão" },
  { id: "dificeis", label: "Difíceis de lembrar" },
  { id: "suspensos", label: "Suspensos" },
];
const POR_PAGINA = 50;

export default function BaralhoPage({ id }: { id: string }) {
  const b = baralhos.useItem(id);
  const baralhosOk = baralhos.useLoaded();
  const cartoesOk = cartoes.useLoaded();
  const loaded = baralhosOk && cartoesOk;
  const todos = cartoes.useAll();
  const discs = disciplinas.useAll();
  const prefs = usePreferences();
  const dia = useDiaDeHoje();
  const [q, setQ] = useState("");
  const [assunto, setAssunto] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [aberto, setAberto] = useState<string | null>(null);
  const [dlg, setDlg] = useState<"cartao" | "editar-baralho" | "gerar" | null>(null);
  const [editando, setEditando] = useState<Cartao | null>(null);
  const [aviso, setAviso] = useState("");

  const lista = useMemo(() => todos.filter((c) => c.baralhoId === id), [todos, id]);
  const assuntos = useMemo(() => [...new Set(lista.map((c) => c.assunto).filter(Boolean))].sort(sortPt), [lista]);
  const hoje = todayLocal();
  const visiveis = useMemo(() => {
    const ts = terms(q);
    return lista.filter((c) => {
      if (assunto && c.assunto !== assunto) return false;
      if (filtro === "hoje" && !venceHoje(c, hoje)) return false;
      if (filtro === "novos" && (c.suspenso || c.agenda.state !== 0)) return false;
      if (filtro === "aprendendo" && (c.suspenso || (c.agenda.state !== 1 && c.agenda.state !== 3))) return false;
      if (filtro === "revisao" && (c.suspenso || c.agenda.state !== 2)) return false;
      if (filtro === "dificeis" && (c.suspenso || !ehDificil(c))) return false;
      if (filtro === "suspensos" && !c.suspenso) return false;
      return !ts.length || matchesAll(fold(`${c.frente} ${c.verso} ${c.assunto}`), ts);
    });
  }, [lista, q, assunto, filtro, hoje]);

  if (!b) return loaded ? <EmptyState title="Baralho não encontrado" description="Ele pode ter sido excluído." action={<a href={href("flashcards")} className="text-accent hover:underline">Voltar aos flashcards</a>} /> : <LoadingBlock />;

  const disc = discs.find((d) => d.id === b.disciplinaId);
  const c = contar(lista, novosRestantesHoje(prefs.flashNovosPorDia, dia), hoje);
  const agora = c.paraHoje + c.novosHoje;
  const escopo = assunto ? { baralhoId: id, assunto } : { baralhoId: id };
  const doAssunto = assunto ? contar(lista.filter((x) => x.assunto === assunto), novosRestantesHoje(prefs.flashNovosPorDia, dia), hoje) : null;

  const acoes = (
    <>
      <Button onClick={() => revisar(escopo)} disabled={doAssunto ? !(doAssunto.paraHoje + doAssunto.novosHoje) : !agora}>
        <Play className="size-4" aria-hidden /> {assunto ? `Revisar este assunto` : `Revisar (${agora})`}
      </Button>
      <Button variant="outline" onClick={() => setDlg("cartao")}>
        <Plus className="size-4" aria-hidden /> Novo cartão
      </Button>
      <Button variant="soft" onClick={() => setDlg("gerar")}>
        <Sparkles className="size-4" aria-hidden /> Gerar com a IA
      </Button>
    </>
  );

  return (
    <>
      <Breadcrumbs items={[{ label: "Flashcards", href: href("flashcards") }, { label: b.nome }]} />
      <PageHeader
        title={b.nome}
        description={
          <>
            {disc ? (
              <a href={href("disciplina", disc.id)} className="text-accent hover:underline">
                {disc.nome}
              </a>
            ) : (
              "Sem disciplina"
            )}
            {b.descricao && <span className="block whitespace-pre-line">{b.descricao}</span>}
          </>
        }
        actions={acoes}
      />
      {aviso && (
        <p className="mb-4 rounded-xl bg-salvia-soft px-3 py-2 text-[13.5px] text-text" role="status">
          {aviso}
        </p>
      )}

      <div className="mb-4 flex flex-wrap gap-2 text-[12.5px] text-muted">
        <span className="rounded-full bg-surface-2 px-2.5 py-1">
          {c.total} {c.total === 1 ? "cartão" : "cartões"}
        </span>
        <span className="rounded-full bg-rosa-soft px-2.5 py-1 text-rosa">{c.paraHoje} para revisar hoje</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1">
          {c.novos} {c.novos === 1 ? "novo" : "novos"}
        </span>
        <span className="rounded-full bg-azul-soft px-2.5 py-1 text-azul">{c.aprendendo} aprendendo</span>
        {c.dificeis > 0 && <span className="rounded-full bg-danger-soft px-2.5 py-1 text-danger">{c.dificeis} difíceis de lembrar</span>}
        {c.suspensos > 0 && <span className="rounded-full bg-bege-soft px-2.5 py-1 text-bege">{c.suspensos} suspensos</span>}
      </div>

      {lista.length === 0 ? (
        <EmptyState title="Baralho vazio" description="Escreva os cartões, gere com a IA ou importe os flashcards de uma apostila (em Flashcards)." />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Buscar cartões</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input className={cn(inputClasses, "pl-9")} value={q} onChange={(e) => (setQ(e.target.value), setLimite(POR_PAGINA))} placeholder="Buscar na frente, no verso ou no assunto" />
            </label>
            <Select aria-label="Assunto" value={assunto} onChange={(e) => (setAssunto(e.target.value), setLimite(POR_PAGINA))} className="md:w-56">
              <option value="">Todos os assuntos</option>
              {assuntos.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select aria-label="Situação" value={filtro} onChange={(e) => (setFiltro(e.target.value as Filtro), setLimite(POR_PAGINA))} className="md:w-52">
              {FILTROS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </Select>
          </div>
          {visiveis.length === 0 ? (
            <EmptyState title="Nenhum cartão com esses filtros" />
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
              {visiveis.slice(0, limite).map((x) => (
                <ItemCartao
                  key={x.id}
                  c={x}
                  aberto={aberto === x.id}
                  alternar={() => setAberto((a) => (a === x.id ? null : x.id))}
                  editar={() => setEditando(x)}
                  retencao={prefs.flashRetencao / 100}
                />
              ))}
            </ul>
          )}
          {visiveis.length > limite && (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" onClick={() => setLimite((n) => n + POR_PAGINA)}>
                Mostrar mais ({visiveis.length - limite})
              </Button>
            </div>
          )}
        </>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <Button variant="ghost" onClick={() => setDlg("editar-baralho")}>
          <Pencil className="size-4" aria-hidden /> Editar o baralho
        </Button>
        <ConfirmButton
          question={lista.length ? `Excluir o baralho e ${lista.length === 1 ? "o cartão" : `os ${lista.length} cartões`}?` : "Excluir o baralho?"}
          confirmLabel="Excluir"
          onConfirm={() => {
            excluirBaralho(id);
            navigate(href("flashcards"));
          }}
        >
          <Trash2 className="size-4" aria-hidden /> Excluir o baralho
        </ConfirmButton>
      </div>

      {dlg === "cartao" && <CartaoFormDialog baralhoId={id} inicial={{ assunto }} onClose={() => setDlg(null)} />}
      {dlg === "editar-baralho" && <BaralhoFormDialog baralho={b} onClose={() => setDlg(null)} />}
      {dlg === "gerar" && (
        <GerarCartoesDialog
          baralhoId={id}
          assunto={assunto}
          onClose={() => setDlg(null)}
          onDone={(ids, alvo) => {
            setDlg(null);
            setAviso(`${ids.length} ${ids.length === 1 ? "cartão gerado" : "cartões gerados"}${alvo !== id ? ` em ${baralhos.get(alvo)?.nome ?? "outro baralho"}` : ""}. Eles entram na revisão como novos.`);
          }}
        />
      )}
      {editando && <CartaoFormDialog cartao={editando} onClose={() => setEditando(null)} />}
    </>
  );
}

function situacaoTexto(c: Cartao, hoje: string): string {
  if (c.suspenso || c.agenda.state === 0) return "";
  const d = localDateOf(c.agenda.due);
  if (d < hoje) return `Atrasado desde ${formatDate(d, "curta")}`;
  if (d === hoje) return c.agenda.state === 2 ? "Revisar hoje" : `Volta em ${intervaloTexto(c.agenda.due)}`;
  return `Volta em ${formatDate(d, "curta")} (${intervaloTexto(c.agenda.due)})`;
}

function ItemCartao({ c, aberto, alternar, editar, retencao }: { c: Cartao; aberto: boolean; alternar: () => void; editar: () => void; retencao: number }) {
  const hoje = todayLocal();
  const chance = chanceDeLembrar(c.agenda, new Date(), retencao);
  return (
    <li data-cartao={c.id}>
      <button type="button" onClick={alternar} aria-expanded={aberto} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2/50">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] text-text">{resumoTexto(c.frente, 160) || "(só imagem)"}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
            <Badge tone={c.suspenso ? "bege" : c.agenda.state === 0 ? "azul" : c.agenda.state === 2 ? "salvia" : "lilas"}>{c.suspenso ? "Suspenso" : ESTADO_LABEL[c.agenda.state]}</Badge>
            {c.assunto && <span>{c.assunto}</span>}
            {situacaoTexto(c, hoje) && <span>{situacaoTexto(c, hoje)}</span>}
            {ehDificil(c) && !c.suspenso && <Badge tone="rosa">Difícil de lembrar</Badge>}
          </span>
        </span>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted transition", aberto && "rotate-180")} aria-hidden />
      </button>
      {aberto && (
        <div className="flex flex-col gap-4 px-4 pb-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface-2/40 p-4">
              <p className="mb-2 text-[12px] font-medium text-muted">Frente</p>
              <FaceCartao texto={c.frente} imagem={c.imagemFrente} idPrefix={`bf-${c.id}`} rotuloImagem="Imagem da frente" />
            </div>
            <div className="rounded-2xl border border-border bg-surface-2/40 p-4">
              <p className="mb-2 text-[12px] font-medium text-muted">Verso</p>
              <FaceCartao texto={c.verso} imagem={c.imagemVerso} idPrefix={`bv-${c.id}`} rotuloImagem="Imagem do verso" />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-4">
            <Dado rotulo="Revisões" valor={String(c.agenda.reps)} />
            <Dado rotulo="Esquecimentos" valor={String(c.agenda.lapses)} />
            <Dado rotulo="Estabilidade" valor={c.agenda.state === 0 ? "—" : `${c.agenda.stability.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias`} />
            <Dado rotulo="Chance de lembrar hoje" valor={chance === null ? "—" : `${Math.round(chance * 100)}%`} />
          </dl>
          {c.revisoes.length > 0 && (
            <p className="text-[12.5px] text-muted">
              Últimas notas:{" "}
              {[...c.revisoes]
                .reverse()
                .slice(0, 6)
                .map((r) => `${NOTA_LABEL[r.nota]} (${formatDateTime(r.em)})`)
                .join(" · ")}
            </p>
          )}
          <p className="text-[12px] text-muted">
            {ORIGEM_CARTAO_LABEL[c.origem]}
            {c.fonte ? ` · ${c.fonte}` : ""}
            {c.questaoId && (
              <>
                {" · "}
                <a href={href("questao", c.questaoId)} className="text-accent hover:underline">
                  ver a questão
                </a>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={editar}>
              <Pencil className="size-3.5" aria-hidden /> Editar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => cartoes.update(c.id, { suspenso: !c.suspenso, atualizadoEm: nowIso() })}>
              {c.suspenso ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
              {c.suspenso ? "Reativar" : "Suspender"}
            </Button>
            {c.agenda.state !== 0 && (
              <ConfirmButton question="Recomeçar este cartão como novo?" confirmLabel="Recomeçar" onConfirm={() => cartoes.update(c.id, { agenda: recomecar() })}>
                <RotateCcw className="size-3.5" aria-hidden /> Recomeçar
              </ConfirmButton>
            )}
            <ConfirmButton question="Excluir este cartão?" confirmLabel="Excluir" onConfirm={() => excluirCartao(c.id)}>
              <Trash2 className="size-3.5" aria-hidden /> Excluir
            </ConfirmButton>
          </div>
        </div>
      )}
    </li>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted">{rotulo}</dt>
      <dd className="text-text tabular-nums">{valor}</dd>
    </div>
  );
}

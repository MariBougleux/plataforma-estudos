import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FilePlus2,
  Highlighter,
  Loader2,
  MessageSquareText,
  Pencil,
  Search,
  Star,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { inputClasses } from "@/components/ui/field";
import { GeracaoPainel } from "@/components/apostila/geracao-painel";
import { SecaoBloco } from "@/components/apostila/secao-bloco";
import { EditarSecaoDialog, ExportarDialog, IncorporarDialog, NotaDialog, RenomearDialog, VersoesDialog } from "@/components/apostila/apostila-dialogs";
import { CALLOUTS } from "@/components/apostila/markdown";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { disciplinas } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { apostilas, deleteApostila, useSecoes, useSub } from "@/lib/apostila/store";
import { questoes } from "@/lib/pratica/store";
import { faltamImportar, importarSecao, totalDaSecao } from "@/lib/pratica/importar";
import { faltamCartoes, importarCartoes, totalCartoesDaSecao } from "@/lib/flashcards/importar";
import { cartoes } from "@/lib/flashcards/store";
import { GABARITO_ID, ordemLeitura, progresso } from "@/lib/apostila/plan";
import { iniciar, incorporar, regerar, useGeracao } from "@/lib/apostila/runner";
import { takeSecaoPendente } from "@/lib/apostila/preselecao";
import { gabaritoMd } from "@/lib/apostila/render-md";
import { apostilaHtml, apostilaMarkdown, nomeArquivo } from "@/lib/apostila/exportar";
import {
  aplicarGrifos,
  buscarNaApostila,
  grifoDaSelecao,
  highlightsDisponiveis,
  limparGrifos,
  marcarBusca,
  rolarAte,
  type GrifoNaTela,
} from "@/lib/apostila/grifos";
import { CORES_GRIFO, type Anotacao, type Apostila, type CorGrifo, type Secao, type VersaoSecao } from "@/lib/apostila/types";
import { foldWithMap } from "@/lib/search";
import { saveFile } from "@/platform/files";
import { nowIso } from "@/lib/data/ids";
import { formatDateTime } from "@/lib/dates";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";

const COR_CLASSE: Record<CorGrifo, string> = {
  amarelo: "bg-[var(--grifo-amarelo)]",
  rosa: "bg-[var(--grifo-rosa)]",
  verde: "bg-[var(--grifo-verde)]",
  azul: "bg-[var(--grifo-azul)]",
};
const COR_NOME: Record<CorGrifo, string> = { amarelo: "Amarelo", rosa: "Rosa", verde: "Verde", azul: "Azul" };

export default function ApostilaPage({ id }: { id: string }) {
  const loaded = apostilas.useLoaded();
  const a = apostilas.useItem(id);
  if (!a) return loaded ? <NotFound what="Apostila" backHref={href("apostilas")} backLabel="Voltar para as Apostilas" /> : <LoadingBlock />;
  return <Leitor a={a} />;
}

type Barra =
  | { modo: "novo"; x: number; y: number; abaixo: boolean; secaoId: string; dados: Pick<Anotacao, "citacao" | "antes" | "depois" | "inicio"> }
  | { modo: "existente"; x: number; y: number; abaixo: boolean; anotacaoId: string };

type Dlg =
  | { tipo: "editar" | "versoes"; secao: Secao }
  | { tipo: "nota"; anotacaoId: string }
  | { tipo: "regerar"; secaoId: string; titulo: string }
  | { tipo: "incorporar" | "exportar" | "renomear" | "excluir" };

function Leitor({ a }: { a: Apostila }) {
  const { secoes, loaded: secoesOk, col: secoesCol } = useSecoes(a.id);
  const anotCol = useSub<Anotacao>(a.id, "anotacoes");
  const versoesCol = useSub<VersaoSecao>(a.id, "versoes");
  const anotacoes = anotCol.useAll();
  questoes.useAll(); // contagem "ainda fora do banco" das seções de questões
  cartoes.useAll(); // e "ainda fora dos baralhos" das de flashcards
  const g = useGeracao();
  const avail = useAiAvailability();
  const d = disciplinas.useItem(a.disciplinaId || undefined);
  const mats = materiais.useAll();
  const itens = useMemo(() => ordemLeitura(a.etapas), [a.etapas]);
  const lista = useMemo(() => [...secoes.values()], [secoes]);
  const gabarito = useMemo(() => (itens.some((i) => i.id === GABARITO_ID) ? gabaritoMd(lista) : ""), [itens, lista]);
  const gerandoEsta = g.apostilaId === a.id;
  const ocupada = g.fase !== "parado";

  const [ocultarComp, setOcultarComp] = useState(false);
  const [notasAbertas, setNotasAbertas] = useState(false);
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [exportMsg, setExportMsg] = useState("");
  const [barra, setBarra] = useState<Barra | null>(null);
  const [perdidos, setPerdidos] = useState<Set<string>>(new Set());
  const [atual, setAtual] = useState<string>("");
  const [subtitulos, setSubtitulos] = useState<{ id: string; texto: string }[]>([]);
  const conteudo = useRef<HTMLDivElement>(null);
  const naTela = useRef<GrifoNaTela[]>([]);
  const [secaoInicial] = useState(() => takeSecaoPendente(a.id));
  useEffect(() => {
    if (!secoesOk || !secaoInicial) return;
    // Depois da rolagem para o topo que toda troca de página faz.
    const t = setTimeout(() => document.getElementById(`secao-${secaoInicial}`)?.scrollIntoView({ block: "start" }), 80);
    return () => clearTimeout(t);
  }, [secoesOk, secaoInicial]);

  // Último acesso (no máximo uma gravação por minuto).
  useEffect(() => {
    const cur = apostilas.get(a.id);
    if (cur && (!cur.ultimoAcesso || Date.now() - Date.parse(cur.ultimoAcesso) > 60_000)) apostilas.update(a.id, { ultimoAcesso: nowIso() });
  }, [a.id]);

  const raizes = useCallback(() => {
    const m = new Map<string, Element>();
    conteudo.current?.querySelectorAll("[data-secao-texto]").forEach((el) => m.set(el.getAttribute("data-secao-texto")!, el));
    return m;
  }, []);

  // Grifos: reaplicados quando o texto ou as anotações mudam.
  useEffect(() => {
    const r = aplicarGrifos(raizes(), anotacoes);
    naTela.current = r.naTela;
    setPerdidos((p) => (p.size === r.perdidos.size && [...p].every((x) => r.perdidos.has(x)) ? p : r.perdidos));
  }, [anotacoes, secoes, gabarito, ocultarComp, raizes]);
  useEffect(() => () => limparGrifos(), []);

  // Seção atual (sumário) e "continuar de onde parou".
  useEffect(() => {
    const els = conteudo.current?.querySelectorAll("[data-secao]");
    if (!els?.length) return;
    const visiveis = new Map<string, number>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.getAttribute("data-secao")!;
          if (e.isIntersecting) visiveis.set(id, e.boundingClientRect.top);
          else visiveis.delete(id);
        }
        const primeiro = [...itens].find((i) => visiveis.has(i.id));
        if (primeiro) setAtual(primeiro.id);
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [itens, secoes]);
  useEffect(() => {
    if (!atual) return;
    const sec = conteudo.current?.querySelector(`[data-secao-texto="${atual}"]`);
    setSubtitulos([...(sec?.querySelectorAll("h3[id], h4[id]") ?? [])].slice(0, 30).map((h) => ({ id: h.id, texto: h.textContent ?? "" })));
    const t = setTimeout(() => {
      const cur = apostilas.get(a.id);
      if (cur && cur.ultimaSecao !== atual && atual !== GABARITO_ID) apostilas.update(a.id, { ultimaSecao: atual });
    }, 4000);
    return () => clearTimeout(t);
  }, [atual, secoes, a.id]);

  // Barra de grifo: aparece ao selecionar um trecho, ou ao tocar num grifo.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const ler = () => {
      const s = window.getSelection();
      if (!s || !s.rangeCount || !conteudo.current) return setBarra(null);
      const r = s.getRangeAt(0);
      if (!conteudo.current.contains(r.commonAncestorContainer)) return setBarra(null);
      const pos = (rect: DOMRect) => {
        const abaixo = rect.top < 130;
        const y = abaixo ? rect.bottom + 8 : rect.top - 8;
        // Dentro da tela mesmo se o trecho estiver parcialmente fora dela.
        return { x: Math.min(window.innerWidth - 150, Math.max(150, rect.left + rect.width / 2)), y: Math.min(window.innerHeight - 56, Math.max(abaixo ? 72 : 120, y)), abaixo };
      };
      if (!s.isCollapsed) {
        const base = r.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? (r.commonAncestorContainer as Element) : r.commonAncestorContainer.parentElement;
        const raiz = base?.closest("[data-secao-texto]");
        const dados = raiz && grifoDaSelecao(raiz, r);
        if (!raiz || !dados) return setBarra(null);
        return setBarra({ modo: "novo", secaoId: raiz.getAttribute("data-secao-texto")!, dados, ...pos(r.getBoundingClientRect()) });
      }
      const hit = naTela.current.find((x) => {
        try {
          return x.range.isPointInRange(r.startContainer, r.startOffset) && x.range.toString().length > 0;
        } catch {
          return false;
        }
      });
      setBarra(hit ? { modo: "existente", anotacaoId: hit.id, ...pos(hit.range.getBoundingClientRect()) } : null);
    };
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(ler, 220);
    };
    const fechar = () => setBarra(null);
    document.addEventListener("selectionchange", onChange);
    window.addEventListener("scroll", fechar, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
      window.removeEventListener("scroll", fechar);
    };
  }, []);

  const grifar = (cor: CorGrifo, comNota = false) => {
    if (barra?.modo !== "novo") return;
    const now = nowIso();
    const id = anotCol.add({ secaoId: barra.secaoId, cor, ...barra.dados, nota: "", criadoEm: now, atualizadoEm: now });
    window.getSelection()?.removeAllRanges();
    setBarra(null);
    if (comNota) setDlg({ tipo: "nota", anotacaoId: id });
  };

  // ---- Busca na apostila ----
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Range[]>([]);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      const rs = buscarNaApostila([...raizes().values()], busca, foldWithMap);
      setAchados(rs);
      setIdx(0);
      marcarBusca(rs, 0);
      if (rs[0]) rolarAte(rs[0]);
    }, 250);
    return () => clearTimeout(t);
  }, [busca, secoes, gabarito, ocultarComp, raizes]);
  const ir = (delta: number) => {
    if (!achados.length) return;
    const n = (idx + delta + achados.length) % achados.length;
    setIdx(n);
    marcarBusca(achados, n);
    rolarAte(achados[n]);
  };

  // ---- Ações ----
  const toggleLista = (campo: "concluidas" | "secoesFavoritas", id: string) => {
    const cur = apostilas.get(a.id);
    if (!cur) return;
    const l = cur[campo];
    apostilas.update(a.id, { [campo]: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] });
  };
  const cols = { secoes: secoesCol, versoes: versoesCol };
  const podeIa = avail !== "indisponivel" && avail !== "negada" && !ocupada;
  const nomesMateriais = a.materialIds.map((id) => mats.find((m) => m.id === id)?.titulo ?? "material removido");

  const exportar = async (tipo: "html" | "md") => {
    setExportMsg("Preparando…");
    const meta = [d ? `Disciplina: ${d.nome}` : "", `Materiais: ${nomesMateriais.join("; ")}`, `Exportada em ${formatDateTime(nowIso())}`].filter(Boolean);
    const conteudoTexto =
      tipo === "md" ? apostilaMarkdown(a, secoes, { disciplina: d?.nome, materiais: nomesMateriais }) : conteudo.current ? apostilaHtml(a, conteudo.current, meta) : "";
    const r = await saveFile(nomeArquivo(a.titulo, tipo), new Blob([conteudoTexto], { type: tipo === "md" ? "text/markdown" : "text/html" }));
    setExportMsg(r.ok ? "Pronto." : r.message);
  };

  const anotOrdenadas = useMemo(() => {
    const ordem = new Map(itens.map((i, k) => [i.id, k]));
    return [...anotacoes].sort((x, y) => (ordem.get(x.secaoId) ?? 999) - (ordem.get(y.secaoId) ?? 999) || x.inicio - y.inicio);
  }, [anotacoes, itens]);
  const tituloDe = (secaoId: string) => itens.find((i) => i.id === secaoId)?.titulo ?? "Seção removida";
  const irPara = (secaoId: string) => document.getElementById(`secao-${secaoId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const p = progresso(a.etapas);
  const anotSel = dlg?.tipo === "nota" ? anotacoes.find((x) => x.id === dlg.anotacaoId) : undefined;
  const barraAnot = barra?.modo === "existente" ? anotacoes.find((x) => x.id === barra.anotacaoId) : undefined;

  const sumario = (
    <nav aria-label="Sumário da apostila">
      <ol className="flex flex-col gap-0.5 text-[13.5px]">
        {itens.map((i) => {
          const s = secoes.get(i.id);
          const pronta = !!s || (i.id === GABARITO_ID && !!gabarito);
          const ativa = atual === i.id;
          return (
            <li key={i.id}>
              <a
                href={`#secao-${i.id}`}
                onClick={(e) => (e.preventDefault(), irPara(i.id))}
                aria-current={ativa ? "true" : undefined}
                className={cn(
                  "flex items-start gap-2 rounded-lg px-2 py-1.5 leading-snug transition hover:bg-surface-2",
                  ativa ? "bg-accent-soft/60 font-medium text-text" : pronta ? "text-text/85" : "text-muted",
                )}
              >
                <span className="mt-0.5 shrink-0">
                  {a.concluidas.includes(i.id) ? (
                    <CheckCircle2 className="size-3.5 text-salvia" aria-label="Estudada" />
                  ) : gerandoEsta && g.etapaId === i.id ? (
                    <Loader2 className="size-3.5 animate-spin text-accent" aria-label="Gerando" />
                  ) : (
                    <span className={cn("block size-3.5 rounded-full border", pronta ? "border-muted/60" : "border-dashed border-muted/40")} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">{s?.titulo || i.titulo}</span>
                {a.secoesFavoritas.includes(i.id) && <Star className="mt-0.5 size-3 shrink-0 fill-current text-bege" aria-label="Favorita" />}
              </a>
              {ativa && subtitulos.length > 0 && (
                <ol className="mb-1 ml-7 flex flex-col border-l border-border">
                  {subtitulos.map((t) => (
                    <li key={t.id}>
                      <a
                        href={`#${t.id}`}
                        onClick={(e) => (e.preventDefault(), document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth", block: "start" }))}
                        className="block truncate py-0.5 pl-3 text-[12.5px] text-muted hover:text-text"
                      >
                        {t.texto}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );

  return (
    <>
      <Breadcrumbs items={[{ label: "Apostilas", href: href("apostilas") }, { label: a.titulo }]} />
      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-medium break-words text-text sm:text-[30px]">{a.titulo}</h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {[d?.nome, `${a.materialIds.length} ${a.materialIds.length === 1 ? "material" : "materiais"}: ${nomesMateriais.join(", ")}`, a.promptVersao ? `prompt de estudo v${a.promptVersao}` : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {p.total > 0 && a.concluidas.length > 0 && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              {a.concluidas.length} de {itens.length} seções estudadas
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1" data-nao-exportar>
          <IconButton label={a.favorito ? "Tirar dos favoritos" : "Favoritar apostila"} aria-pressed={a.favorito} onClick={() => apostilas.update(a.id, { favorito: !a.favorito })}>
            <Star className={cn("size-[18px]", a.favorito && "fill-current text-bege")} aria-hidden />
          </IconButton>
          <IconButton label="Renomear" onClick={() => setDlg({ tipo: "renomear" })}>
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Excluir apostila" tone="danger" disabled={gerandoEsta} onClick={() => setDlg({ tipo: "excluir" })}>
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
          <Button variant="outline" size="sm" onClick={() => setDlg({ tipo: "incorporar" })} disabled={!podeIa}>
            <FilePlus2 className="size-4" aria-hidden /> Incorporar materiais
          </Button>
          <Button variant="outline" size="sm" onClick={() => (setExportMsg(""), setDlg({ tipo: "exportar" }))} disabled={!secoes.size}>
            <Download className="size-4" aria-hidden /> Exportar
          </Button>
        </div>
      </header>

      <GeracaoPainel a={a} />

      {/* Barra de leitura: busca, conteúdo complementar e anotações. */}
      <div className="sticky top-16 z-20 -mx-4 mb-6 flex flex-wrap items-center gap-2 border-b border-border bg-bg/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10" data-nao-exportar>
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="sr-only">Buscar na apostila</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            className={cn(inputClasses, "h-9 pl-9")}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                ir(e.shiftKey ? -1 : 1);
              }
              if (e.key === "Escape") setBusca("");
            }}
            placeholder="Buscar nesta apostila"
          />
        </label>
        {busca.trim().length >= 2 && (
          <span className="flex items-center gap-0.5 text-[12.5px] text-muted tabular-nums" role="status">
            {achados.length ? `${idx + 1} de ${achados.length}` : "Nada encontrado"}
            <IconButton label="Anterior" onClick={() => ir(-1)} disabled={!achados.length} className="size-8">
              <ChevronUp className="size-4" aria-hidden />
            </IconButton>
            <IconButton label="Próximo" onClick={() => ir(1)} disabled={!achados.length} className="size-8">
              <ChevronDown className="size-4" aria-hidden />
            </IconButton>
          </span>
        )}
        <label className="ml-auto flex items-center gap-2 text-[12.5px] text-muted">
          <input type="checkbox" checked={!ocultarComp} onChange={(e) => setOcultarComp(!e.target.checked)} className="accent-[var(--accent)]" />
          Mostrar complementar
        </label>
        <Button size="sm" variant={notasAbertas ? "soft" : "ghost"} onClick={() => setNotasAbertas((x) => !x)} aria-expanded={notasAbertas}>
          <StickyNote className="size-4" aria-hidden /> Anotações {anotacoes.length > 0 && <span className="tabular-nums">({anotacoes.length})</span>}
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="hidden lg:block" data-nao-exportar>
          <div className="sticky top-32 max-h-[calc(100dvh-9rem)] overflow-y-auto pr-1">
            {a.ultimaSecao && secoes.has(a.ultimaSecao) && (
              <button type="button" onClick={() => irPara(a.ultimaSecao)} className="mb-3 flex w-full items-center gap-2 rounded-xl bg-accent-soft/50 px-3 py-2 text-left text-[12.5px] text-text">
                <BookOpenText className="size-4 shrink-0 text-accent" aria-hidden /> Continuar de onde parou
              </button>
            )}
            {sumario}
          </div>
        </aside>

        <div className="min-w-0">
          <details className="mb-6 rounded-2xl border border-border bg-surface px-4 py-2 lg:hidden" data-nao-exportar>
            <summary className="cursor-pointer py-1 text-[14px] font-medium text-text">Sumário</summary>
            <div className="mt-2 pb-2">{sumario}</div>
          </details>

          <p className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted" data-nao-exportar>
            {(Object.keys(CALLOUTS) as (keyof typeof CALLOUTS)[]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className={cn("inline-block size-2.5 rounded-sm border-l-2", CALLOUTS[k].cls)} aria-hidden />
                {k === "COMPLEMENTAR" ? "Complementar (não está nos materiais)" : CALLOUTS[k].label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <Highlighter className="size-3" aria-hidden /> Selecione um trecho para grifar ou anotar
            </span>
          </p>

          {!secoesOk ? (
            <LoadingBlock label="Carregando a apostila…" />
          ) : (
            <div ref={conteudo} className={cn("flex flex-col gap-10", ocultarComp && "ocultar-complementar")}>
              {itens.map((i) => {
                const s = secoes.get(i.id);
                const ehGabarito = i.id === GABARITO_ID;
                return (
                  <SecaoBloco
                    key={i.id}
                    item={i}
                    secao={s}
                    gerandoAgora={gerandoEsta && g.etapaId === i.id}
                    markdownGabarito={ehGabarito ? gabarito : undefined}
                    gabaritoId={`secao-${GABARITO_ID}`}
                    acoes={{
                      estudada: a.concluidas.includes(i.id),
                      favorita: a.secoesFavoritas.includes(i.id),
                      podeRegerar: podeIa,
                      onEstudada: () => toggleLista("concluidas", i.id),
                      onFavorita: () => toggleLista("secoesFavoritas", i.id),
                      onEditar: s && !s.dados ? () => setDlg({ tipo: "editar", secao: s }) : undefined,
                      onHistorico: s ? () => setDlg({ tipo: "versoes", secao: s }) : undefined,
                      onRegerar: s && i.etapa && i.etapa.tipo !== "analise" ? () => setDlg({ tipo: "regerar", secaoId: i.id, titulo: s.titulo }) : undefined,
                      banco: !s?.dados
                        ? undefined
                        : s.dados.tipo === "flashcards"
                          ? { destino: "flashcards", faltam: faltamCartoes(a, s), total: totalCartoesDaSecao(a, s), importar: () => importarCartoes(a, s) }
                          : { destino: "questoes", faltam: faltamImportar(a, s), total: totalDaSecao(a, s), importar: () => importarSecao(a, s) },
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Painel de anotações */}
      {notasAbertas && (
        <aside
          className="fixed inset-y-0 right-0 z-40 flex w-[min(24rem,92vw)] flex-col border-l border-border bg-surface shadow-xl"
          aria-label="Anotações e grifos"
          data-nao-exportar
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-[15px] font-semibold text-text">Anotações e grifos</p>
            <IconButton label="Fechar" onClick={() => setNotasAbertas(false)}>
              <X className="size-4" aria-hidden />
            </IconButton>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {!highlightsDisponiveis() && (
              <p className="mb-3 rounded-xl bg-bege-soft px-3 py-2 text-[12.5px] text-text">Este navegador não mostra os grifos coloridos no texto; eles continuam salvos e listados aqui.</p>
            )}
            {!anotOrdenadas.length ? (
              <p className="text-[13px] text-muted">Selecione um trecho do texto e escolha uma cor para grifar, ou “Anotar” para escrever uma observação.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {anotOrdenadas.map((n) => (
                  <li key={n.id} className="rounded-xl border border-border p-3">
                    <p className="mb-1 text-[11.5px] text-muted">{tituloDe(n.secaoId)}</p>
                    <p className="flex gap-2 text-[13.5px] text-text">
                      <span className={cn("mt-1 inline-block size-2.5 shrink-0 rounded-full", COR_CLASSE[n.cor])} aria-label={`Grifo ${COR_NOME[n.cor]}`} />
                      <span className="line-clamp-3 font-reading">“{n.citacao}”</span>
                    </p>
                    {n.nota && <p className="mt-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[13px] whitespace-pre-line text-text">{n.nota}</p>}
                    {perdidos.has(n.id) && <p className="mt-1 text-[12px] text-bege">Trecho não encontrado no texto atual (a seção mudou).</p>}
                    <div className="mt-1.5 flex gap-1">
                      {!perdidos.has(n.id) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const r = naTela.current.find((x) => x.id === n.id);
                            if (r) rolarAte(r.range);
                            else irPara(n.secaoId);
                          }}
                        >
                          Ir até
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setDlg({ tipo: "nota", anotacaoId: n.id })}>
                        {n.nota ? "Editar nota" : "Anotar"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => anotCol.remove(n.id)}>
                        Remover
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      )}

      {/* Barra flutuante de grifo */}
      {barra && (
        <div
          className="fixed z-50 flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-1 shadow-lg"
          style={{ left: barra.x, top: barra.y, transform: `translate(-50%, ${barra.abaixo ? "0" : "-100%"})` }}
          onMouseDown={(e) => e.preventDefault()}
          data-nao-exportar
          role="toolbar"
          aria-label={barra.modo === "novo" ? "Grifar o trecho" : "Editar o grifo"}
        >
          {CORES_GRIFO.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={barra.modo === "novo" ? `Grifar em ${COR_NOME[c].toLowerCase()}` : `Mudar para ${COR_NOME[c].toLowerCase()}`}
              title={COR_NOME[c]}
              onClick={() => (barra.modo === "novo" ? grifar(c) : (anotCol.update(barra.anotacaoId, { cor: c, atualizadoEm: nowIso() }), setBarra(null)))}
              className={cn("size-7 rounded-full border border-border transition hover:scale-110", COR_CLASSE[c], barraAnot?.cor === c && "ring-2 ring-ring")}
            />
          ))}
          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => (barra.modo === "novo" ? grifar("amarelo", true) : (setDlg({ tipo: "nota", anotacaoId: barra.anotacaoId }), setBarra(null)))}
          >
            <MessageSquareText className="size-4" aria-hidden /> {barra.modo === "existente" && barraAnot?.nota ? "Nota" : "Anotar"}
          </Button>
          {barra.modo === "existente" && (
            <IconButton label="Remover grifo" tone="danger" className="size-8" onClick={() => (anotCol.remove(barra.anotacaoId), setBarra(null))}>
              <Trash2 className="size-4" aria-hidden />
            </IconButton>
          )}
        </div>
      )}

      {dlg?.tipo === "editar" && <EditarSecaoDialog secao={dlg.secao} cols={cols} onClose={() => setDlg(null)} />}
      {dlg?.tipo === "versoes" && <VersoesDialog apostilaId={a.id} secao={dlg.secao} cols={cols} onClose={() => setDlg(null)} />}
      {dlg?.tipo === "nota" && anotSel && (
        <NotaDialog
          inicial={anotSel.nota}
          citacao={anotSel.citacao}
          onSave={(nota) => anotCol.update(anotSel.id, { nota, atualizadoEm: nowIso() })}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg?.tipo === "regerar" && (
        <ConfirmDialog
          title="Gerar esta seção de novo?"
          message={`A IA escreve “${dlg.titulo}” outra vez, sem reaproveitar a resposta anterior. A versão atual fica no histórico da seção. Usa uma chamada do seu limite.`}
          confirmLabel="Gerar de novo"
          onConfirm={() => iniciar(a.id, () => regerar(a.id, [dlg.secaoId]))}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg?.tipo === "incorporar" && (
        <IncorporarDialog disciplinaId={a.disciplinaId} jaIncluidos={a.materialIds} onConfirm={(ids) => iniciar(a.id, () => incorporar(a.id, ids))} onClose={() => setDlg(null)} />
      )}
      {dlg?.tipo === "exportar" && <ExportarDialog msg={exportMsg} onHtml={() => void exportar("html")} onMarkdown={() => void exportar("md")} onClose={() => setDlg(null)} />}
      {dlg?.tipo === "renomear" && <RenomearDialog titulo={a.titulo} onSave={(t) => apostilas.update(a.id, { titulo: t, atualizadoEm: nowIso() })} onClose={() => setDlg(null)} />}
      {dlg?.tipo === "excluir" && (
        <ConfirmDialog
          title="Excluir esta apostila?"
          message="Todas as seções, grifos, anotações e versões dela são apagados. Os materiais da biblioteca não são afetados."
          onConfirm={() => {
            navigate(href("apostilas"));
            void deleteApostila(a.id);
          }}
          onClose={() => setDlg(null)}
        />
      )}
    </>
  );
}

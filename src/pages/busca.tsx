import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Loader2, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { TextInput } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { KindIcon } from "@/components/library/kind-icon";
import { aulas, avaliacoes, disciplinas, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { ASSESSMENT_TYPE_LABELS, PROGRAM_TYPE_LABELS } from "@/lib/academic/types";
import { materiais } from "@/lib/library/store";
import { loadExtractedText } from "@/lib/library/upload";
import { openMaterialAt } from "@/lib/library/open";
import { MATERIAL_KIND_LABELS, type ExtractedText, type Material } from "@/lib/library/types";
import { formatDate } from "@/lib/dates";
import { fold, matchesAll, terms } from "@/lib/text";
import { highlight, snippet, type Segment } from "@/lib/search";
import { href } from "@/lib/router";
import { BookOpenText } from "lucide-react";
import { apostilas, loadSecoes } from "@/lib/apostila/store";
import { abrirApostilaEm } from "@/lib/apostila/preselecao";
import { dadosMd } from "@/lib/apostila/render-md";
import type { Apostila } from "@/lib/apostila/types";
import { TONE_CLASSES } from "@/components/ui/card";
import { CircleHelp, Layers } from "lucide-react";
import { baralhos, cartoes } from "@/lib/flashcards/store";
import { questoes } from "@/lib/pratica/store";
import { resumoTexto } from "@/lib/pratica/navegar";
import { TIPO_QUESTAO_LABEL } from "@/lib/pratica/types";
import { atividades, ligas, projetos } from "@/lib/extra/store";
import { TIPO_ATIVIDADE_LABEL } from "@/lib/extra/types";

/** A última busca continua aqui ao voltar de um resultado. */
let lastQuery = "";

type PageHit = { n: number; segs: Segment[]; rotulo?: string };
type Result = {
  key: string;
  title: string;
  href: string;
  meta: string;
  icon?: ReactNode;
  segs?: Segment[];
  pages?: { label: string; hits: PageHit[]; more: number; open: (n: number) => void };
};
type Group = { label: string; items: Result[] };

const MAX_PER_GROUP = 30;
const MAX_PAGE_HITS = 4;

/** Carrega (uma vez) o texto extraído de todos os arquivos, para buscar dentro deles. */
function useMaterialTexts(active: boolean, list: Material[]) {
  const [texts, setTexts] = useState<Map<string, ExtractedText>>(new Map());
  const [pending, setPending] = useState(0);
  const want = useMemo(() => list.filter((m) => m.textoAssetId && m.textoStatus === "ok"), [list]);
  const requested = useRef(new Set<string>());
  useEffect(() => {
    if (!active) return;
    const todo = want.filter((m) => !requested.current.has(m.textoAssetId));
    if (!todo.length) return;
    let alive = true;
    todo.forEach((m) => requested.current.add(m.textoAssetId));
    setPending((n) => n + todo.length);
    // Três de cada vez, para não travar a página.
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const m = todo[next++];
        const t = await loadExtractedText(m);
        if (t) setTexts((prev) => new Map(prev).set(m.textoAssetId, t));
        else if (alive) requested.current.delete(m.textoAssetId);
        setPending((n) => n - 1);
      }
    };
    void Promise.all([worker(), worker(), worker()]);
    return () => {
      alive = false;
    };
  }, [active, want]);
  return { texts, pending };
}

/** Texto das seções das apostilas (carregado duas de cada vez, só quando há busca). */
type TextoSecao = { id: string; titulo: string; texto: string; dobrado: string };
function useApostilaTexts(active: boolean, list: Apostila[]) {
  const [texts, setTexts] = useState<Map<string, TextoSecao[]>>(new Map());
  const [pending, setPending] = useState(0);
  const requested = useRef(new Map<string, string>());
  useEffect(() => {
    if (!active) return;
    // Recarrega a apostila que mudou desde a última leitura.
    const todo = list.filter((a) => requested.current.get(a.id) !== a.atualizadoEm && a.etapas.some((e) => e.status === "feita"));
    if (!todo.length) return;
    todo.forEach((a) => requested.current.set(a.id, a.atualizadoEm));
    setPending((n) => n + todo.length);
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const a = todo[next++];
        try {
          const secoes = await loadSecoes(a.id);
          const textos = secoes.map((s) => {
            const texto = (s.dados ? dadosMd(s.titulo, s.dados) : s.markdown)
              .replace(/```mermaid[\s\S]*?```/g, " ")
              .replace(/\[!(IMPORTANTE|ATENCAO|DICA|COMPLEMENTAR)\]/g, "")
              .replace(/[#>*|`_-]{1,}/g, " ")
              .replace(/\s+/g, " ");
            return { id: s.id, titulo: s.titulo, texto, dobrado: fold(texto) };
          });
          setTexts((prev) => new Map(prev).set(a.id, textos));
        } catch {
          requested.current.delete(a.id);
        }
        setPending((n) => n - 1);
      }
    };
    void Promise.all([worker(), worker()]);
  }, [active, list]);
  return { texts, pending };
}

/** Texto já dobrado de cada página, guardado para não refazer a cada tecla. */
const foldedPages = new WeakMap<ExtractedText, string[]>();
function pagesOf(t: ExtractedText) {
  let f = foldedPages.get(t);
  if (!f) foldedPages.set(t, (f = t.paginas.map((p) => fold(p.texto))));
  return f;
}

export default function BuscaPage() {
  const [query, setQuery] = useState(lastQuery);
  const ts = useMemo(() => terms(query), [query]);
  const progs = programas.useAll();
  const pers = periodos.useAll();
  const discs = disciplinas.useAll();
  const profs = professores.useAll();
  const units = unidades.useAll();
  const lessons = aulas.useAll();
  const assessments = avaliacoes.useAll();
  const mats = materiais.useAll();
  const { texts, pending: pendingMat } = useMaterialTexts(ts.length > 0, mats);
  const aps = apostilas.useAll();
  const { texts: apTexts, pending: pendingAp } = useApostilaTexts(ts.length > 0, aps);
  const qs = questoes.useAll();
  const decks = baralhos.useAll();
  const cards = cartoes.useAll();
  const ls = ligas.useAll();
  const pjs = projetos.useAll();
  const ats = atividades.useAll();
  const pending = pendingMat + pendingAp;

  useEffect(() => {
    lastQuery = query;
  }, [query]);

  const groups = useMemo((): Group[] => {
    if (!ts.length) return [];
    const discName = new Map(discs.map((d) => [d.id, d.nome]));
    const profName = new Map(profs.map((p) => [p.id, p.nome]));
    const match = (...parts: (string | undefined)[]) => matchesAll(fold(parts.filter(Boolean).join(" \n ")), ts);
    const out: Group[] = [];
    const add = (label: string, items: Result[]) => items.length && out.push({ label, items });

    add(
      "Disciplinas",
      discs
        .filter((d) => match(d.nome, d.codigo, d.descricao, ...d.professorIds.map((id) => profName.get(id))))
        .map((d) => ({
          key: d.id,
          title: d.nome,
          href: href("disciplina", d.id),
          meta: [d.codigo, d.professorIds.map((id) => profName.get(id)).filter(Boolean).join(", "), d.arquivada && "arquivada"].filter(Boolean).join(" · "),
          segs: d.descricao && matchesAll(fold(d.descricao), ts.slice(0, 1)) ? snippet(d.descricao, ts) : undefined,
        })),
    );
    add(
      "Aulas",
      lessons
        .filter((a) => match(a.titulo, a.assuntos, a.anotacoes))
        .map((a) => {
          const unit = units.find((u) => u.id === a.unidadeId);
          const body = [a.assuntos, a.anotacoes].filter(Boolean).join(" — ");
          return {
            key: a.id,
            title: a.titulo,
            href: href("disciplina", a.disciplinaId),
            meta: [discName.get(a.disciplinaId), unit?.nome, a.data && formatDate(a.data)].filter(Boolean).join(" · "),
            segs: body ? snippet(body, ts) : undefined,
          };
        }),
    );
    add(
      "Unidades",
      units
        .filter((u) => match(u.nome, u.descricao))
        .map((u) => ({ key: u.id, title: u.nome, href: href("disciplina", u.disciplinaId), meta: discName.get(u.disciplinaId) ?? "", segs: u.descricao ? snippet(u.descricao, ts) : undefined })),
    );
    add(
      "Avaliações",
      assessments
        .filter((a) => match(a.titulo, a.conteudo, a.observacoes, ASSESSMENT_TYPE_LABELS[a.tipo]))
        .map((a) => {
          const body = [a.conteudo, a.observacoes].filter(Boolean).join(" — ");
          return {
            key: a.id,
            title: a.titulo,
            href: href("disciplina", a.disciplinaId),
            meta: [ASSESSMENT_TYPE_LABELS[a.tipo], discName.get(a.disciplinaId), a.data && formatDate(a.data)].filter(Boolean).join(" · "),
            segs: body ? snippet(body, ts) : undefined,
          };
        }),
    );

    // Materiais: título, descrição, etiquetas, anotação e o texto extraído dos arquivos.
    const matResults: Result[] = [];
    for (const m of mats) {
      const t = m.textoAssetId ? texts.get(m.textoAssetId) : undefined;
      const metaText = fold([m.titulo, m.descricao, m.arquivoNome, m.url, m.etiquetas.join(" "), m.conteudo].join(" \n "));
      const pages = t ? pagesOf(t) : [];
      // Cada palavra precisa aparecer em algum lugar: nos dados ou no texto do arquivo.
      if (!ts.every((w) => metaText.includes(w) || pages.some((p) => p.includes(w)))) continue;
      let hitIdx = pages.flatMap((p, i) => (matchesAll(p, ts) ? [i] : []));
      if (!hitIdx.length) hitIdx = pages.flatMap((p, i) => (ts.some((w) => p.includes(w)) ? [i] : []));
      const own = [m.descricao, m.conteudo].filter(Boolean).join(" — ");
      matResults.push({
        key: m.id,
        title: m.titulo,
        href: href("material", m.id),
        meta: [MATERIAL_KIND_LABELS[m.tipo], m.disciplinaId && discName.get(m.disciplinaId), m.etiquetas.join(", ")].filter(Boolean).join(" · "),
        icon: <KindIcon kind={m.tipo} size="sm" />,
        segs: own && ts.some((w) => fold(own).includes(w)) ? snippet(own, ts) : undefined,
        pages:
          t && hitIdx.length
            ? {
                label: t.rotulo,
                hits: hitIdx.slice(0, MAX_PAGE_HITS).map((i) => ({ n: t.paginas[i].n, segs: snippet(t.paginas[i].texto, ts) })),
                more: Math.max(0, hitIdx.length - MAX_PAGE_HITS),
                open: (n) => (m.tipo === "pdf" ? openMaterialAt(m.id, n) : openMaterialAt(m.id, 1)),
              }
            : undefined,
      });
    }
    add("Materiais", matResults);

    // Apostilas: título, assuntos e o texto de cada seção.
    const apResults: Result[] = [];
    for (const a of aps) {
      const secoes = apTexts.get(a.id) ?? [];
      const metaText = fold([a.titulo, a.orientacao, ...(a.analise?.assuntos.map((s) => s.titulo) ?? [])].join(" \n "));
      if (!ts.every((w) => metaText.includes(w) || secoes.some((s) => s.dobrado.includes(w)))) continue;
      let hits = secoes.filter((s) => matchesAll(s.dobrado, ts));
      if (!hits.length) hits = secoes.filter((s) => ts.some((w) => s.dobrado.includes(w)));
      apResults.push({
        key: a.id,
        title: a.titulo,
        href: href("apostila", a.id),
        meta: ["Apostila", a.disciplinaId && discName.get(a.disciplinaId)].filter(Boolean).join(" · "),
        icon: (
          <span className={`inline-flex size-7 items-center justify-center rounded-lg ${TONE_CLASSES.lilas}`} aria-hidden>
            <BookOpenText className="size-4" />
          </span>
        ),
        pages: hits.length
          ? {
              label: "Seção",
              hits: hits.slice(0, MAX_PAGE_HITS).map((s) => ({ n: secoes.indexOf(s), rotulo: s.titulo, segs: snippet(s.texto, ts) })),
              more: Math.max(0, hits.length - MAX_PAGE_HITS),
              open: (n) => abrirApostilaEm(a.id, secoes[n]?.id ?? ""),
            }
          : undefined,
      });
    }
    add("Apostilas", apResults);

    add(
      "Questões",
      qs
        .filter((q) => match(q.enunciado, q.assunto, q.subassunto, ...q.alternativas, ...q.perguntas, q.comentario, q.respostaModelo))
        .map((q) => {
          const corpo = [q.enunciado, ...q.alternativas, q.comentario, q.respostaModelo].join(" — ");
          return {
            key: q.id,
            title: resumoTexto(q.enunciado, 110),
            href: href("questao", q.id),
            meta: [TIPO_QUESTAO_LABEL[q.tipo], discName.get(q.disciplinaId), q.assunto].filter(Boolean).join(" · "),
            icon: (
              <span className={`inline-flex size-7 items-center justify-center rounded-lg ${TONE_CLASSES.azul}`} aria-hidden>
                <CircleHelp className="size-4" />
              </span>
            ),
            segs: snippet(corpo, ts),
          };
        }),
    );

    const deckDe = new Map(decks.map((b) => [b.id, b]));
    add(
      "Flashcards",
      [
        ...decks
          .filter((b) => match(b.nome, b.descricao))
          .map((b) => ({ key: b.id, title: b.nome, href: href("baralho", b.id), meta: ["Baralho", discName.get(b.disciplinaId)].filter(Boolean).join(" · ") })),
        ...cards
          .filter((c) => match(c.frente, c.verso, c.assunto))
          .map((c) => {
            const b = deckDe.get(c.baralhoId);
            return {
              key: c.id,
              title: resumoTexto(c.frente, 110) || "(cartão com imagem)",
              href: href("baralho", c.baralhoId),
              meta: ["Cartão", b?.nome, c.assunto].filter(Boolean).join(" · "),
              icon: (
                <span className={`inline-flex size-7 items-center justify-center rounded-lg ${TONE_CLASSES.rosa}`} aria-hidden>
                  <Layers className="size-4" />
                </span>
              ),
              segs: snippet(`${c.frente} — ${c.verso}`, ts),
            };
          }),
      ],
    );

    const origemNome = new Map([...ls.map((l) => [`liga:${l.id}`, l.sigla || l.nome] as const), ...pjs.map((p) => [`projeto:${p.id}`, p.titulo] as const)]);
    add(
      "Ligas e iniciação científica",
      [
        ...ls
          .filter((l) => match(l.nome, l.sigla, l.descricao, l.papelOutro))
          .map((l) => ({ key: l.id, title: l.nome, href: href("liga", l.id), meta: ["Liga acadêmica", l.sigla].filter(Boolean).join(" · "), segs: l.descricao ? snippet(l.descricao, ts) : undefined })),
        ...pjs
          .filter((p) => match(p.titulo, p.tema, p.orientador, p.coorientador, p.modalidade, p.objetivo, p.descricao))
          .map((p) => ({
            key: p.id,
            title: p.titulo,
            href: href("projeto", p.id),
            meta: ["Iniciação científica", p.orientador].filter(Boolean).join(" · "),
            segs: p.objetivo || p.descricao ? snippet([p.objetivo, p.descricao].filter(Boolean).join(" — "), ts) : undefined,
          })),
        ...ats
          .filter((a) => origemNome.has(`${a.origem}:${a.origemId}`) && match(a.titulo, a.local, a.descricao))
          .map((a) => ({
            key: a.id,
            title: a.titulo,
            href: href(a.origem, a.origemId),
            meta: [TIPO_ATIVIDADE_LABEL[a.tipo], origemNome.get(`${a.origem}:${a.origemId}`), a.data && formatDate(a.data)].filter(Boolean).join(" · "),
            segs: a.descricao ? snippet(a.descricao, ts) : undefined,
          })),
      ],
    );
    add(
      "Semestres e períodos",
      pers.filter((p) => match(p.nome)).map((p) => ({ key: p.id, title: p.nome, href: href("periodo", p.id), meta: progs.find((g) => g.id === p.programaId)?.nome ?? "" })),
    );
    add(
      "Cursos",
      progs
        .filter((p) => match(p.nome, p.instituicao, p.observacoes))
        .map((p) => ({ key: p.id, title: p.nome, href: href("cursos"), meta: [PROGRAM_TYPE_LABELS[p.tipo], p.instituicao].filter(Boolean).join(" · ") })),
    );
    add(
      "Professores",
      profs
        .filter((p) => match(p.nome, p.contato, p.observacoes))
        .map((p) => ({
          key: p.id,
          title: p.nome,
          href: href("cursos"),
          meta: discs
            .filter((d) => d.professorIds.includes(p.id))
            .map((d) => d.nome)
            .join(", "),
        })),
    );
    return out;
  }, [ts, progs, pers, discs, profs, units, lessons, assessments, mats, texts, aps, apTexts, qs, decks, cards, ls, pjs, ats]);

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <>
      <PageHeader title="Busca" description="Procura em disciplinas, aulas, avaliações, materiais, apostilas, questões, flashcards, ligas, iniciação científica e no texto dos arquivos enviados. Acentos e maiúsculas não fazem diferença." />
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mb-6 max-w-3xl">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <TextInput
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ex.: insuficiência cardíaca"
          aria-label="Buscar na plataforma"
          className="h-12 rounded-2xl pl-12 text-[16px]"
        />
      </form>

      {ts.length > 0 && (
        <p className="mb-4 flex items-center gap-2 text-[13px] text-muted" role="status">
          {total === 0 ? "Nenhum resultado" : `${total} ${total === 1 ? "resultado" : "resultados"}`}
          {pending > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              lendo o texto de {pending} {pending === 1 ? "arquivo ou apostila" : "arquivos e apostilas"}…
            </span>
          )}
        </p>
      )}

      {!ts.length ? (
        <EmptyState
          title="Digite o que procura"
          description="Todas as palavras precisam aparecer no resultado. Arquivos escaneados (sem texto selecionável) só são encontrados pelo título, descrição e etiquetas."
        />
      ) : total === 0 && pending === 0 ? (
        <EmptyState title="Nada encontrado" description="Tente menos palavras, ou outra forma de escrever." />
      ) : (
        <div className="flex max-w-3xl flex-col gap-7">
          {groups.map((g) => (
            <ResultGroup key={g.label} group={g} ts={ts} />
          ))}
        </div>
      )}
    </>
  );
}

function ResultGroup({ group, ts }: { group: Group; ts: string[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? group.items : group.items.slice(0, MAX_PER_GROUP);
  return (
    <section aria-label={group.label}>
      <h2 className="mb-2 text-[13px] font-semibold tracking-wide text-muted">
        {group.label} <span className="font-normal">({group.items.length})</span>
      </h2>
      <ul className="flex flex-col gap-1.5">
        {shown.map((r) => (
          <ResultItem key={r.key} r={r} ts={ts} />
        ))}
      </ul>
      {!all && group.items.length > MAX_PER_GROUP && (
        <button type="button" onClick={() => setAll(true)} className="mt-2 text-[13px] text-accent hover:underline">
          Mostrar todos os {group.items.length}
        </button>
      )}
    </section>
  );
}

function Marked({ segs }: { segs: Segment[] }) {
  return (
    <>
      {segs.map((s, i) =>
        s.hit ? (
          <mark key={i} className="rounded-[3px] bg-accent-soft text-text">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

function ResultItem({ r, ts }: { r: Result; ts: string[] }) {
  return (
    <li className="rounded-2xl border border-border bg-surface px-4 py-3">
      <a href={r.href} className="flex items-start gap-2.5 hover:opacity-90">
        {r.icon && <span className="mt-0.5 shrink-0">{r.icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium break-words text-text">
            <Marked segs={highlight(r.title, ts)} />
          </span>
          {r.meta && <span className="mt-0.5 block text-[12.5px] text-muted">{r.meta}</span>}
          {r.segs && <span className="mt-1.5 block text-[13.5px] leading-relaxed break-words text-text/85"><Marked segs={r.segs} /></span>}
        </span>
      </a>
      {r.pages && (
        <ul className="mt-2 flex flex-col gap-1 border-t border-border pt-2">
          {r.pages.hits.map((h) => (
            <li key={h.n}>
              <button
                type="button"
                onClick={() => r.pages!.open(h.n)}
                className="w-full rounded-lg px-2 py-1.5 text-left text-[13px] leading-relaxed break-words text-text/85 hover:bg-surface-2"
              >
                <span className="mr-1.5 font-medium text-accent">{h.rotulo ?? `${r.pages!.label} ${h.n}`}</span>
                <Marked segs={h.segs} />
              </button>
            </li>
          ))}
          {r.pages.more > 0 && (
            <li className="px-2 text-[12.5px] text-muted">
              e mais {r.pages.more} {r.pages.more === 1 ? "trecho" : "trechos"}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

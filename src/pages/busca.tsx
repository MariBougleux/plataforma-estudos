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

/** A última busca continua aqui ao voltar de um resultado. */
let lastQuery = "";

type PageHit = { n: number; segs: Segment[] };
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
  const { texts, pending } = useMaterialTexts(ts.length > 0, mats);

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
  }, [ts, progs, pers, discs, profs, units, lessons, assessments, mats, texts]);

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <>
      <PageHeader title="Busca" description="Procura em disciplinas, aulas, avaliações, materiais e no texto dos arquivos enviados. Acentos e maiúsculas não fazem diferença." />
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
              lendo o texto de {pending} {pending === 1 ? "arquivo" : "arquivos"}…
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
                <span className="mr-1.5 font-medium text-accent">
                  {r.pages!.label} {h.n}
                </span>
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

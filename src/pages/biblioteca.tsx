import { useEffect, useMemo, useState } from "react";
import { HardDrive, Search, Star, Upload, X } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { ProgressBar } from "@/components/ui/progress";
import { Select, TextInput } from "@/components/ui/field";
import { AddMaterialButtons, UploadDialog } from "@/components/library/add-material";
import { MaterialList } from "@/components/library/material-list";
import { disciplinas } from "@/lib/academic/store";
import { materiais, formatBytes } from "@/lib/library/store";
import { MATERIAL_KINDS, MATERIAL_KIND_LABELS, type MaterialKind } from "@/lib/library/types";
import { getAssets, type AssetsCap } from "@/platform/assets";
import { fold, matchesAll, sortPt, terms } from "@/lib/text";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";

type Order = "recentes" | "titulo" | "acessados";
type Usage = Awaited<ReturnType<AssetsCap["list"]>>["usage"];

export default function BibliotecaPage() {
  const loaded = materiais.useLoaded();
  const all = materiais.useAll();
  const discs = disciplinas.useAll();
  const [q, setQ] = useState("");
  const [disc, setDisc] = useState(""); // "" = todas, "-" = sem disciplina
  const [kind, setKind] = useState<MaterialKind | "">("");
  const [tag, setTag] = useState("");
  const [favs, setFavs] = useState(false);
  const [order, setOrder] = useState<Order>("recentes");
  const [dropped, setDropped] = useState<File[] | null>(null);
  const [dragging, setDragging] = useState(false);

  const tags = useMemo(() => [...new Set(all.flatMap((m) => m.etiquetas))].sort(sortPt), [all]);
  const kindsInUse = useMemo(() => new Set(all.map((m) => m.tipo)), [all]);
  const sortedDiscs = useMemo(() => [...discs].sort((a, b) => sortPt(a.nome, b.nome)), [discs]);

  const filtered = useMemo(() => {
    const ts = terms(q);
    const list = all.filter(
      (m) =>
        (!disc || (disc === "-" ? !m.disciplinaId : m.disciplinaId === disc)) &&
        (!kind || m.tipo === kind) &&
        (!tag || m.etiquetas.includes(tag)) &&
        (!favs || m.favorito) &&
        (!ts.length || matchesAll(fold([m.titulo, m.descricao, m.arquivoNome, m.url, ...m.etiquetas].join(" ")), ts)),
    );
    if (order === "titulo") return [...list].sort((a, b) => sortPt(a.titulo, b.titulo));
    if (order === "acessados") return [...list].sort((a, b) => (b.ultimoAcesso || "").localeCompare(a.ultimoAcesso || ""));
    return list;
  }, [all, q, disc, kind, tag, favs, order]);

  const filtering = !!(q || disc || kind || tag || favs);
  const clear = () => {
    setQ("");
    setDisc("");
    setKind("");
    setTag("");
    setFavs(false);
  };

  // Arrastar arquivos para qualquer lugar da página abre o envio.
  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        if (!hasFiles(e) || dropped) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e) || dropped) return;
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) setDropped(Array.from(e.dataTransfer.files));
      }}
    >
      <PageHeader
        title="Biblioteca"
        description="PDFs, slides, documentos, imagens, vídeos, links e anotações. Você também pode arrastar arquivos para esta página."
        actions={<AddMaterialButtons />}
      />

      <StorageMeter count={all.length} />

      {!loaded ? (
        <LoadingBlock />
      ) : all.length === 0 ? (
        <EmptyState
          title="Sua biblioteca está vazia"
          description={
            <>
              Envie os PDFs e slides das aulas, ou arraste os arquivos para cá. Dá para ligar cada material a uma disciplina e aula agora ou depois. Se ainda
              não cadastrou suas disciplinas, comece por <a href={href("cursos")} className="text-accent underline underline-offset-2">Cursos e disciplinas</a>.
            </>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <TextInput
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filtrar por título, descrição, nome do arquivo ou etiqueta"
                aria-label="Filtrar materiais"
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Disciplina" value={disc} onChange={(e) => setDisc(e.target.value)} className="w-auto min-w-0 flex-1 sm:max-w-60 sm:flex-none">
                <option value="">Todas as disciplinas</option>
                <option value="-">Sem disciplina</option>
                {sortedDiscs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </Select>
              <Select aria-label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as MaterialKind | "")} className="w-auto min-w-0 flex-1 sm:max-w-48 sm:flex-none">
                <option value="">Todos os tipos</option>
                {MATERIAL_KINDS.filter((k) => kindsInUse.has(k)).map((k) => (
                  <option key={k} value={k}>
                    {MATERIAL_KIND_LABELS[k]}
                  </option>
                ))}
              </Select>
              {tags.length > 0 && (
                <Select aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)} className="w-auto min-w-0 flex-1 sm:max-w-48 sm:flex-none">
                  <option value="">Todas as etiquetas</option>
                  {tags.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              )}
              <button
                type="button"
                aria-pressed={favs}
                onClick={() => setFavs((v) => !v)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium",
                  favs ? "border-bege bg-bege-soft text-text" : "border-border text-muted hover:text-text",
                )}
              >
                <Star className={cn("size-3.5", favs && "text-bege")} fill={favs ? "currentColor" : "none"} aria-hidden />
                Favoritos
              </button>
              <Select aria-label="Ordem" value={order} onChange={(e) => setOrder(e.target.value as Order)} className="w-auto sm:ml-auto">
                <option value="recentes">Mais recentes</option>
                <option value="acessados">Abertos recentemente</option>
                <option value="titulo">Título (A–Z)</option>
              </Select>
            </div>
          </div>
          <p className="mb-2.5 flex items-center gap-2 text-[13px] text-muted" role="status">
            {filtering ? `${filtered.length} de ${all.length} materiais` : `${all.length} ${all.length === 1 ? "material" : "materiais"}`}
            {filtering && (
              <button type="button" onClick={clear} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-accent hover:bg-accent-soft">
                <X className="size-3.5" aria-hidden />
                Limpar filtros
              </button>
            )}
          </p>
          <MaterialList items={filtered} emptyText="Nenhum material com esses filtros." />
          {q && (
            <p className="mt-3 text-[13px] text-muted">
              Para procurar dentro do texto dos arquivos, use a{" "}
              <a href={href("busca")} className="text-accent underline underline-offset-2">
                Busca
              </a>
              .
            </p>
          )}
        </>
      )}

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-bg/70 backdrop-blur-[2px]">
          <p className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-accent bg-surface px-6 py-5 text-[15px] font-medium text-text shadow-lg">
            <Upload className="size-5 text-accent" aria-hidden />
            Solte para enviar à Biblioteca
          </p>
        </div>
      )}
      {dropped && <UploadDialog preset={{}} initialFiles={dropped} onClose={() => setDropped(null)} />}
    </div>
  );
}

/** Espaço usado pelos arquivos enviados (dado do próprio claude.ai). */
function StorageMeter({ count }: { count: number }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => {
    let alive = true;
    getAssets()
      .then((a) => a?.list())
      .then((r) => alive && r && setUsage(r.usage))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [count]);
  if (!usage || !usage.maxBytes || !usage.files) return null;
  return (
    <div className="mb-5 flex max-w-md items-center gap-3 text-[12.5px] text-muted">
      <HardDrive className="size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <ProgressBar value={Math.min(1, usage.bytes / usage.maxBytes)} label="Espaço usado pelos arquivos" />
        <p className="mt-1">
          {formatBytes(usage.bytes)} de {formatBytes(usage.maxBytes)} usados
          {usage.maxFiles ? ` · ${usage.files} de ${usage.maxFiles} arquivos` : ""}
        </p>
      </div>
    </div>
  );
}

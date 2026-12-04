import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Select, inputClasses } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingBlock } from "@/components/ui/loading";
import { ApostilaCard } from "@/components/apostila/apostila-card";
import { disciplinas } from "@/lib/academic/store";
import { apostilas } from "@/lib/apostila/store";
import { fold, matchesAll, terms } from "@/lib/text";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";

export default function ApostilasPage() {
  const lista = apostilas.useAll();
  const loaded = apostilas.useLoaded();
  const discs = disciplinas.useAll();
  const [q, setQ] = useState("");
  const [disc, setDisc] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "favoritas" | "prontas" | "andamento">("todas");

  const visiveis = useMemo(() => {
    const ts = terms(q);
    return lista.filter(
      (a) =>
        (!disc || a.disciplinaId === disc) &&
        (filtro === "todas" || (filtro === "favoritas" ? a.favorito : filtro === "prontas" ? a.status === "concluida" : a.status !== "concluida")) &&
        (!ts.length || matchesAll(fold(`${a.titulo} ${a.analise?.assuntos.map((s) => s.titulo).join(" ") ?? ""}`), ts)),
    );
  }, [lista, q, disc, filtro]);

  return (
    <>
      <PageHeader
        title="Apostilas"
        description="Estudos dirigidos gerados a partir dos seus materiais, com grifos, anotações e questões."
        actions={
          <ButtonLink href={href("estudos-ia")}>
            <Sparkles className="size-4" aria-hidden /> Nova apostila
          </ButtonLink>
        }
      />
      {!loaded ? (
        <LoadingBlock />
      ) : lista.length === 0 ? (
        <EmptyState
          title="Nenhuma apostila ainda"
          description="Em Estudos com IA, escolha os materiais da biblioteca e o que gerar. A apostila aparece aqui, parte por parte, enquanto é gerada."
          action={
            <ButtonLink href={href("estudos-ia")} variant="soft" size="sm">
              Gerar a primeira apostila
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Buscar apostilas</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input className={cn(inputClasses, "pl-9")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo título ou assunto" />
            </label>
            <Select aria-label="Disciplina" value={disc} onChange={(e) => setDisc(e.target.value)} className="sm:w-56">
              <option value="">Todas as disciplinas</option>
              {discs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </Select>
            <Select aria-label="Situação" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} className="sm:w-44">
              <option value="todas">Todas</option>
              <option value="favoritas">Favoritas</option>
              <option value="prontas">Prontas</option>
              <option value="andamento">Em andamento</option>
            </Select>
          </div>
          {visiveis.length === 0 ? (
            <EmptyState title="Nenhuma apostila com esse filtro." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visiveis.map((a) => (
                <ApostilaCard key={a.id} a={a} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

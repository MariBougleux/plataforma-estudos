import { BookOpenText, Loader2, Star } from "lucide-react";
import { ProgressBar } from "@/components/ui/progress";
import { disciplinas } from "@/lib/academic/store";
import { progresso } from "@/lib/apostila/plan";
import { useGeracao } from "@/lib/apostila/runner";
import type { Apostila } from "@/lib/apostila/types";
import { formatDateTime } from "@/lib/dates";
import { href } from "@/lib/router";

export const STATUS_LABEL: Record<Apostila["status"], string> = {
  rascunho: "Ainda não começou",
  gerando: "Gerando",
  pausada: "Pausada",
  concluida: "Pronta",
  erro: "Parou com erro",
};

/** Resumo de uma apostila (listas e painel). */
export function ApostilaCard({ a }: { a: Apostila }) {
  const d = disciplinas.useItem(a.disciplinaId || undefined);
  const g = useGeracao();
  const ativa = g.apostilaId === a.id;
  const p = progresso(a.etapas);
  const secoes = a.etapas.filter((e) => e.status === "feita").length;
  const estudadas = a.concluidas.length;
  // "gerando" no banco sem execução nesta aba: outra aba, ou ficou interrompida.
  const status = ativa ? "Gerando nesta aba" : a.status === "gerando" ? "Gerando (ou interrompida)" : STATUS_LABEL[a.status];
  return (
    <a
      href={href("apostila", a.id)}
      className="group flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 transition hover:border-accent/50 hover:shadow-[0_2px_10px_rgba(45,41,53,0.06)]"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-lilas-soft text-lilas">
          {ativa ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <BookOpenText className="size-[18px]" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] leading-snug font-medium text-text group-hover:text-accent">{a.titulo}</p>
          <p className="mt-0.5 truncate text-[12.5px] text-muted">
            {[d?.nome, `${a.materialIds.length} ${a.materialIds.length === 1 ? "material" : "materiais"}`, status].filter(Boolean).join(" · ")}
          </p>
        </div>
        {a.favorito && <Star className="size-4 shrink-0 fill-current text-bege" aria-label="Favorita" />}
      </div>
      {a.status === "concluida" ? (
        <p className="text-[12.5px] text-muted">
          {secoes} seções · {estudadas ? `${estudadas} estudada${estudadas > 1 ? "s" : ""}` : "nenhuma marcada como estudada"}
          {a.ultimoAcesso ? ` · aberta em ${formatDateTime(a.ultimoAcesso)}` : ""}
        </p>
      ) : (
        <ProgressBar value={p.fracao} label={`Etapas concluídas de ${a.titulo}`} />
      )}
    </a>
  );
}

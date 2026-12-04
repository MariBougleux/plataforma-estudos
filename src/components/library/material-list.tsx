import { Star } from "lucide-react";
import { aulas, disciplinas } from "@/lib/academic/store";
import { materiais, formatBytes } from "@/lib/library/store";
import { MATERIAL_KIND_LABELS, type Material } from "@/lib/library/types";
import { formatDate, localDateOf } from "@/lib/dates";
import { href } from "@/lib/router";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { KindIcon } from "./kind-icon";

const TEXT_NOTE: Partial<Record<Material["textoStatus"], string>> = {
  "sem-texto": "sem texto (escaneado?)",
  erro: "texto não extraído",
  pendente: "extraindo texto…",
};

export function MaterialList({ items, emptyText, compact, showLesson }: { items: Material[]; emptyText: string; compact?: boolean; showLesson?: boolean }) {
  const discs = disciplinas.useAll();
  const lessons = aulas.useAll();
  if (!items.length) return compact ? <p className="text-[13px] text-muted">{emptyText}</p> : <EmptyState title={emptyText} />;
  return (
    <ul className={cn("flex flex-col", compact ? "gap-0.5" : "gap-1.5")}>
      {items.map((m) => {
        const d = discs.find((x) => x.id === m.disciplinaId);
        const a = lessons.find((x) => x.id === m.aulaId);
        const meta = [
          MATERIAL_KIND_LABELS[m.tipo],
          !showLesson && d?.nome,
          showLesson && a?.titulo,
          m.paginas ? `${m.paginas} ${m.tipo === "slides" ? "slides" : "pág."}` : "",
          formatBytes(m.tamanho),
          formatDate(localDateOf(m.criadoEm)),
          TEXT_NOTE[m.textoStatus],
        ].filter(Boolean);
        return (
          <li key={m.id} className={cn("flex items-center gap-2", !compact && "rounded-2xl border border-border bg-surface px-3 py-2.5")}>
            <a href={href("material", m.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-0.5 hover:opacity-90">
              <KindIcon kind={m.tipo} size={compact ? "sm" : "md"} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-text">{m.titulo}</span>
                <span className="block truncate text-[12px] text-muted">{meta.join(" · ")}</span>
                {!compact && m.etiquetas.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {m.etiquetas.map((t) => (
                      <span key={t} className="rounded-full bg-surface-2 px-2 py-px text-[11px] text-muted">
                        {t}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </a>
            {!compact && (
              <IconButton
                label={m.favorito ? "Tirar dos favoritos" : "Marcar como favorito"}
                aria-pressed={m.favorito}
                onClick={() => materiais.update(m.id, { favorito: !m.favorito })}
                className={m.favorito ? "text-bege" : ""}
              >
                <Star className="size-4" fill={m.favorito ? "currentColor" : "none"} aria-hidden />
              </IconButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}

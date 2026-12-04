import { cn } from "@/lib/utils";

/** Barra de progresso (0 a 1). Sem valor, mostra o trilho vazio e o texto "sem aulas". */
export function ProgressBar({ value, className, label }: { value: number | null; className?: string; label: string }) {
  const pct = value === null ? 0 : Math.round(value * 100);
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : pct}
      >
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-[12px] text-muted tabular-nums">{value === null ? "—" : `${pct}%`}</span>
    </div>
  );
}

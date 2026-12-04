import { AlertTriangle, Check, CloudOff, Loader2 } from "lucide-react";
import { SYNC_LABEL, type SyncState } from "@/lib/data/sync-status";
import { cn } from "@/lib/utils";

/** Mostra, no topo, se as alterações estão sendo salvas. */
export function SyncIndicator({ status }: { status: SyncState }) {
  const detail = status.kind === "erro" ? status.message : status.kind === "local" ? status.reason : SYNC_LABEL[status.kind];
  const Icon =
    status.kind === "salvo" ? Check : status.kind === "erro" ? AlertTriangle : status.kind === "local" ? CloudOff : Loader2;
  return (
    <span
      role="status"
      title={detail}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12px] whitespace-nowrap",
        status.kind === "erro" || status.kind === "local" ? "text-danger" : "text-muted",
      )}
    >
      <Icon
        className={cn("size-4", (status.kind === "carregando" || status.kind === "salvando") && "animate-spin")}
        aria-hidden
      />
      <span className="sr-only sm:not-sr-only">{SYNC_LABEL[status.kind]}</span>
    </span>
  );
}

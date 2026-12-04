import { CloudOff } from "lucide-react";
import { useSyncStatus } from "@/lib/data/sync-hub";

/** Aviso fixo quando a página não consegue salvar (fora do claude.ai). */
export function StorageBanner() {
  const status = useSyncStatus();
  if (status.kind !== "local") return null;
  return (
    <div className="flex items-start gap-2.5 border-b border-border bg-rosa-soft px-4 py-2.5 text-[13px] leading-relaxed text-text sm:px-6 lg:px-10">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-rosa" aria-hidden />
      <p>
        <strong className="font-semibold">Nada está sendo salvo nesta visualização.</strong> {status.reason}
      </p>
    </div>
  );
}

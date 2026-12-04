import { Loader2 } from "lucide-react";

export function LoadingBlock({ label = "Carregando seus dados…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 py-10 text-[14px] text-muted" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

export function NotFound({ what, backHref, backLabel }: { what: string; backHref: string; backLabel: string }) {
  return (
    <div className="py-10">
      <h1 className="text-[26px] font-medium text-text">{what} não encontrado(a)</h1>
      <p className="mt-2 text-[14px] text-muted">Pode ter sido excluído(a), ou o endereço está incompleto.</p>
      <a href={backHref} className="mt-4 inline-block text-[14px] font-medium text-accent hover:underline">
        {backLabel}
      </a>
    </div>
  );
}

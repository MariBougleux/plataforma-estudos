import { Check, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PhaseBadge } from "@/components/ui/badge";
import type { AreaInfo } from "@/lib/roadmap";

/**
 * Página de uma área ainda não implementada. Diz com clareza que a área
 * não funciona ainda, em que fase passa a funcionar e o que vai ter.
 */
export function PhasePlaceholder({ area }: { area: AreaInfo }) {
  return (
    <>
      <PageHeader eyebrow={<PhaseBadge phase={area.phase} />} title={area.title} description={area.description} />
      <Card className="max-w-2xl">
        <p className="text-sm font-medium text-text">Esta área ainda não está funcionando.</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Ela será implementada na Fase {area.phase} do desenvolvimento. Nada do que aparece aqui é demonstração: quando
          estiver pronta, vai mostrar os seus próprios dados.
        </p>
        <h2 className="mt-6 mb-3 font-sans text-[13px] font-semibold tracking-normal text-text">O que vai ter</h2>
        <ul className="flex flex-col gap-2">
          {area.features.map((f) => (
            <li key={f} className="flex gap-2.5 text-[14px] leading-relaxed text-text">
              <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
              {f}
            </li>
          ))}
        </ul>
        {area.howItWorks && (
          <p className="mt-6 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Como vai funcionar: {area.howItWorks}</span>
          </p>
        )}
      </Card>
    </>
  );
}

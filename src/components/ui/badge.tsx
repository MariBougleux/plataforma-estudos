import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TONE_CLASSES, type Tone } from "./card";

export function Badge({ children, tone = "accent", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Indica em que fase do desenvolvimento uma área passa a funcionar. */
export function PhaseBadge({ phase }: { phase: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-muted"
      title={`Esta área passa a funcionar na Fase ${phase} do desenvolvimento`}
    >
      Fase {phase}
    </span>
  );
}

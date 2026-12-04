import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(45,41,53,0.04)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  icon,
  title,
  action,
  tone = "accent",
}: {
  icon?: ReactNode;
  title: string;
  action?: ReactNode;
  tone?: Tone;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icon && (
          <span className={cn("inline-flex size-8 items-center justify-center rounded-xl", TONE_CLASSES[tone])}>
            {icon}
          </span>
        )}
        <h2 className="font-sans text-[15px] font-semibold tracking-normal text-text">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export type Tone = "accent" | "lilas" | "rosa" | "salvia" | "azul" | "bege";

export const TONE_CLASSES: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent",
  lilas: "bg-lilas-soft text-lilas",
  rosa: "bg-rosa-soft text-rosa",
  salvia: "bg-salvia-soft text-salvia",
  azul: "bg-azul-soft text-azul",
  bege: "bg-bege-soft text-bege",
};

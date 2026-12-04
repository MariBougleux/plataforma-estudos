import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Botão só com ícone; o rótulo é lido por leitores de tela e aparece ao passar o mouse. */
export function IconButton({
  label,
  children,
  className,
  tone = "default",
  ...props
}: ComponentProps<"button"> & { label: string; children: ReactNode; tone?: "default" | "danger" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full transition disabled:pointer-events-none disabled:opacity-35",
        tone === "danger" ? "text-muted hover:bg-danger-soft hover:text-danger" : "text-muted hover:bg-surface-2 hover:text-text",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

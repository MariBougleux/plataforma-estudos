import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** Janelas abertas, da mais antiga para a mais nova: Esc fecha só a de cima. */
const stack: string[] = [];

/**
 * Janela sobre a página (o claude.ai bloqueia as caixas do navegador).
 * Fecha com Esc, no X ou clicando fora. Com onSubmit, vira um formulário.
 */
export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  onSubmit,
  size = "md",
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
  size?: "md" | "lg";
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // A função de fechar pode mudar a cada renderização; o efeito usa sempre a mais recente.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    stack.push(titleId);
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== titleId) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Tab" && panel.current) {
        // O foco fica dentro da janela aberta.
        const focaveis = [...panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex='-1'])")].filter(
          (el) => el.offsetParent !== null,
        );
        if (!focaveis.length) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        const atual = document.activeElement;
        const dentro = panel.current.contains(atual);
        if (e.shiftKey && (atual === primeiro || !dentro)) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && (atual === ultimo || !dentro)) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Foco no primeiro campo (ou no painel).
    requestAnimationFrame(() => {
      const first = panel.current?.querySelector<HTMLElement>("[data-autofocus], input, select, textarea");
      (first ?? panel.current)?.focus();
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      const i = stack.lastIndexOf(titleId);
      if (i >= 0) stack.splice(i, 1);
      if (stack.length === 0) document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, [open, titleId]);

  if (!open) return null;

  const body = (
    <>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-[19px] font-medium text-text">
            {title}
          </h2>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
          aria-label="Fechar"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3.5">{footer}</div>}
    </>
  );

  const panelClass = cn(
    "relative flex max-h-[min(88dvh,820px)] w-full flex-col rounded-[var(--radius-card)] border border-border bg-surface shadow-xl outline-none",
    size === "lg" ? "max-w-3xl" : "max-w-xl",
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button type="button" aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-text/30 backdrop-blur-[2px]" onClick={onClose} />
      {onSubmit ? (
        <form
          ref={panel as React.RefObject<HTMLFormElement & HTMLDivElement>}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={panelClass}
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {body}
        </form>
      ) : (
        <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={panelClass}>
          {body}
        </div>
      )}
    </div>
  );
}

/** Rodapé padrão: Cancelar + Salvar. */
export function DialogActions({ onCancel, submitLabel = "Salvar", disabled }: { onCancel: () => void; submitLabel?: string; disabled?: boolean }) {
  return (
    <>
      <Button variant="ghost" onClick={onCancel}>
        Cancelar
      </Button>
      <Button type="submit" disabled={disabled}>
        {submitLabel}
      </Button>
    </>
  );
}

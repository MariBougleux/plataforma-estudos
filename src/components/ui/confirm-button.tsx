import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";

/**
 * Botão com confirmação na própria página (o claude.ai bloqueia a caixa
 * de confirmação do navegador). Primeiro clique pergunta; segundo confirma.
 */
export function ConfirmButton({
  children,
  question,
  confirmLabel = "Confirmar",
  onConfirm,
  variant = "ghost",
}: {
  children: ReactNode;
  question: string;
  confirmLabel?: string;
  onConfirm: () => void;
  variant?: "ghost" | "outline" | "danger";
}) {
  const [asking, setAsking] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) confirmRef.current?.focus();
  }, [asking]);

  if (!asking)
    return (
      <Button variant={variant} onClick={() => setAsking(true)}>
        {children}
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={question}>
      <span className="text-[13px] text-text">{question}</span>
      <Button ref={confirmRef} variant="danger" size="sm" onClick={() => (setAsking(false), onConfirm())}>
        {confirmLabel}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Cancelar
      </Button>
    </div>
  );
}

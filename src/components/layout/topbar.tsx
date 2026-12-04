import { Menu, Monitor, Moon, Search, Sun, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { updatePreferences, usePreferences } from "@/lib/preferences/store";
import { useSyncStatus } from "@/lib/data/sync-hub";
import type { ThemePref } from "@/lib/preferences/types";
import { href } from "@/lib/router";
import { Brand, SidebarContent } from "./sidebar";
import { SyncIndicator } from "./sync-indicator";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const NEXT_THEME: Record<ThemePref, ThemePref> = { auto: "claro", claro: "escuro", escuro: "auto" };
const THEME_INFO: Record<ThemePref, { label: string; Icon: typeof Sun }> = {
  auto: { label: "Tema: automático (segue o claude.ai)", Icon: Monitor },
  claro: { label: "Tema: claro", Icon: Sun },
  escuro: { label: "Tema: escuro", Icon: Moon },
};

function ThemeButton() {
  const { theme } = usePreferences();
  const { label, Icon } = THEME_INFO[theme];
  return (
    <button
      type="button"
      onClick={() => updatePreferences({ theme: NEXT_THEME[theme] })}
      className="inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
      aria-label={`${label}. Clique para trocar.`}
      title={label}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}

export function Topbar() {
  const [open, setOpen] = useState(false);
  const { userName } = usePreferences();
  const status = useSyncStatus();

  // O menu móvel fecha ao clicar num link (onNavigate) e com a tecla Esc.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-bg/85 px-4 backdrop-blur sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text lg:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 lg:hidden">
          <Brand />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <SyncIndicator status={status} />
          <a
            href={href("busca")}
            className="inline-flex h-9 items-center gap-2 rounded-full px-2.5 text-[13px] text-muted hover:bg-surface-2 hover:text-text sm:px-3"
            aria-label="Buscar"
          >
            <Search className="size-[17px]" aria-hidden />
            <span className="hidden sm:inline">Buscar</span>
          </a>
          <ThemeButton />
          <a
            href={href("configuracoes")}
            className="ml-1 inline-flex size-9 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent"
            aria-label="Perfil e configurações"
          >
            {initials(userName) || <UserRound className="size-[18px]" aria-hidden />}
          </a>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-text/25 backdrop-blur-[2px]"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[284px] max-w-[85vw] border-r border-border bg-surface shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-5 right-3 inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface-2"
              aria-label="Fechar menu"
            >
              <X className="size-5" aria-hidden />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

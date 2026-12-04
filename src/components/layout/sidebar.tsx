import { BRAND_ICON, GUIDE_ITEM, NAV_GROUPS, SETTINGS_ITEM, type NavItem } from "@/lib/navigation";
import { displayPlatformName, usePreferences } from "@/lib/preferences/store";
import { href, sectionOf, useRoute } from "@/lib/router";
import { cn } from "@/lib/utils";

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const active = sectionOf(useRoute()) === item.href;
  const Icon = item.icon;
  return (
    <a
      href={href(item.href)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-[7px] text-[14px] transition",
        active
          ? "bg-accent-soft font-medium text-text"
          : "text-muted hover:bg-surface-2 hover:text-text",
      )}
    >
      <Icon
        className={cn("size-[18px] shrink-0", active ? "text-accent" : "text-muted group-hover:text-text")}
        strokeWidth={1.75}
        aria-hidden
      />
      <span className="truncate">{item.label}</span>
    </a>
  );
}

export function Brand() {
  const platformName = displayPlatformName(usePreferences());
  const Icon = BRAND_ICON;
  return (
    <a href={href("inicio")} className="flex min-w-0 items-center gap-2.5 px-2">
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="truncate font-display text-[19px] font-medium text-text">{platformName}</span>
    </a>
  );
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-5 px-3 py-4">
      <Brand />
      <nav aria-label="Navegação principal" className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-muted/80 uppercase">
              {group.title}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="flex flex-col gap-0.5 border-t border-border pt-3">
        <NavLink item={GUIDE_ITEM} onNavigate={onNavigate} />
        <NavLink item={SETTINGS_ITEM} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 border-r border-border bg-surface lg:block">
      <SidebarContent />
    </aside>
  );
}

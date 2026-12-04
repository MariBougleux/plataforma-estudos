import type { ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { StorageBanner } from "./storage-banner";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <StorageBanner />
        <main id="conteudo" className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

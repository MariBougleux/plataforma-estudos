import { useEffect } from "react";
import { SettingsView } from "@/components/settings/settings-view";
import { PageHeader } from "@/components/ui/page-header";
import { consumePendingSection } from "@/lib/settings-nav";

export default function SettingsPage() {
  useEffect(consumePendingSection, []);
  return (
    <>
      <PageHeader
        title="Configurações"
        description="Perfil, aparência, preferências de estudo e a instrução pedagógica da inteligência artificial."
      />
      <SettingsView />
    </>
  );
}

import { useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PhasePlaceholder } from "@/components/phase-placeholder";
import { ROUTE_TITLES } from "@/lib/navigation";
import { displayPlatformName, usePreferences } from "@/lib/preferences/store";
import { AREAS } from "@/lib/roadmap";
import { useRoute, type Route } from "@/lib/router";
import { disciplinas, periodos } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import DashboardPage from "@/pages/dashboard";
import SettingsPage from "@/pages/settings";
import CursosPage from "@/pages/cursos";
import PeriodoPage from "@/pages/periodo";
import DisciplinaPage from "@/pages/disciplina";
import BibliotecaPage from "@/pages/biblioteca";
import MaterialPage from "@/pages/material";
import BuscaPage from "@/pages/busca";
import EstudosIaPage from "@/pages/estudos-ia";
import ApostilasPage from "@/pages/apostilas";
import ApostilaPage from "@/pages/apostila";
import GuiaPage from "@/pages/guia";
import { apostilas } from "@/lib/apostila/store";

/** Título da aba: nome do item aberto, ou da seção. */
function usePageTitle(route: Route): string | null {
  const per = periodos.useItem(route.page === "periodo" ? route.id : undefined);
  const disc = disciplinas.useItem(route.page === "disciplina" ? route.id : undefined);
  const mat = materiais.useItem(route.page === "material" ? route.id : undefined);
  const ap = apostilas.useItem(route.page === "apostila" ? route.id : undefined);
  if (route.id === undefined) return route.page === "inicio" ? null : ROUTE_TITLES[route.page];
  return (route.page === "periodo" ? per?.nome : route.page === "disciplina" ? disc?.nome : route.page === "material" ? mat?.titulo : ap?.titulo) ?? "";
}

export default function App() {
  const route = useRoute();
  const platformName = displayPlatformName(usePreferences());
  const title = usePageTitle(route);

  useEffect(() => {
    document.title = title ? `${title} · ${platformName}` : platformName;
  }, [title, platformName]);

  // Cada página começa do topo.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  let page;
  switch (route.page) {
    case "inicio":
      page = <DashboardPage />;
      break;
    case "configuracoes":
      page = <SettingsPage />;
      break;
    case "cursos":
      page = <CursosPage />;
      break;
    case "biblioteca":
      page = <BibliotecaPage />;
      break;
    case "busca":
      page = <BuscaPage />;
      break;
    case "periodo":
      page = <PeriodoPage key={route.id} id={route.id} />;
      break;
    case "disciplina":
      page = <DisciplinaPage key={route.id} id={route.id} />;
      break;
    case "material":
      page = <MaterialPage key={route.id} id={route.id} />;
      break;
    case "estudos-ia":
      page = <EstudosIaPage />;
      break;
    case "apostilas":
      page = <ApostilasPage />;
      break;
    case "apostila":
      page = <ApostilaPage key={route.id} id={route.id} />;
      break;
    case "guia":
      page = <GuiaPage />;
      break;
    default:
      page = <PhasePlaceholder area={AREAS[route.page]} />;
  }

  return <AppShell>{page}</AppShell>;
}

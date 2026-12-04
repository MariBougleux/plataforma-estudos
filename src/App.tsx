import { useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { ErroPagina } from "@/components/erro-pagina";
import { ROUTE_TITLES } from "@/lib/navigation";
import { displayPlatformName, usePreferences } from "@/lib/preferences/store";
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
import QuestoesPage from "@/pages/questoes";
import QuestaoPage from "@/pages/questao";
import SimuladosPage from "@/pages/simulados";
import SimuladoPage from "@/pages/simulado";
import CadernoDeErrosPage from "@/pages/caderno-de-erros";
import FlashcardsPage from "@/pages/flashcards";
import BaralhoPage from "@/pages/baralho";
import RevisaoPage from "@/pages/revisao";
import CronogramaPage from "@/pages/cronograma";
import DesempenhoPage from "@/pages/desempenho";
import TutorPage from "@/pages/tutor";
import { LigasPage, LigaPage } from "@/pages/ligas";
import { PesquisaPage, ProjetoPage } from "@/pages/pesquisa";
import { baralhos } from "@/lib/flashcards/store";
import { ligas, projetos } from "@/lib/extra/store";
import { apostilas } from "@/lib/apostila/store";
import { questoes, simulados } from "@/lib/pratica/store";
import { resumoTexto } from "@/lib/pratica/navegar";

/** Título da aba: nome do item aberto, ou da seção. */
function usePageTitle(route: Route): string | null {
  const per = periodos.useItem(route.page === "periodo" ? route.id : undefined);
  const disc = disciplinas.useItem(route.page === "disciplina" ? route.id : undefined);
  const mat = materiais.useItem(route.page === "material" ? route.id : undefined);
  const ap = apostilas.useItem(route.page === "apostila" ? route.id : undefined);
  const q = questoes.useItem(route.page === "questao" ? route.id : undefined);
  const sim = simulados.useItem(route.page === "simulado" ? route.id : undefined);
  const bar = baralhos.useItem(route.page === "baralho" ? route.id : undefined);
  const liga = ligas.useItem(route.page === "liga" ? route.id : undefined);
  const proj = projetos.useItem(route.page === "projeto" ? route.id : undefined);
  if (route.id === undefined) return route.page === "inicio" ? null : ROUTE_TITLES[route.page];
  switch (route.page) {
    case "periodo":
      return per?.nome ?? "";
    case "disciplina":
      return disc?.nome ?? "";
    case "material":
      return mat?.titulo ?? "";
    case "apostila":
      return ap?.titulo ?? "";
    case "questao":
      return q ? `Questão: ${resumoTexto(q.enunciado, 50)}` : "Questão";
    case "simulado":
      return sim?.titulo ?? "Simulado";
    case "baralho":
      return bar?.nome ?? "Baralho";
    case "liga":
      return liga?.nome ?? "Liga";
    case "projeto":
      return proj?.titulo ?? "Iniciação científica";
  }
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
    case "questoes":
      page = <QuestoesPage />;
      break;
    case "questao":
      page = <QuestaoPage key={route.id} id={route.id} />;
      break;
    case "simulados":
      page = <SimuladosPage />;
      break;
    case "simulado":
      page = <SimuladoPage key={route.id} id={route.id} />;
      break;
    case "caderno-de-erros":
      page = <CadernoDeErrosPage />;
      break;
    case "flashcards":
      page = <FlashcardsPage />;
      break;
    case "baralho":
      page = <BaralhoPage key={route.id} id={route.id} />;
      break;
    case "revisao":
      page = <RevisaoPage />;
      break;
    case "cronograma":
      page = <CronogramaPage />;
      break;
    case "desempenho":
      page = <DesempenhoPage />;
      break;
    case "tutor":
      page = <TutorPage />;
      break;
    case "ligas":
      page = <LigasPage />;
      break;
    case "liga":
      page = <LigaPage key={route.id} id={route.id} />;
      break;
    case "pesquisa":
      page = <PesquisaPage />;
      break;
    case "projeto":
      page = <ProjetoPage key={route.id} id={route.id} />;
      break;
    default:
      page = <DashboardPage />;
  }

  return (
    <AppShell>
      <ErroPagina key={route.page + (route.id ?? "")}>{page}</ErroPagina>
    </AppShell>
  );
}

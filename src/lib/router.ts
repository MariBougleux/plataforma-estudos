/**
 * Navegação por âncora: é o único formato de endereço que o claude.ai
 * repassa para a página. Páginas fixas (#inicio, #biblioteca…) e páginas
 * de um item (#disciplina-<id>, #material-<id>, #questao-<id>, #baralho-<id>…).
 */
import { useSyncExternalStore } from "react";
import { DEFAULT_ROUTE, ROUTES, type RouteId } from "./navigation";

export const DETAIL_KINDS = ["periodo", "disciplina", "material", "apostila", "questao", "simulado", "baralho", "liga", "projeto"] as const;
export type DetailKind = (typeof DETAIL_KINDS)[number];

export type Route = { page: RouteId; id?: undefined } | { page: DetailKind; id: string };

/** Seção do menu a que cada página de item pertence. */
const SECTION: Record<DetailKind, RouteId> = {
  periodo: "cursos",
  disciplina: "cursos",
  material: "biblioteca",
  apostila: "apostilas",
  questao: "questoes",
  simulado: "simulados",
  baralho: "flashcards",
  liga: "ligas",
  projeto: "pesquisa",
};

/** Páginas fora do menu, destacadas na seção a que pertencem. */
const PAGE_SECTION: Partial<Record<RouteId, RouteId>> = { revisao: "flashcards" };

const DETAIL_RE = new RegExp(`^(${DETAIL_KINDS.join("|")})-([a-z0-9]{6,40})$`);

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "");
  if ((ROUTES as readonly string[]).includes(h)) return { page: h as RouteId };
  const m = DETAIL_RE.exec(h);
  if (m) return { page: m[1] as DetailKind, id: m[2] };
  return { page: DEFAULT_ROUTE };
}

let cachedHash: string | null = null;
let cachedRoute: Route = { page: DEFAULT_ROUTE };

function read(): Route {
  const h = window.location.hash;
  if (h !== cachedHash) {
    cachedHash = h;
    cachedRoute = parseHash(h);
  }
  return cachedRoute;
}

function subscribe(l: () => void) {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read);
}

export function sectionOf(route: Route): RouteId {
  return route.id ? SECTION[route.page as DetailKind] : (PAGE_SECTION[route.page as RouteId] ?? (route.page as RouteId));
}

export function href(page: RouteId): string;
export function href(page: DetailKind, id: string): string;
export function href(page: RouteId | DetailKind, id?: string) {
  return id ? `#${page}-${id}` : `#${page}`;
}

export function navigate(target: string) {
  window.location.hash = target.replace(/^#/, "");
}

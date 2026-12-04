import {
  BookOpenText,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  FlaskConical,
  GraduationCap,
  House,
  LifeBuoy,
  Layers,
  Library,
  MessagesSquare,
  NotebookPen,
  NotebookText,
  Settings,
  Sparkles,
  Timer,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: RouteId;
  label: string;
  icon: LucideIcon;
  /** Fase do plano em que a área passa a funcionar de verdade. */
  phase: number;
};

export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Geral",
    items: [
      { href: "inicio", label: "Início", icon: House, phase: 1 },
      { href: "cursos", label: "Cursos e disciplinas", icon: GraduationCap, phase: 2 },
      { href: "biblioteca", label: "Biblioteca", icon: Library, phase: 2 },
      { href: "cronograma", label: "Cronograma", icon: CalendarDays, phase: 6 },
    ],
  },
  {
    title: "Estudar",
    items: [
      { href: "estudos-ia", label: "Estudos com IA", icon: Sparkles, phase: 4 },
      { href: "apostilas", label: "Apostilas", icon: BookOpenText, phase: 4 },
      { href: "flashcards", label: "Flashcards", icon: Layers, phase: 6 },
      { href: "tutor", label: "Tutor", icon: MessagesSquare, phase: 7 },
    ],
  },
  {
    title: "Praticar",
    items: [
      { href: "questoes", label: "Banco de questões", icon: CircleHelp, phase: 5 },
      { href: "simulados", label: "Simulados", icon: Timer, phase: 5 },
      { href: "caderno-de-erros", label: "Caderno de erros", icon: NotebookPen, phase: 5 },
      { href: "desempenho", label: "Desempenho", icon: ChartNoAxesCombined, phase: 7 },
    ],
  },
  {
    title: "Extensão e pesquisa",
    items: [
      { href: "ligas", label: "Ligas acadêmicas", icon: UsersRound, phase: 9 },
      { href: "pesquisa", label: "Iniciação científica", icon: FlaskConical, phase: 9 },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  href: "configuracoes",
  label: "Configurações",
  icon: Settings,
  phase: 1,
};

export const GUIDE_ITEM: NavItem = {
  href: "guia",
  label: "Como usar",
  icon: LifeBuoy,
  phase: 1,
};

export const ALL_NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap((g) => g.items),
  GUIDE_ITEM,
  SETTINGS_ITEM,
];

/** Ícone usado como marca da plataforma. */
export const BRAND_ICON = NotebookText;

/** Páginas da plataforma (cada uma é uma âncora: #inicio, #biblioteca…). */
export const ROUTES = [
  "inicio",
  "cursos",
  "biblioteca",
  "busca",
  "cronograma",
  "estudos-ia",
  "apostilas",
  "flashcards",
  "revisao",
  "tutor",
  "questoes",
  "simulados",
  "caderno-de-erros",
  "desempenho",
  "ligas",
  "pesquisa",
  "guia",
  "configuracoes",
] as const;
export type RouteId = (typeof ROUTES)[number];
export const DEFAULT_ROUTE: RouteId = "inicio";

export const ROUTE_TITLES: Record<RouteId, string> = {
  ...(Object.fromEntries(ALL_NAV_ITEMS.map((i) => [i.href, i.label])) as Record<RouteId, string>),
  busca: "Busca",
  revisao: "Revisão de flashcards",
};

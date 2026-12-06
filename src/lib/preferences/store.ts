/**
 * Preferências de aparência e de estudo, salvas no espaço privado da pessoa
 * no banco do artifact (documento data/users/<id>/perfil).
 */
import { createUserDocStore } from "@/lib/data/user-doc";
import { applyAppearance } from "@/lib/theme";
import { onFirstSuccess } from "@/platform/ai";
import { ACCENTS, AI_TASKS, DEFAULT_PREFERENCES, MODEL_TIERS, THEMES, type Accent, type AiTask, type ModelTierPref, type Preferences, type ThemePref } from "./types";

// Cópia local só da aparência, para a página abrir já com as cores certas
// enquanto o banco carrega. Os dados de verdade ficam no banco.
const APPEARANCE_KEY = "plataforma-estudos:aparencia";

export function readCachedAppearance(): { accent: Accent; theme: ThemePref } {
  try {
    const p = sanitizePreferences(JSON.parse(localStorage.getItem(APPEARANCE_KEY) || "{}"));
    return { accent: p.accent, theme: p.theme };
  } catch {
    return { accent: DEFAULT_PREFERENCES.accent, theme: DEFAULT_PREFERENCES.theme };
  }
}

function cacheAppearance(p: Preferences) {
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ accent: p.accent, theme: p.theme }));
  } catch {
    /* armazenamento local indisponível: sem problema */
  }
}

function clampNumber(v: unknown, min: number, max: number, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

export function sanitizePreferences(raw: unknown): Preferences {
  const r = (typeof raw === "object" && raw ? raw : {}) as Partial<Preferences>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    // Vazio é permitido durante a digitação; a marca mostra o nome padrão.
    platformName: typeof r.platformName === "string" ? r.platformName.slice(0, 40) : DEFAULT_PREFERENCES.platformName,
    userName: str(r.userName, 80),
    course: str(r.course, 80),
    institution: str(r.institution, 120),
    semester: str(r.semester, 20),
    graduationYear: /^\d{0,4}$/.test(String(r.graduationYear ?? "")) ? String(r.graduationYear) : "",
    accent: ACCENTS.includes(r.accent as never) ? r.accent! : DEFAULT_PREFERENCES.accent,
    theme: THEMES.includes(r.theme as never) ? r.theme! : DEFAULT_PREFERENCES.theme,
    dailyGoalMinutes: clampNumber(r.dailyGoalMinutes, 0, 900, DEFAULT_PREFERENCES.dailyGoalMinutes),
    studyPeriod: ["manha", "tarde", "noite", "variado"].includes(r.studyPeriod as string)
      ? r.studyPeriod!
      : DEFAULT_PREFERENCES.studyPeriod,
    focusBlockMinutes: clampNumber(r.focusBlockMinutes, 5, 180, DEFAULT_PREFERENCES.focusBlockMinutes),
    aiTiers: Object.fromEntries(
      AI_TASKS.map((t) => {
        const v = (r.aiTiers as Record<string, unknown> | undefined)?.[t];
        return [t, MODEL_TIERS.includes(v as never) ? (v as ModelTierPref) : DEFAULT_PREFERENCES.aiTiers[t]];
      }),
    ) as Record<AiTask, ModelTierPref>,
    iaUsadaEm: str(r.iaUsadaEm, 40),
    flashRetencao: clampNumber(r.flashRetencao, 70, 97, DEFAULT_PREFERENCES.flashRetencao),
    flashNovosPorDia: clampNumber(r.flashNovosPorDia, 0, 500, DEFAULT_PREFERENCES.flashNovosPorDia),
    disponibilidade: DEFAULT_PREFERENCES.disponibilidade.map((d, i) =>
      clampNumber(Array.isArray(r.disponibilidade) ? r.disponibilidade[i] : undefined, 0, 960, d),
    ),
  };
}

export const preferencesStore = createUserDocStore<Preferences>(
  "perfil",
  DEFAULT_PREFERENCES,
  sanitizePreferences,
  (p) => {
    applyAppearance(p.accent, p.theme);
    cacheAppearance(p);
  },
);

export const usePreferences = preferencesStore.useValue;
export const usePreferencesStatus = preferencesStore.useStatus;

export function updatePreferences(patch: Partial<Preferences>) {
  preferencesStore.update(patch);
}

/** Nome exibido da plataforma (o padrão, se o campo estiver vazio). */
export function displayPlatformName(p: Preferences) {
  return p.platformName.trim() || DEFAULT_PREFERENCES.platformName;
}

export function resetPreferences() {
  preferencesStore.replace(DEFAULT_PREFERENCES);
}

/** Nível do modelo configurado para um tipo de tarefa. */
export function tierFor(task: AiTask): ModelTierPref {
  return preferencesStore.get().aiTiers[task];
}

// Marca no perfil quando a IA responde pela primeira vez (passo "Autorizar a IA" do painel).
onFirstSuccess(() => {
  if (!preferencesStore.get().iaUsadaEm) updatePreferences({ iaUsadaEm: new Date().toISOString() });
});

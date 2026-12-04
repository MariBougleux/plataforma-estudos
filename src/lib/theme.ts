/**
 * Tema claro/escuro e cor de destaque.
 *
 * Preferência "auto" segue o claude.ai (atributo data-theme que o visualizador
 * coloca na raiz) e, sem ele, o sistema operacional.
 */
import type { Accent, ThemePref } from "@/lib/preferences/types";

let current: { accent: Accent; theme: ThemePref } = { accent: "lilas", theme: "auto" };
let watching = false;

function viewerPrefersDark() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function render() {
  const root = document.documentElement;
  const dark = current.theme === "escuro" || (current.theme === "auto" && viewerPrefersDark());
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  root.dataset.accent = current.accent;
}

function watch() {
  if (watching) return;
  watching = true;
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", render);
}

export function applyAppearance(accent: Accent, theme: ThemePref) {
  current = { accent, theme };
  watch();
  render();
}

export function isDarkNow() {
  return document.documentElement.classList.contains("dark");
}

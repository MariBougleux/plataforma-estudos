/** Abre Configurações já rolando até uma seção (ex.: "ia"). */
let pending: string | null = null;

export function openSettingsSection(id: string) {
  pending = id;
  if (window.location.hash === "#configuracoes") consumePendingSection();
  else window.location.hash = "configuracoes";
}

export function consumePendingSection() {
  const id = pending;
  pending = null;
  if (id) requestAnimationFrame(() => document.getElementById(`secao-${id}`)?.scrollIntoView({ block: "start" }));
}

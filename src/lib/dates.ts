/** Datas sem horário (AAAA-MM-DD) são sempre lidas como data local, nunca UTC. */
import { todayLocal } from "@/lib/data/ids";

export function parseLocalDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
const full = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short" });

export function formatDate(s: string, style: "curta" | "completa" | "semana" = "completa") {
  const d = parseLocalDate(s);
  if (!d) return "";
  return (style === "curta" ? dayMonth : style === "semana" ? weekday : full).format(d).replace(/\.$/, "");
}

/** Dias até a data (0 = hoje, negativo = passou). */
export function daysUntil(s: string, today = todayLocal()): number | null {
  const d = parseLocalDate(s);
  const t = parseLocalDate(today);
  if (!d || !t) return null;
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

export function relativeDays(n: number | null) {
  if (n === null) return "";
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`;
}

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateTime.format(d);
}

/** Data local (AAAA-MM-DD) de um instante ISO. */
export function localDateOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

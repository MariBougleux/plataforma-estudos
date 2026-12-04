/** Contas com datas locais AAAA-MM-DD (sem fuso: meio-dia evita pulos de horário de verão). */
import { parseLocalDate } from "@/lib/dates";

const p = (n: number) => String(n).padStart(2, "0");
export const paraTexto = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;

function meioDia(s: string): Date {
  const d = parseLocalDate(s) ?? new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}

export function somarDias(s: string, n: number): string {
  const d = meioDia(s);
  d.setDate(d.getDate() + n);
  return paraTexto(d);
}

export function somarMeses(s: string, n: number): string {
  const d = meioDia(s);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return paraTexto(d);
}

/** 0 = domingo … 6 = sábado. */
export const diaDaSemana = (s: string) => meioDia(s).getDay();

export function diasEntre(de: string, ate: string): number {
  return Math.round((meioDia(ate).getTime() - meioDia(de).getTime()) / 86_400_000);
}

/** A semana começa no domingo, como nos calendários brasileiros. */
export const inicioDaSemana = (s: string) => somarDias(s, -diaDaSemana(s));

export const inicioDoMes = (s: string) => s.slice(0, 8) + "01";
export const fimDoMes = (s: string) => somarDias(somarMeses(inicioDoMes(s), 1), -1);

export function listaDeDias(de: string, ate: string): string[] {
  const out: string[] = [];
  for (let d = de, i = 0; d <= ate && i < 800; d = somarDias(d, 1), i++) out.push(d);
  return out;
}

/** Semanas (domingo a sábado) que cobrem o mês inteiro. */
export function gradeDoMes(s: string): string[][] {
  const de = inicioDaSemana(inicioDoMes(s));
  const ate = somarDias(inicioDaSemana(fimDoMes(s)), 6);
  const dias = listaDeDias(de, ate);
  const semanas: string[][] = [];
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
  return semanas;
}

/** "HH:MM" + minutos. */
export function horaMais(hora: string, minutos: number): string {
  const [h, m] = hora.split(":").map(Number);
  const t = (h * 60 + m + minutos) % (24 * 60);
  return `${p(Math.floor(t / 60))}:${p(t % 60)}`;
}

export function duracaoTexto(min: number): string {
  if (min <= 0) return "";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const fmtMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });
const fmtDiaLongo = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });
const fmtDiaCurto = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

export const nomeDoMes = (s: string) => fmtMes.format(meioDia(s));
export const diaPorExtenso = (s: string) => fmtDiaLongo.format(meioDia(s));
export const diaCurto = (s: string) => fmtDiaCurto.format(meioDia(s)).replace(/\./g, "");
export const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

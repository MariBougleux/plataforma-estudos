/**
 * Exporta itens do cronograma num arquivo iCalendar (.ics), que o Google Agenda, o Calendário do iPhone
 * e o Outlook importam. É uma cópia do momento: o que mudar depois na plataforma não muda lá sozinho.
 * Horários sem fuso ("flutuantes"): ficam no fuso da agenda de quem importa.
 * Cada item tem um identificador fixo (UID), para que importar de novo atualize em vez de duplicar
 * nas agendas que respeitam o UID (o Google Agenda respeita).
 */
import { ROTULO_ITEM, type ItemAgenda } from "./types";
import { somarDias } from "./datas";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Quebra linhas em no máximo 75 bytes (RFC 5545), sem partir caracteres. */
function dobrar(linha: string): string {
  const enc = new TextEncoder();
  const partes: string[] = [];
  let atual = "";
  let bytes = 0;
  for (const ch of linha) {
    const b = enc.encode(ch).length;
    if (bytes + b > (partes.length ? 74 : 75)) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += ch;
    bytes += b;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

const dataIcs = (d: string) => d.replace(/-/g, "");
function somarMinutos(data: string, hora: string, min: number): string {
  const [h, m] = hora.split(":").map(Number);
  const total = h * 60 + m + min;
  const dias = Math.floor(total / 1440);
  const resto = total - dias * 1440;
  return `${dataIcs(somarDias(data, dias))}T${String(Math.floor(resto / 60)).padStart(2, "0")}${String(resto % 60).padStart(2, "0")}00`;
}
const carimbo = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Itens que vão para a agenda: tudo o que tem data, menos revisões de flashcards (mudam todo dia). */
export const vaiParaAgenda = (it: ItemAgenda) => it.tipo !== "flashcards";

export function gerarIcs(itens: ItemAgenda[], nomeDe: (it: ItemAgenda) => string, agora = new Date()): string {
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Meus Estudos//Cronograma//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Meus Estudos"];
  for (const it of itens.filter(vaiParaAgenda)) {
    const onde = nomeDe(it);
    const inicio = it.hora
      ? [`DTSTART:${dataIcs(it.data)}T${it.hora.replace(":", "")}00`, `DTEND:${somarMinutos(it.data, it.hora, it.duracao > 0 ? it.duracao : 60)}`]
      : [`DTSTART;VALUE=DATE:${dataIcs(it.data)}`, `DTEND;VALUE=DATE:${dataIcs(somarDias(it.data, 1))}`];
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${it.key.replace(/[^A-Za-z0-9:_-]/g, "")}@meus-estudos`,
      `DTSTAMP:${carimbo(agora)}`,
      ...inicio,
      `SUMMARY:${esc(`${it.titulo}${onde ? ` (${onde})` : ""}`)}`,
      `CATEGORIES:${esc(ROTULO_ITEM[it.tipo])}`,
      ...(it.descricao.trim() ? [`DESCRIPTION:${esc(`${ROTULO_ITEM[it.tipo]}\n${it.descricao.trim()}`.slice(0, 2000))}`] : [`DESCRIPTION:${esc(ROTULO_ITEM[it.tipo])}`]),
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}

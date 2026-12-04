/** Abrir a revisão já com um recorte (baralho, disciplina ou assunto). */
import { href, navigate } from "@/lib/router";
import type { Escopo } from "./fila";

let pendente: Escopo | null = null;

export function revisar(e: Escopo = {}) {
  pendente = e;
  navigate(href("revisao"));
}

export function takeEscopo(): Escopo {
  const e = pendente ?? {};
  pendente = null;
  return e;
}

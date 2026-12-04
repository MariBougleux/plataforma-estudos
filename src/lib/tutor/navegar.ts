/** Abrir o tutor já com uma pergunta pronta (ex.: a partir do caderno de erros). */
import { href, navigate } from "@/lib/router";
import type { ModoTutor } from "./types";

export type PedidoAberto = { disciplinaId: string; modo: ModoTutor; texto: string };
let pendente: PedidoAberto | null = null;

export function perguntarNoTutor(p: PedidoAberto) {
  pendente = p;
  navigate(href("tutor"));
}

export function takePedidoTutor(): PedidoAberto | null {
  const p = pendente;
  pendente = null;
  return p;
}

let conversaPendente = "";
/** Abre o tutor já numa conversa (ex.: criada a partir de um projeto de pesquisa). */
export function abrirConversa(id: string) {
  conversaPendente = id;
  navigate(href("tutor"));
}
export function takeConversaPendente(): string {
  const id = conversaPendente;
  conversaPendente = "";
  return id;
}

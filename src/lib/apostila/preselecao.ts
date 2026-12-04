/** Abre "Estudos com IA" já com materiais escolhidos (ex.: botão na página do material). */
import { href, navigate } from "@/lib/router";

type Pre = { materialIds: string[]; disciplinaId: string };
let pendente: Pre | null = null;

export function novoEstudoCom(pre: Pre) {
  pendente = pre;
  navigate(href("estudos-ia"));
}

export function takePreselecao(): Pre | null {
  const p = pendente;
  pendente = null;
  return p;
}

/** Abre uma apostila já numa seção (ex.: resultado da busca). */
let secaoPendente: { id: string; secaoId: string } | null = null;

export function abrirApostilaEm(id: string, secaoId: string) {
  secaoPendente = { id, secaoId };
  navigate(href("apostila", id));
}

export function takeSecaoPendente(id: string): string {
  const s = secaoPendente?.id === id ? secaoPendente.secaoId : "";
  secaoPendente = null;
  return s;
}

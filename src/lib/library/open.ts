/** Abre um material já numa página (ex.: resultado da busca). */
import { href, navigate } from "@/lib/router";

let pendingPage: { id: string; page: number } | null = null;

export function openMaterialAt(id: string, page: number) {
  pendingPage = { id, page };
  navigate(href("material", id));
}

export function takePendingPage(id: string): number {
  const p = pendingPage?.id === id ? pendingPage.page : 1;
  pendingPage = null;
  return p;
}

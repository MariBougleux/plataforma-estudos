/**
 * Junta tudo o que tem data num só calendário:
 * - compromissos do cronograma (com a repetição semanal expandida);
 * - avaliações das disciplinas (provas, trabalhos, seminários, atividades);
 * - aulas com data (quando há um compromisso "Aula" da mesma disciplina no dia,
 *   o conteúdo da aula entra nele em vez de aparecer duas vezes);
 * - revisões de flashcards marcadas pelo FSRS, de hoje em diante;
 * - atividades das ligas acadêmicas e da iniciação científica que têm data (encontros, etapas e prazos de tarefas).
 */
import { TIPOS_COM_DATA, TIPO_ATIVIDADE_CURTO, type Atividade } from "@/lib/extra/types";
import type { Aula, Avaliacao } from "@/lib/academic/types";
import { todayLocal } from "@/lib/data/ids";
import { contar, previsaoPorDia } from "@/lib/flashcards/fila";
import type { Cartao, DiaRevisao } from "@/lib/flashcards/types";
import { diasEntre, listaDeDias, somarDias } from "./datas";
import type { Evento, ItemAgenda, TipoItem } from "./types";

/** Datas em que um compromisso acontece dentro de [de, ate]. */
export function datasDoEvento(ev: Evento, de: string, ate: string): string[] {
  if (!ev.repetirSemanal) return ev.data >= de && ev.data <= ate ? [ev.data] : [];
  const fim = ev.repetirAte && ev.repetirAte < ate ? ev.repetirAte : ate;
  let d = ev.data;
  if (d < de) d = somarDias(d, Math.ceil(diasEntre(d, de) / 7) * 7);
  const out: string[] = [];
  const pular = new Set(ev.excecoes);
  for (let i = 0; d <= fim && i < 600; d = somarDias(d, 7), i++) if (!pular.has(d)) out.push(d);
  return out;
}

/** Segundos por cartão, pela média real das revisões; 10 s enquanto não houver histórico. */
export function segundosPorCartao(dias: DiaRevisao[]): number {
  const r = dias.reduce((n, d) => n + d.revisados, 0);
  const s = dias.reduce((n, d) => n + d.segundos, 0);
  return r >= 20 ? Math.min(60, Math.max(4, s / r)) : 10;
}

export type Fontes = {
  eventos: Evento[];
  avaliacoes: Avaliacao[];
  aulas: Aula[];
  cartoes: Cartao[];
  diasFlash: DiaRevisao[];
  novosRestantes: number;
  /** Ligas e iniciação científica: atividades com data, com o nome da liga ou do projeto. */
  atividades?: { a: Atividade; contexto: string }[];
};

const ordemTipo: TipoItem[] = ["prova", "seminario", "trabalho", "atividade", "avaliacao", "aula", "simulado", "revisao", "estudo", "flashcards", "liga", "pesquisa", "meta", "prazo", "outro"];

export function ordenarItens(a: ItemAgenda, b: ItemAgenda): number {
  // Dia inteiro primeiro; depois por horário; empate pelo tipo.
  if (a.data !== b.data) return a.data.localeCompare(b.data);
  if (!!a.hora !== !!b.hora) return a.hora ? 1 : -1;
  return a.hora.localeCompare(b.hora) || ordemTipo.indexOf(a.tipo) - ordemTipo.indexOf(b.tipo) || a.titulo.localeCompare(b.titulo, "pt-BR");
}

export function itensDoPeriodo(f: Fontes, de: string, ate: string, hoje = todayLocal()): ItemAgenda[] {
  const out: ItemAgenda[] = [];
  const aulaNoDia = new Map<string, ItemAgenda>();

  for (const ev of f.eventos) {
    for (const data of datasDoEvento(ev, de, ate)) {
      const item: ItemAgenda = {
        key: `e:${ev.id}:${data}`,
        data,
        hora: ev.hora,
        duracao: ev.duracao,
        titulo: ev.titulo,
        tipo: ev.tipo,
        disciplinaId: ev.disciplinaId,
        descricao: ev.descricao,
        concluido: ev.concluidas.includes(data),
        fonte: { tipo: "evento", evento: ev },
      };
      out.push(item);
      if (ev.tipo === "aula" && ev.disciplinaId) aulaNoDia.set(`${ev.disciplinaId}|${data}`, item);
    }
  }

  for (const a of f.avaliacoes) {
    if (!a.data || a.data < de || a.data > ate) continue;
    out.push({
      key: `a:${a.id}`,
      data: a.data,
      hora: a.hora,
      duracao: 0,
      titulo: a.titulo,
      tipo: a.tipo === "outro" ? "avaliacao" : a.tipo,
      disciplinaId: a.disciplinaId,
      descricao: a.conteudo,
      concluido: a.concluida,
      fonte: { tipo: "avaliacao", id: a.id },
    });
  }

  for (const a of f.aulas) {
    if (!a.data || a.data < de || a.data > ate) continue;
    const doDia = aulaNoDia.get(`${a.disciplinaId}|${a.data}`);
    if (doDia) {
      doDia.descricao = [doDia.descricao, `Aula: ${a.titulo}${a.assuntos ? ` — ${a.assuntos}` : ""}`].filter(Boolean).join("\n");
      continue;
    }
    out.push({
      key: `l:${a.id}`,
      data: a.data,
      hora: "",
      duracao: 0,
      titulo: a.titulo,
      tipo: "aula",
      disciplinaId: a.disciplinaId,
      descricao: a.assuntos,
      concluido: a.status === "concluida",
      fonte: { tipo: "aula", id: a.id },
    });
  }

  for (const { a, contexto } of f.atividades ?? []) {
    // Encontros e etapas sempre têm data; tarefas entram quando têm prazo.
    if (!a.data || a.data < de || a.data > ate || !(TIPOS_COM_DATA.includes(a.tipo) || a.tipo === "tarefa")) continue;
    out.push({
      key: `x:${a.id}`,
      data: a.data,
      hora: a.hora,
      duracao: a.duracao,
      titulo: a.tipo === "tarefa" ? `Prazo: ${a.titulo}` : a.titulo,
      tipo: a.origem === "liga" ? "liga" : "pesquisa",
      disciplinaId: "",
      descricao: [TIPO_ATIVIDADE_CURTO[a.tipo], a.local, a.descricao].filter(Boolean).join(" · "),
      concluido: a.concluido,
      contexto,
      fonte: { tipo: "extra", id: a.id, origem: a.origem, origemId: a.origemId },
    });
  }

  // Flashcards: só de hoje em diante (o passado fica no histórico de revisões).
  const inicio = de > hoje ? de : hoje;
  if (inicio <= ate && f.cartoes.length) {
    const dias = listaDeDias(inicio, ate);
    const previsao = previsaoPorDia(f.cartoes, inicio === hoje ? dias : [hoje, ...dias]).slice(inicio === hoje ? 0 : 1);
    const seg = segundosPorCartao(f.diasFlash);
    const deHoje = contar(f.cartoes, f.novosRestantes, hoje);
    dias.forEach((data, i) => {
      const n = data === hoje ? deHoje.paraHoje + deHoje.novosHoje : previsao[i];
      if (!n) return;
      out.push({
        key: `f:${data}`,
        data,
        hora: "",
        duracao: Math.max(5, Math.round((n * seg) / 60)),
        titulo: `${n} ${n === 1 ? "flashcard para revisar" : "flashcards para revisar"}`,
        tipo: "flashcards",
        disciplinaId: "",
        descricao: data === hoje ? "Revisões vencidas e cartões novos do dia." : "Previsão do FSRS: cartões que vencem neste dia.",
        concluido: false,
        fonte: { tipo: "flashcards", quantidade: n },
      });
    });
  }

  return out.sort(ordenarItens);
}

/** Agrupa os itens por data. */
export function porDia(itens: ItemAgenda[]): Map<string, ItemAgenda[]> {
  const m = new Map<string, ItemAgenda[]>();
  for (const it of itens) {
    const l = m.get(it.data);
    if (l) l.push(it);
    else m.set(it.data, [it]);
  }
  return m;
}

/**
 * Planejador de estudos: regras fixas e explicáveis (nenhuma IA, nenhum sorteio).
 *
 * 1. Tempo livre de cada dia = disponibilidade do dia da semana
 *    − estudo já marcado à mão − tempo estimado dos flashcards
 *    (hoje, também o que já foi estudado).
 * 2. Tarefas, cada uma com uma janela de datas e um motivo:
 *    - provas: revisões espaçadas 7, 3 e 1 dia antes, e um simulado 2 dias antes
 *      (se houver ao menos 5 questões da disciplina);
 *    - trabalhos, seminários e atividades: dois blocos de preparo nos 5 dias anteriores;
 *    - aulas já dadas e ainda não estudadas; aulas futuras, logo depois de acontecerem;
 *    - seções de apostila ainda não estudadas (duas por bloco);
 *    - caderno de erros com 3 ou mais pendências numa disciplina;
 *    - assuntos fracos: menos de 60% de acerto com 3 ou mais tentativas.
 * 3. Distribuição: o prazo mais próximo primeiro (depois a prioridade); cada
 *    bloco vai para o dia com espaço mais perto da data ideal, evitando repetir
 *    a mesma disciplina no mesmo dia.
 * 4. O que não couber vira aviso. Nada é gravado sem a pessoa aplicar.
 */
import type { Aula, Avaliacao, Disciplina } from "@/lib/academic/types";
import type { Apostila } from "@/lib/apostila/types";
import { ordemLeitura } from "@/lib/apostila/plan";
import type { ErroCaderno, Historico, Questao } from "@/lib/pratica/types";
import { PESO_RESULTADO } from "@/lib/pratica/registro";
import { diaDaSemana, diasEntre, listaDeDias, somarDias } from "./datas";
import { datasDoEvento } from "./ocorrencias";
import type { Evento, TipoEvento } from "./types";

export const HORIZONTES = [7, 14, 21, 28] as const;
const MIN_BLOCO = 15;
const QUESTOES_PARA_SIMULADO = 5;
const ERROS_PARA_REVISAR = 3;
const TENTATIVAS_MINIMAS = 3;
const ACERTO_FRACO = 0.6;

export type EntradaPlanejador = {
  hoje: string;
  dias: number;
  /** Minutos por dia da semana (domingo a sábado). */
  disponibilidade: number[];
  bloco: number;
  disciplinas: Disciplina[];
  eventos: Evento[];
  avaliacoes: Avaliacao[];
  aulas: Aula[];
  apostilas: Apostila[];
  erros: ErroCaderno[];
  historicos: Historico[];
  questoes: Pick<Questao, "disciplinaId">[];
  /** Minutos de flashcards previstos por dia (mesma ordem dos dias do período). */
  flashcardsPorDia: number[];
  /** Minutos já estudados hoje. */
  estudadoHoje: number;
};

export type Bloco = {
  data: string;
  minutos: number;
  tipo: TipoEvento;
  titulo: string;
  disciplinaId: string;
  descricao: string;
  motivo: string;
};

export type Plano = {
  de: string;
  ate: string;
  blocos: Bloco[];
  avisos: string[];
  /** Tempo livre de cada dia antes do plano. */
  livre: Record<string, number>;
};

type Tarefa = {
  titulo: string;
  tipo: TipoEvento;
  disciplinaId: string;
  descricao: string;
  motivo: string;
  minutos: number;
  /** Janela de datas possíveis. */
  de: string;
  ate: string;
  /** Data ideal (a escolhida, se tiver espaço). */
  alvo: string;
  prioridade: number;
};

const dm = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7);
const TIPOS_ESTUDO: TipoEvento[] = ["estudo", "revisao", "simulado"];

/** Estudo já marcado num dia, sem contar os blocos do planejador ainda não feitos (eles serão refeitos). */
function marcadoNoDia(eventos: Evento[], data: string): number {
  let n = 0;
  for (const ev of eventos) {
    if (!TIPOS_ESTUDO.includes(ev.tipo) || !ev.duracao) continue;
    if (ev.origem === "planejador" && !ev.concluidas.includes(data)) continue;
    if (datasDoEvento(ev, data, data).length) n += ev.duracao;
  }
  return n;
}

/** Blocos futuros do planejador que ainda não foram feitos: são substituídos ao aplicar um plano novo. */
export function blocosSubstituiveis(eventos: Evento[], hoje: string): Evento[] {
  return eventos.filter((e) => e.origem === "planejador" && !e.repetirSemanal && e.data >= hoje && !e.concluidas.includes(e.data));
}

export function planejar(x: EntradaPlanejador): Plano {
  const de = x.hoje;
  const ate = somarDias(de, x.dias - 1);
  const dias = listaDeDias(de, ate);
  const bloco = Math.max(MIN_BLOCO, Math.min(240, Math.round(x.bloco) || 50));
  const nomeDisc = (id: string) => x.disciplinas.find((d) => d.id === id)?.nome ?? "";
  const ativa = (id: string) => !x.disciplinas.find((d) => d.id === id)?.arquivada;
  const comDisc = (t: string, id: string) => (nomeDisc(id) ? `${t} — ${nomeDisc(id)}` : t);

  const livre: Record<string, number> = {};
  dias.forEach((d, i) => {
    let n = (x.disponibilidade[diaDaSemana(d)] ?? 0) - marcadoNoDia(x.eventos, d) - (x.flashcardsPorDia[i] ?? 0);
    if (d === x.hoje) n -= x.estudadoHoje;
    livre[d] = Math.max(0, n);
  });

  const tarefas: Tarefa[] = [];
  const avisos: string[] = [];
  const janela = (a: string, b: string) => ({ de: a < de ? de : a, ate: b > ate ? ate : b });

  // Provas e próximas entregas.
  const provaDaDisc = new Map<string, string>();
  const futuras = x.avaliacoes.filter((a) => !a.concluida && a.data && a.data >= de && ativa(a.disciplinaId)).sort((a, b) => a.data.localeCompare(b.data));
  for (const a of futuras) {
    const faltam = diasEntre(de, a.data);
    if (a.tipo === "prova" && !provaDaDisc.has(a.disciplinaId)) provaDaDisc.set(a.disciplinaId, a.data);
    const conteudo = a.conteudo ? `Conteúdo: ${a.conteudo}` : "";
    if (a.tipo === "prova") {
      const qtd = x.questoes.filter((q) => q.disciplinaId === a.disciplinaId).length;
      const marcos: [number, TipoEvento, string, number][] = [
        [7, "revisao", "1ª revisão", 1],
        [3, "revisao", "2ª revisão", 1],
        [1, "revisao", "Revisão final", 1],
      ];
      if (qtd >= QUESTOES_PARA_SIMULADO) marcos.push([2, "simulado", "Simulado", 1]);
      for (const [antes, tipo, rotulo] of marcos) {
        const alvo = somarDias(a.data, -antes);
        const j = janela(somarDias(alvo, antes === 1 ? 0 : -1), antes === 1 ? alvo : somarDias(alvo, 1));
        if (j.ate < de || j.de > j.ate) continue;
        tarefas.push({
          titulo: comDisc(`${rotulo}: ${a.titulo}`, a.disciplinaId),
          tipo,
          disciplinaId: a.disciplinaId,
          descricao: [tipo === "simulado" ? `Monte um simulado com as questões da disciplina (${qtd} no banco).` : "", conteudo].filter(Boolean).join("\n"),
          motivo: `Prova em ${dm(a.data)} (${faltam === 1 ? "amanhã" : `daqui a ${faltam} dias`}): ${tipo === "simulado" ? "simulado 2 dias antes, para ainda dar tempo de rever os erros" : `revisões espaçadas 7, 3 e 1 dia antes (esta é a de ${antes} ${antes === 1 ? "dia" : "dias"} antes)`}.`,
          minutos: bloco,
          de: j.de,
          ate: j.ate,
          alvo: alvo < de ? de : alvo,
          prioridade: 100,
        });
      }
    } else {
      const j = janela(somarDias(a.data, -5), somarDias(a.data, -1));
      if (j.de > j.ate) continue;
      const rotulo = a.tipo === "seminario" ? "Preparar o seminário" : a.tipo === "trabalho" ? "Fazer o trabalho" : "Fazer a atividade";
      tarefas.push({
        titulo: comDisc(`${rotulo}: ${a.titulo}`, a.disciplinaId),
        tipo: "estudo",
        disciplinaId: a.disciplinaId,
        descricao: conteudo,
        motivo: `Entrega em ${dm(a.data)}: dois blocos de preparo nos dias anteriores.`,
        minutos: bloco * 2,
        de: j.de,
        ate: j.ate,
        alvo: j.de,
        prioridade: 90,
      });
    }
  }
  const prazoDa = (disciplinaId: string) => {
    const p = provaDaDisc.get(disciplinaId);
    return p && p > de ? somarDias(p, -1) : ate;
  };

  // Aulas sem estudo.
  const aulasPend = x.aulas
    .filter((a) => a.data && a.status !== "concluida" && a.data <= ate && ativa(a.disciplinaId))
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(-12);
  for (const a of aulasPend) {
    const passou = a.data < de;
    const j = janela(passou ? de : a.data, passou ? somarDias(de, 3) : somarDias(a.data, 2));
    tarefas.push({
      titulo: comDisc(`Estudar a aula: ${a.titulo}`, a.disciplinaId),
      tipo: "estudo",
      disciplinaId: a.disciplinaId,
      descricao: a.assuntos ? `Assuntos: ${a.assuntos}` : "",
      motivo: passou ? `A aula de ${dm(a.data)} ainda está marcada como "a estudar".` : `Aula em ${dm(a.data)}: estudar no mesmo dia ou logo depois fixa melhor.`,
      minutos: bloco,
      de: j.de,
      ate: j.ate > prazoDa(a.disciplinaId) && prazoDa(a.disciplinaId) >= j.de ? prazoDa(a.disciplinaId) : j.ate,
      alvo: j.de,
      prioridade: 70,
    });
  }

  // Apostilas: seções prontas e não estudadas, duas por bloco.
  for (const ap of x.apostilas) {
    if (ap.disciplinaId && !ativa(ap.disciplinaId)) continue;
    const pend = ordemLeitura(ap.etapas).filter((i) => i.etapa?.status === "feita" && !ap.concluidas.includes(i.id));
    if (!pend.length) continue;
    const prazo = prazoDa(ap.disciplinaId);
    for (let i = 0; i < Math.min(pend.length, 12); i += 2) {
      const par = pend.slice(i, i + 2);
      tarefas.push({
        titulo: `Apostila: ${ap.titulo}`,
        tipo: "estudo",
        disciplinaId: ap.disciplinaId,
        descricao: `Seções: ${par.map((p) => p.titulo).join("; ")}`,
        motivo: `${pend.length} ${pend.length === 1 ? "seção pronta ainda não estudada" : "seções prontas ainda não estudadas"}${prazo < ate ? ` (antes da prova de ${dm(somarDias(prazo, 1))})` : ""}.`,
        minutos: bloco,
        de,
        ate: prazo,
        alvo: de,
        prioridade: prazo < ate ? 65 : 40,
      });
    }
  }

  // Caderno de erros.
  const errosPorDisc = new Map<string, number>();
  for (const e of x.erros) if (e.status === "pendente" && ativa(e.disciplinaId)) errosPorDisc.set(e.disciplinaId, (errosPorDisc.get(e.disciplinaId) ?? 0) + 1);
  for (const [disc, n] of errosPorDisc) {
    if (n < ERROS_PARA_REVISAR) continue;
    tarefas.push({
      titulo: comDisc("Revisar o caderno de erros", disc),
      tipo: "revisao",
      disciplinaId: disc,
      descricao: "Refaça as questões pendentes do caderno de erros.",
      motivo: `${n} erros pendentes ${nomeDisc(disc) ? "nesta disciplina" : "sem disciplina"}.`,
      minutos: Math.min(bloco, Math.max(20, n * 4)),
      de,
      ate: prazoDa(disc),
      alvo: de,
      prioridade: 60,
    });
  }

  // Assuntos fracos.
  const desempenho = new Map<string, { disc: string; assunto: string; n: number; pts: number }>();
  for (const h of x.historicos) {
    if (!h.assunto || !ativa(h.disciplinaId)) continue;
    const k = `${h.disciplinaId}|${h.assunto}`;
    const r = desempenho.get(k) ?? { disc: h.disciplinaId, assunto: h.assunto, n: 0, pts: 0 };
    for (const t of h.tentativas) {
      r.n++;
      r.pts += PESO_RESULTADO[t.resultado];
    }
    desempenho.set(k, r);
  }
  const fracos = [...desempenho.values()]
    .filter((r) => r.n >= TENTATIVAS_MINIMAS && r.pts / r.n < ACERTO_FRACO)
    .sort((a, b) => a.pts / a.n - b.pts / b.n)
    .slice(0, 5);
  for (const r of fracos) {
    const pct = Math.round((r.pts / r.n) * 100);
    tarefas.push({
      titulo: comDisc(`Reforçar: ${r.assunto}`, r.disc),
      tipo: "estudo",
      disciplinaId: r.disc,
      descricao: "Releia a teoria do assunto e refaça questões dele.",
      motivo: `${pct}% de acerto em ${r.n} tentativas.`,
      minutos: bloco,
      de,
      ate: prazoDa(r.disc),
      alvo: de,
      prioridade: 55,
    });
  }

  // Distribuição.
  tarefas.sort((a, b) => a.ate.localeCompare(b.ate) || b.prioridade - a.prioridade || a.alvo.localeCompare(b.alvo));
  const blocos: Bloco[] = [];
  const resto = { ...livre };
  const discNoDia = new Map<string, number>();
  for (const t of tarefas) {
    let falta = t.minutos;
    const candidatos = listaDeDias(t.de, t.ate);
    while (falta >= MIN_BLOCO) {
      const quer = Math.min(bloco, falta);
      let melhor: string | null = null;
      let melhorNota = Infinity;
      for (const d of candidatos) {
        if (resto[d] < Math.min(quer, MIN_BLOCO * 2) && resto[d] < quer) continue;
        const nota = Math.abs(diasEntre(t.alvo, d)) + (t.disciplinaId ? 2 * (discNoDia.get(`${d}|${t.disciplinaId}`) ?? 0) : 0);
        if (nota < melhorNota) {
          melhor = d;
          melhorNota = nota;
        }
      }
      if (!melhor) break;
      const min = Math.min(quer, resto[melhor]);
      resto[melhor] -= min;
      falta -= min;
      discNoDia.set(`${melhor}|${t.disciplinaId}`, (discNoDia.get(`${melhor}|${t.disciplinaId}`) ?? 0) + 1);
      blocos.push({ data: melhor, minutos: min, tipo: t.tipo, titulo: t.titulo, disciplinaId: t.disciplinaId, descricao: t.descricao, motivo: t.motivo });
    }
    if (falta >= MIN_BLOCO) {
      const quando = t.de === t.ate ? `em ${dm(t.de)}` : `entre ${dm(t.de)} e ${dm(t.ate)}`;
      avisos.push(`Não coube: ${t.titulo} (${falta} min ${quando}). Aumente o tempo disponível desses dias ou tire algum compromisso.`);
    }
  }
  blocos.sort((a, b) => a.data.localeCompare(b.data));
  return { de, ate, blocos, avisos, livre };
}

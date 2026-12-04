/**
 * Registro das respostas: histórico da questão e caderno de erros (automático).
 * Toda resposta, avulsa ou em simulado, passa por `registrarTentativa`.
 */
import { nowIso } from "@/lib/data/ids";
import { erros, historicos, limitarTentativas } from "./store";
import { ACERTOS_PARA_DOMINAR, type Historico, type Questao, type Resultado, type Tentativa } from "./types";

export function registrarTentativa(q: Questao, t: Omit<Tentativa, "em"> & { em?: string }) {
  const em = t.em ?? nowIso();
  const tentativa: Tentativa = { ...t, em };
  const h = historicos.get(q.id);
  const tentativas = limitarTentativas([...(h?.tentativas ?? []), tentativa]);
  historicos.add({ disciplinaId: q.disciplinaId, assunto: q.assunto, tipo: q.tipo, tentativas, ultimaEm: em }, q.id);

  const e = erros.get(q.id);
  // Errada ou certa só em parte: entra (ou volta) para o caderno de erros.
  if (t.resultado !== "certa") {
    erros.add(
      {
        disciplinaId: q.disciplinaId,
        assunto: q.assunto,
        criadoEm: e?.criadoEm ?? em,
        ultimaEm: em,
        vezesErrada: (e?.vezesErrada ?? 0) + 1,
        ultimaEscolhida: t.escolhida,
        ultimoTexto: t.texto.slice(0, 3000),
        motivo: e?.motivo ?? "",
        anotacao: e?.anotacao ?? "",
        explicacaoIa: e && t.escolhida >= 0 && e.ultimaEscolhida === t.escolhida ? e.explicacaoIa : "",
        status: "pendente",
        acertosSeguidos: 0,
      },
      q.id,
    );
  } else if (e) {
    const seguidos = e.acertosSeguidos + 1;
    erros.update(q.id, { acertosSeguidos: seguidos, status: seguidos >= ACERTOS_PARA_DOMINAR ? "dominada" : e.status, ultimaEm: em });
  }
}

/** Situação de uma questão para os filtros. */
export type Situacao = "inedita" | "acertada" | "errada";
export function situacao(h: Historico | undefined): Situacao {
  const ultima = h?.tentativas[h.tentativas.length - 1];
  if (!ultima) return "inedita";
  return ultima.resultado === "certa" ? "acertada" : "errada";
}

/** Resultado de uma objetiva a partir da alternativa escolhida (índice original). */
export const resultadoObjetiva = (q: Questao, escolhida: number): Resultado => (escolhida === q.correta ? "certa" : "errada");

/** Peso de cada resultado no percentual de acertos. */
export const PESO_RESULTADO: Record<Resultado, number> = { certa: 1, parcial: 0.5, errada: 0 };

/** Montagem, respostas e resultado dos simulados. */
import { nowIso } from "@/lib/data/ids";
import { historicos, questoes, simulados } from "./store";
import { PESO_RESULTADO, registrarTentativa, resultadoObjetiva, situacao } from "./registro";
import { MODO_SIMULADO_LABEL, type ConfigSimulado, type Questao, type RespostaSimulado, type Resultado, type Simulado } from "./types";

export const CONFIG_PADRAO: ConfigSimulado = {
  disciplinaIds: [],
  assuntos: [],
  tipos: ["objetiva"],
  dificuldades: [],
  filtro: "todas",
  quantidade: 10,
  minutos: 0,
  embaralharQuestoes: true,
  embaralharAlternativas: false,
  modo: "estudo",
};

/** Questões que atendem à configuração (antes de limitar a quantidade). */
export function candidatas(c: ConfigSimulado, todas: Questao[] = questoes.all()): Questao[] {
  return todas.filter((q) => {
    if (c.disciplinaIds.length && !c.disciplinaIds.includes(q.disciplinaId)) return false;
    if (c.assuntos.length && !c.assuntos.includes(q.assunto)) return false;
    if (c.tipos.length && !c.tipos.includes(q.tipo)) return false;
    if (c.dificuldades.length && !c.dificuldades.includes(q.dificuldade)) return false;
    if (c.filtro === "favoritas") return q.favorita;
    if (c.filtro === "ineditas") return situacao(historicos.get(q.id)) === "inedita";
    if (c.filtro === "erradas") return situacao(historicos.get(q.id)) === "errada";
    return true;
  });
}

function embaralhar<T>(lista: T[]): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function tituloPadrao(c: ConfigSimulado, n: number) {
  const data = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  return `${MODO_SIMULADO_LABEL[c.modo].replace("Modo ", "Simulado ")} · ${n} ${n === 1 ? "questão" : "questões"} · ${data}`;
}

/** Cria o simulado a partir das questões dadas (já escolhidas) e devolve o id. */
export function criarComQuestoes(c: ConfigSimulado, lista: Questao[], extra: Partial<Pick<Simulado, "titulo" | "origemId">> = {}): string {
  const ordem = c.embaralharQuestoes ? embaralhar(lista) : [...lista].sort((a, b) => a.assunto.localeCompare(b.assunto) || a.criadoEm.localeCompare(b.criadoEm));
  const escolhidas = ordem.slice(0, c.quantidade);
  const ordemAlternativas: Record<string, number[]> = {};
  for (const q of escolhidas) {
    if (q.tipo !== "objetiva") continue;
    const idx = q.alternativas.map((_, i) => i);
    ordemAlternativas[q.id] = c.embaralharAlternativas ? embaralhar(idx) : idx;
  }
  return simulados.add({
    titulo: extra.titulo || tituloPadrao(c, escolhidas.length),
    config: { ...c, quantidade: escolhidas.length },
    questaoIds: escolhidas.map((q) => q.id),
    ordemAlternativas,
    respostas: {},
    atual: 0,
    status: "andamento",
    segundos: 0,
    tempoEsgotado: false,
    criadoEm: nowIso(),
    finalizadoEm: "",
    resultado: null,
    origemId: extra.origemId ?? "",
  });
}

export const criarSimulado = (c: ConfigSimulado) => criarComQuestoes(c, candidatas(c));

/** Sempre parte da versão mais recente (duas ações seguidas não se sobrescrevem). */
const ultimo = (s: Simulado) => simulados.get(s.id) ?? s;

const vazia = (): RespostaSimulado => ({ escolhida: -1, texto: "", resultado: "", conferida: false, segundos: 0, em: "" });

/** Guarda (ou muda) a resposta de uma questão, sem conferir. */
export function guardarResposta(s: Simulado, qid: string, patch: Partial<RespostaSimulado>) {
  s = ultimo(s);
  const atual = s.respostas[qid] ?? vazia();
  if (atual.conferida) return;
  simulados.update(s.id, { respostas: { ...s.respostas, [qid]: { ...atual, ...patch, em: nowIso() } } });
}

/** Modo estudo: confere a objetiva (mostra a explicação) e registra a tentativa. */
export function conferirObjetiva(s: Simulado, q: Questao) {
  s = ultimo(s);
  const r = s.respostas[q.id] ?? vazia();
  if (r.conferida || r.escolhida < 0) return;
  const resultado = resultadoObjetiva(q, r.escolhida);
  simulados.update(s.id, { respostas: { ...s.respostas, [q.id]: { ...r, resultado, conferida: true } } });
  registrarTentativa(q, { escolhida: r.escolhida, resultado, modo: "estudo", simuladoId: s.id, segundos: r.segundos, texto: "", correcaoIa: "" });
}

/** Modo estudo: mostra a resposta-modelo de uma discursiva/caso (a autoavaliação vem depois). */
export function revelarModelo(s: Simulado, qid: string) {
  s = ultimo(s);
  const r = s.respostas[qid] ?? vazia();
  simulados.update(s.id, { respostas: { ...s.respostas, [qid]: { ...r, conferida: true } } });
}

/** Autoavaliação de discursiva/caso (nos dois modos); registra a tentativa. */
export function autoavaliar(s: Simulado, q: Questao, resultado: Resultado, correcaoIa = "") {
  s = ultimo(s);
  const r = s.respostas[q.id] ?? vazia();
  if (r.resultado) return;
  const respostas = { ...s.respostas, [q.id]: { ...r, resultado, conferida: true } };
  simulados.update(s.id, { respostas, ...(s.status === "finalizado" ? { resultado: calcular({ ...s, respostas }) } : {}) });
  registrarTentativa(q, { escolhida: -1, resultado, modo: s.config.modo, simuladoId: s.id, segundos: r.segundos, texto: r.texto, correcaoIa });
}

/** Contagem do resultado. Discursivas ainda não avaliadas ficam fora da nota até serem avaliadas. */
export function calcular(s: Simulado): NonNullable<Simulado["resultado"]> {
  let certas = 0,
    parciais = 0,
    erradas = 0,
    emBranco = 0,
    pontos = 0,
    avaliadas = 0;
  for (const id of s.questaoIds) {
    const r = s.respostas[id];
    const q = questoes.get(id);
    const respondida = r && (r.escolhida >= 0 || r.texto.trim());
    if (!respondida) {
      emBranco++;
      avaliadas++;
      continue;
    }
    const res: Resultado | "" = q?.tipo === "objetiva" ? resultadoObjetiva(q, r.escolhida) : r.resultado;
    if (!res) continue;
    avaliadas++;
    pontos += PESO_RESULTADO[res];
    if (res === "certa") certas++;
    else if (res === "parcial") parciais++;
    else erradas++;
  }
  return { certas, parciais, erradas, emBranco, nota: avaliadas ? Math.round((pontos / avaliadas) * 1000) / 10 : 0 };
}

/** Finaliza: no modo prova, registra as objetivas respondidas (as escritas são avaliadas no resultado). */
export function finalizar(s: Simulado, opcoes: { tempoEsgotado?: boolean; segundos?: number } = {}) {
  s = ultimo(s);
  if (s.status === "finalizado") return;
  const respostas = { ...s.respostas };
  for (const id of s.questaoIds) {
    const q = questoes.get(id);
    const r = respostas[id];
    if (!q || !r || r.conferida) continue;
    if (q.tipo === "objetiva" && r.escolhida >= 0) {
      const resultado = resultadoObjetiva(q, r.escolhida);
      respostas[id] = { ...r, resultado, conferida: true };
      registrarTentativa(q, { escolhida: r.escolhida, resultado, modo: s.config.modo, simuladoId: s.id, segundos: r.segundos, texto: "", correcaoIa: "" });
    }
  }
  const fim = { ...s, respostas };
  simulados.update(s.id, {
    respostas,
    status: "finalizado",
    finalizadoEm: nowIso(),
    tempoEsgotado: !!opcoes.tempoEsgotado,
    segundos: opcoes.segundos ?? s.segundos,
    resultado: calcular(fim),
  });
}

/** Questões erradas (ou em parte) de um simulado finalizado. */
export function erradasDe(s: Simulado): Questao[] {
  return s.questaoIds
    .filter((id) => {
      const r = s.respostas[id];
      const q = questoes.get(id);
      if (!q || !r) return false;
      const res = q.tipo === "objetiva" ? (r.escolhida >= 0 ? resultadoObjetiva(q, r.escolhida) : "") : r.resultado;
      return res === "errada" || res === "parcial";
    })
    .map((id) => questoes.get(id)!)
    .filter(Boolean);
}

export function refazerErradas(s: Simulado): string | null {
  const lista = erradasDe(s);
  if (!lista.length) return null;
  return criarComQuestoes({ ...s.config, quantidade: lista.length, minutos: 0 }, lista, { titulo: `Refazer as erradas · ${s.titulo}`.slice(0, 160), origemId: s.id });
}

/** Tempo restante (segundos) de um simulado com cronômetro; null sem cronômetro. */
export const restante = (s: Simulado, segundos = s.segundos) => (s.config.minutos ? Math.max(0, s.config.minutos * 60 - segundos) : null);

export function formatarTempo(seg: number) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
}

export function irPara(s: Simulado, i: number) {
  s = ultimo(s);
  if (s.status === "andamento" && i !== s.atual) simulados.update(s.id, { atual: Math.max(0, Math.min(s.questaoIds.length - 1, i)) });
}

/** Soma o tempo passado numa questão (ao sair dela ou ao conferir). */
export function somarTempo(s: Simulado, qid: string, segundos: number) {
  s = ultimo(s);
  const r = s.respostas[qid];
  if (s.status !== "andamento" || !r || r.conferida || segundos <= 0) return;
  simulados.update(s.id, { respostas: { ...s.respostas, [qid]: { ...r, segundos: r.segundos + segundos } } });
}

export function salvarTempo(s: Simulado, segundos: number) {
  s = ultimo(s);
  if (s.status === "andamento" && segundos !== s.segundos) simulados.update(s.id, { segundos });
}

/** Situação de cada questão para a grade de navegação. */
export function estadoQuestao(s: Simulado, q: Questao | undefined): "branco" | "respondida" | "certa" | "parcial" | "errada" {
  const r = q ? s.respostas[q.id] : undefined;
  if (!q || !r || (r.escolhida < 0 && !r.texto.trim())) return "branco";
  const mostrar = s.status === "finalizado" || r.conferida;
  if (!mostrar) return "respondida";
  const res = q.tipo === "objetiva" ? resultadoObjetiva(q, r.escolhida) : r.resultado;
  return res || "respondida";
}

/**
 * Chamada do tutor. A IA do claude.ai recebe um texto por vez (não guarda a
 * conversa), então cada pergunta leva: prompt de estudo, regras da plataforma,
 * materiais escolhidos (e a fonte externa colada), o resumo do desempenho
 * (nos modos que usam), as últimas mensagens da conversa e a pergunta nova.
 */
import { ask, type ModelTier } from "@/platform/ai";
import { montarPrompt } from "@/lib/ai/montar";
import { tierFor } from "@/lib/preferences/store";
import { avaliacoes, disciplinas } from "@/lib/academic/store";
import { apostilas } from "@/lib/apostila/store";
import { carregarFontes, listaMateriais, recortar } from "@/lib/apostila/sources";
import { todayLocal } from "@/lib/data/ids";
import { cartoes, baralhos } from "@/lib/flashcards/store";
import { erros, historicos } from "@/lib/pratica/store";
import { assuntosDificeis, agrupar, cartoesDificeis, errosPendentesPorAssunto, filtroDoPeriodo, pct, progressoApostilas, taxa, tentativas } from "@/lib/desempenho/calculo";
import { resumoTexto } from "@/lib/pratica/navegar";
import { LIMITES_TUTOR, MODO_TUTOR, type Conversa, type ModoTutor } from "./types";

const ORCAMENTO_MATERIAIS = 110_000;
const ORCAMENTO_HISTORICO = 24_000;
const MODOS_COM_DESEMPENHO: ModoTutor[] = ["exercicios", "estrategia", "lacunas"];

/** Resumo do desempenho real dos últimos 90 dias (só números registrados). */
export async function resumoDesempenho(disciplinaId: string): Promise<string> {
  await Promise.all([historicos.whenLoaded(), erros.whenLoaded(), cartoes.whenLoaded(), baralhos.whenLoaded(), apostilas.whenLoaded(), avaliacoes.whenLoaded()]);
  const hoje = todayLocal();
  const f = filtroDoPeriodo("90", hoje, disciplinaId);
  const ts = tentativas(historicos.all(), f);
  const nome = (id: string) => disciplinas.get(id)?.nome ?? "sem disciplina";
  const linhas: string[] = [];
  if (ts.length) {
    const geral = agrupar(ts, () => "g").get("g")!;
    linhas.push(`- Respostas a questões nos últimos 90 dias: ${geral.n}, acerto de ${pct(taxa(geral))}.`);
    if (!disciplinaId)
      for (const [id, p] of agrupar(ts, (t) => t.disciplinaId)) linhas.push(`  - ${nome(id)}: ${pct(taxa(p))} em ${p.n} respostas`);
    const fracos = assuntosDificeis(ts).slice(0, 8);
    if (fracos.length) linhas.push(`- Assuntos com menos de 60% de acerto: ${fracos.map((a) => `${a.assunto} (${pct(a.taxa)} em ${a.placar.n})`).join("; ")}.`);
  } else linhas.push("- Nenhuma questão respondida nos últimos 90 dias.");
  const errs = errosPendentesPorAssunto(erros.all(), disciplinaId).slice(0, 8);
  if (errs.length) linhas.push(`- Erros pendentes no caderno, por assunto: ${errs.map((e) => `${e.assunto} (${e.n})`).join("; ")}.`);
  const dif = cartoesDificeis(cartoes.all(), baralhos.all(), disciplinaId).slice(0, 6);
  if (dif.length) linhas.push(`- Flashcards mais esquecidos: ${dif.map((c) => `"${resumoTexto(c.frente, 80)}" (${c.agenda.lapses}x)`).join("; ")}.`);
  const aps = progressoApostilas(apostilas.all(), disciplinaId).slice(0, 6);
  if (aps.length) linhas.push(`- Apostilas: ${aps.map((a) => `${a.apostila.titulo} (${a.estudadas} de ${a.prontas} seções estudadas)`).join("; ")}.`);
  const provas = avaliacoes
    .all()
    .filter((a) => !a.concluida && a.data >= hoje && (!disciplinaId || a.disciplinaId === disciplinaId))
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(0, 5);
  if (provas.length) linhas.push(`- Próximas avaliações: ${provas.map((a) => `${a.titulo} (${nome(a.disciplinaId)}, ${a.data.split("-").reverse().join("/")})${a.conteudo ? ` — conteúdo: ${a.conteudo.slice(0, 200)}` : ""}`).join("; ")}.`);
  return linhas.join("\n");
}

function historico(c: Conversa): string {
  const out: string[] = [];
  let total = 0;
  for (let i = c.mensagens.length - 1; i >= 0; i--) {
    const m = c.mensagens[i];
    const t = `${m.papel === "estudante" ? "ESTUDANTE" : "TUTOR"}: ${m.texto}`;
    if (total + t.length > ORCAMENTO_HISTORICO) {
      out.unshift(`(${i + 1} mensagens anteriores não incluídas)`);
      break;
    }
    out.unshift(t);
    total += t.length;
  }
  return out.join("\n\n");
}

export type PedidoTutor = { conversa: Conversa; modo: ModoTutor; texto: string };

export async function perguntarAoTutor(p: PedidoTutor, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<{ texto: string; semTexto: string[] }> {
  const c = p.conversa;
  const { fontes, semTexto } = c.materialIds.length ? await carregarFontes(c.materialIds) : { fontes: [], semTexto: [] };
  const externa = c.externaTexto.trim() ? `=== FONTE EXTERNA colada pela estudante: "${c.externaNome.trim() || "fonte externa"}" ===\n${c.externaTexto.trim()}` : "";
  const textoFontes = [fontes.length ? recortar(fontes, ORCAMENTO_MATERIAIS).texto : "", externa].filter(Boolean).join("\n\n");
  const temFontes = !!textoFontes;
  const disc = disciplinas.get(c.disciplinaId)?.nome ?? "";
  const politica =
    c.fontes === "materiais"
      ? `- Fontes: use SOMENTE os materiais${externa ? " e a fonte externa" : ""} acima. Se a resposta não estiver neles, diga claramente "Isso não está nos materiais escolhidos" e sugira que material enviar; não complete com conhecimento geral.`
      : `- Fontes: use primeiro os materiais${externa ? " e a fonte externa" : ""}${temFontes ? "" : " (nenhum foi escolhido)"}; o que vier de conhecimento geral vai num quadro > [!COMPLEMENTAR] com "sem referência verificada — confira na fonte oficial".`;
  const desempenho = MODOS_COM_DESEMPENHO.includes(p.modo) ? await resumoDesempenho(c.disciplinaId) : "";
  const anteriores = historico(c);
  const prompt = await montarPrompt({
    json: false,
    fontes: temFontes ? textoFontes : undefined,
    contexto: [
      "- Você é o TUTOR ACADÊMICO da plataforma: paciente, claro e exigente, como um bom professor do curso da estudante (veja o perfil). Fale diretamente com a estudante.",
      disc ? `- Disciplina: ${disc}` : "",
      fontes.length ? `- Materiais:\n${listaMateriais(fontes)}` : "",
      externa ? `- A fonte externa foi colada pela estudante; cite-a como [fonte: ${c.externaNome.trim() || "fonte externa"}].` : "",
      politica,
      desempenho ? `- Desempenho registrado na plataforma (dados reais):\n${desempenho}` : "",
      anteriores ? `- Conversa até aqui:\n${anteriores}` : "",
    ],
    tarefa: `Modo: ${MODO_TUTOR[p.modo].rotulo}. ${MODO_TUTOR[p.modo].instrucao}
Responda em Markdown, sem introdução e sem repetir a pergunta.

MENSAGEM DA ESTUDANTE:
${p.texto.slice(0, LIMITES_TUTOR.pergunta)}`,
  });
  const r = await ask(prompt, { tier: tierFor("tutor") as ModelTier, signal: o.signal, onText: o.onText, cache: false });
  return { texto: r.text.trim().slice(0, LIMITES_TUTOR.resposta), semTexto: semTexto.map((m) => m.titulo) };
}

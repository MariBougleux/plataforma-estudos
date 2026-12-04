/**
 * Texto em Markdown das seções geradas como dados (questões, casos, flashcards,
 * análise) — usado na busca, na exportação e quando a seção é editada à mão.
 */
import type { Analise, DadosSecao, Secao } from "./types";

const LETRAS = ["A", "B", "C", "D"] as const;
const DIFICULDADE = { facil: "fácil", media: "média", dificil: "difícil" } as const;

export function analiseMd(a: Analise, nomes: Map<string, string>): string {
  const nome = (id: string) => nomes.get(id) ?? "material removido";
  const linhas = ["## Análise dos materiais", "", a.visaoGeral, "", "### Assuntos identificados", "", "| # | Assunto | Prioridade | Onde está nos materiais |", "|---|---|---|---|"];
  a.assuntos.forEach((s, i) => {
    const onde = s.fontes.map((f) => `${nome(f.materialId)}${f.paginas.length ? `: ${faixas(f.paginas)}` : ""}`).join("; ") || "—";
    linhas.push(`| ${i + 1} | **${s.titulo}**${s.descricao ? ` — ${s.descricao}` : ""} | ${s.prioridade === "alta" ? "Alta" : s.prioridade === "baixa" ? "Baixa" : "Média"} | ${onde} |`.replace(/\n/g, " "));
  });
  const obs = a.materiais.filter((m) => m.observacao || m.legibilidade !== "boa");
  if (obs.length) {
    linhas.push("", "### Leitura dos materiais", "");
    for (const m of obs) linhas.push(`- **${nome(m.materialId)}** — legibilidade ${m.legibilidade}${m.observacao ? `: ${m.observacao}` : ""}`);
  }
  return linhas.join("\n");
}

/** [1,2,3,5,7,8] → "p. 1–3, 5, 7–8". */
export function faixas(ns: number[]): string {
  const s = [...new Set(ns)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `${s[i]}–${s[j]}` : `${s[i]}`);
    i = j;
  }
  return out.length ? `p. ${out.join(", ")}` : "";
}

export function dadosMd(titulo: string, d: DadosSecao): string {
  const l: string[] = [`## ${titulo}`, ""];
  switch (d.tipo) {
    case "objetivas":
      d.questoes.forEach((q, i) => {
        l.push(`**${d.inicio + i}.** ${q.enunciado}`, "");
        for (const k of LETRAS) l.push(`- **${k})** ${q.alternativas[k]}`);
        l.push("");
      });
      break;
    case "discursivas":
      d.questoes.forEach((q, i) => l.push(`**${i + 1}.** ${q.enunciado}`, ""));
      break;
    case "casos-avaliativos":
      d.casos.forEach((c, i) => {
        l.push(`### Caso ${i + 1}${c.titulo ? ` — ${c.titulo}` : ""}`, "", c.apresentacao, "", "**Perguntas**", "");
        c.perguntas.forEach((p, j) => l.push(`${j + 1}. ${p}`));
        l.push("");
      });
      break;
    case "flashcards":
      d.cartoes.forEach((c) => l.push(`- **${c.frente}** — ${c.verso}${c.fonte ? ` ${c.fonte}` : ""}`));
      break;
  }
  return l.join("\n").trim();
}

/** Gabarito comentado (item 14): respostas de todas as questões, depois delas. */
export function gabaritoMd(secoes: Secao[]): string {
  const l: string[] = ["## Gabarito comentado", ""];
  const obj = secoes.flatMap((s) => (s.dados?.tipo === "objetivas" ? s.dados.questoes.map((q, i) => ({ q, n: (s.dados as { inicio: number }).inicio + i })) : []));
  if (obj.length) {
    l.push("### Questões de múltipla escolha", "");
    for (const { q, n } of obj) {
      l.push(`**${n}. Resposta: ${q.correta}**${q.dificuldade ? ` _(${DIFICULDADE[q.dificuldade]})_` : ""}${q.fonte ? ` ${q.fonte}` : ""}`, "");
      for (const k of LETRAS) if (q.justificativas[k]) l.push(`- **${k})** ${k === q.correta ? "Correta. " : ""}${q.justificativas[k]}`);
      l.push("");
    }
  }
  const disc = secoes.find((s) => s.dados?.tipo === "discursivas")?.dados;
  if (disc?.tipo === "discursivas" && disc.questoes.length) {
    l.push("### Questões discursivas — respostas-modelo", "");
    disc.questoes.forEach((q, i) => {
      l.push(`**${i + 1}.** ${q.respostaModelo}`, "");
      if (q.criterios.length) l.push("Uma boa resposta precisa conter:", "", ...q.criterios.map((c) => `- ${c}`), "");
      if (q.fonte) l.push(q.fonte, "");
    });
  }
  const casos = secoes.find((s) => s.dados?.tipo === "casos-avaliativos")?.dados;
  if (casos?.tipo === "casos-avaliativos" && casos.casos.length) {
    l.push("### Casos clínicos avaliativos — resolução", "");
    casos.casos.forEach((c, i) => l.push(`**Caso ${i + 1}${c.titulo ? ` — ${c.titulo}` : ""}**`, "", c.resolucao, c.fonte ? `\n${c.fonte}` : "", ""));
  }
  return l.length > 2 ? l.join("\n").trim() : "";
}

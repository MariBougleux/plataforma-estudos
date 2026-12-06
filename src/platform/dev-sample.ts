/**
 * SOMENTE PARA TESTES LOCAIS (npm run dev / build:teste): imita a capacidade
 * "sample" do claude.ai com respostas fixas, reconhecendo cada etapa pelo
 * texto da tarefa. Serve para testar o fluxo (etapas, pausa, erros, leitor),
 * não a qualidade do conteúdo. Todo texto sai marcado como TESTE LOCAL.
 *
 * Controles no console: window.__iaTeste = { atrasoMs, falharCom: "rate_limited" | … }.
 */
declare global {
  interface Window {
    __iaTeste?: {
      atrasoMs?: number;
      falharCom?: string;
      /** Texto completo da última chamada (para os testes conferirem o que vai para a IA). */
      ultimoPrompt?: string;
      chamadas?: {
        tarefa: string;
        bytes: number;
        imagens: number;
        tier: string;
      }[];
    };
  }
}

type Opts = {
  onText?: (u: { text: string; delta: string }) => void;
  signal?: AbortSignal;
  images?: Blob[];
  modelTier?: string;
};

const bytes = (s: string) => new TextEncoder().encode(s).length;

function codigos(prompt: string) {
  const out: { codigo: string; nome: string; paginas: number[] }[] = [];
  const re =
    /=== (M\d+): "([^"]+)"[^\n]*===\n([\s\S]*?)(?=\n=== M\d+:|\n\nCONTEXTO DESTA APOSTILA|$)/g;
  for (const m of prompt.matchAll(re)) {
    const paginas = [...m[3].matchAll(/\[(?:p\.|slide|parte) (\d+)\]/g)].map(
      (x) => Number(x[1]),
    );
    const prev = out.find((o) => o.codigo === m[1]);
    if (prev) prev.paginas.push(...paginas);
    else
      out.push({
        codigo: m[1],
        nome: m[2],
        paginas: paginas.length ? paginas : [1],
      });
  }
  return out;
}

const fonte = (p: string) => {
  const c = codigos(p)[0];
  return c
    ? `[fonte: ${c.nome}, p. ${c.paginas[0]}]`
    : "[fonte: material de teste, p. 1]";
};

function analise(p: string) {
  const cs = codigos(p);
  const todas = cs.flatMap((c) => c.paginas.map((n) => ({ c: c.codigo, n })));
  const temas = [
    "Conceitos e classificação",
    "Fisiopatologia e manifestações clínicas",
    "Tratamento e cuidados de Enfermagem",
  ];
  const partes = temas.map((_, i) =>
    todas.filter((_, k) => k % temas.length === i),
  );
  return {
    titulo: "Apostila de teste",
    visaoGeral:
      "TESTE LOCAL: resposta simulada, sem IA de verdade. Os materiais tratam de um tema fictício dividido em três assuntos.",
    materiais: cs.map((c, i) => ({
      codigo: c.codigo,
      legibilidade: i === 1 ? "parcial" : "boa",
      observacao: i === 1 ? "Página 2 com trecho cortado (simulado)." : "",
    })),
    assuntos: temas.map((titulo, i) => ({
      titulo,
      descricao: `Descrição simulada do assunto ${i + 1}.`,
      prioridade: i === 0 ? "alta" : i === 1 ? "media" : "baixa",
      fontes: cs
        .map((c) => ({
          codigo: c.codigo,
          paginas: partes[i].filter((x) => x.c === c.codigo).map((x) => x.n),
        }))
        .filter((f) => f.paginas.length),
    })),
  };
}

function teoria(titulo: string, p: string) {
  const f = fonte(p);
  return `## ${titulo}

TESTE LOCAL: texto simulado para conferir a exibição, sem conteúdo clínico real.

### Conceito

O **conceito central** deste assunto aparece no material ${f}. Esta frase existe para testar grifos e notas: a pressão arterial é medida em mmHg.

> [!IMPORTANTE] Ponto que mais cai em prova (simulado) ${f}

> [!ATENCAO] Pegadinha comum: confundir os dois tipos de classificação.

> [!DICA] Macete simulado para memorizar a sequência.

> [!COMPLEMENTAR] Informação que não está nos materiais — sem referência verificada — confira na fonte oficial.

### Comparação

| Característica | Tipo A | Tipo B |
|---|---|---|
| Início | Súbito | Gradual |
| Conduta | Imediata | Programada |

### Fluxo de atendimento

\`\`\`mermaid
flowchart TD
  A[Avaliação inicial] --> B{Sinais de alerta?}
  B -->|Sim| C[Comunicar a equipe]
  B -->|Não| D[Monitorar]
\`\`\`

- Item de lista com **negrito**
- Outro item com \`código\`

1. Primeiro passo
2. Segundo passo

<script>alert("isto não pode executar")</script>
[link inseguro](javascript:alert(1)) e [link seguro](https://www.gov.br/saude)
`;
}

const questoes = (ini: number) => ({
  questoes: Array.from({ length: 10 }, (_, i) => ({
    enunciado: `TESTE LOCAL — questão simulada ${ini + i}: qual alternativa está correta?`,
    alternativas: {
      A: "Alternativa A",
      B: "Alternativa B",
      C: "Alternativa C",
      D: "Alternativa D",
    },
    correta: (["A", "B", "C", "D"] as const)[(ini + i) % 4],
    justificativas: {
      A: "Justificativa A.",
      B: "Justificativa B.",
      C: "Justificativa C.",
      D: "Justificativa D.",
    },
    assunto: "Conceitos e classificação",
    dificuldade: i < 4 ? "facil" : i < 8 ? "media" : "dificil",
    fonte: "[fonte: material de teste, p. 1]",
  })),
});

function responder(prompt: string): { text: string; json: boolean } {
  const tarefa = prompt.slice(prompt.lastIndexOf("ETAPA ATUAL"));
  if (/Responda apenas com a palavra: funcionando/.test(prompt))
    return { text: "funcionando", json: false };
  if (/Transcreva fielmente o texto de cada página/.test(prompt)) {
    const ns = (/as páginas ([\d, ]+) \(nesta ordem\)/.exec(prompt)?.[1] ?? "1")
      .split(",")
      .map((s) => Number(s.trim()));
    return {
      text: JSON.stringify({
        paginas: ns.map((n) => ({
          n,
          texto: `TESTE LOCAL: transcrição simulada da página ${n}. Sinais vitais e cuidados de Enfermagem.`,
        })),
      }),
      json: true,
    };
  }
  // Prática (banco de questões, correção e explicação de erro).
  const banco = /Elabore exatamente (\d+) quest\S+ inéditas? do tipo ([^\n]+?) para o banco de questões/.exec(prompt);
  if (banco) {
    const n = Number(banco[1]);
    const tipo = banco[2].startsWith("objetiva") ? "objetiva" : banco[2].startsWith("discursiva") ? "discursiva" : "caso";
    const assunto = /para o banco de questões sobre "([^"]+)"/.exec(prompt)?.[1] ?? "Assunto gerado";
    const lista = Array.from({ length: n }, (_, i) =>
      tipo === "objetiva"
        ? {
            enunciado: `TESTE LOCAL — questão gerada ${i + 1} sobre ${assunto}.`,
            alternativas: ["Alternativa um", "Alternativa dois", "Alternativa três", "Alternativa quatro"],
            correta: (i + 1) % 4,
            justificativas: ["Porque um.", "Porque dois.", "Porque três.", "Porque quatro."],
            comentario: "Comentário simulado.",
            assunto,
            subassunto: "Subassunto simulado",
            dificuldade: ["facil", "media", "dificil"][i % 3],
            fonte: fonte(prompt).includes("material de teste") ? "" : fonte(prompt),
          }
        : tipo === "discursiva"
          ? { enunciado: `TESTE LOCAL — discursiva gerada ${i + 1}.`, respostaModelo: "Resposta-modelo simulada.", criterios: ["Critério A", "Critério B"], assunto, subassunto: "", dificuldade: "media", fonte: "" }
          : { enunciado: `**Caso gerado ${i + 1}** — paciente fictício, 45 anos (TESTE LOCAL).`, perguntas: ["Qual a prioridade?", "Qual o diagnóstico de Enfermagem?"], respostaModelo: "Resolução simulada.", assunto, subassunto: "", dificuldade: "dificil", fonte: "" },
    );
    return { text: JSON.stringify({ questoes: lista }), json: true };
  }
  // Flashcards gerados direto num baralho.
  const flash = /Elabore exatamente (\d+) flashcards para o baralho "([^"]+)"(?: sobre "([^"]+)")?/.exec(prompt);
  if (flash) {
    const n = Number(flash[1]);
    const assunto = flash[3] ?? "Assunto gerado";
    const cartoes = Array.from({ length: n }, (_, i) => ({
      frente: `TESTE LOCAL — pergunta ${i + 1} sobre ${assunto}?`,
      verso: `Resposta simulada ${i + 1}.`,
      assunto,
      fonte: "",
    }));
    return { text: JSON.stringify({ cartoes }), json: true };
  }
  if (/TUTOR ACADÊMICO/.test(prompt)) {
    const modo = /Modo: ([^.]+)\./.exec(prompt)?.[1] ?? "?";
    const msg = (/MENSAGEM DA ESTUDANTE:\n([\s\S]*)$/.exec(prompt)?.[1] ?? "").trim().slice(0, 80);
    const partes = [
      `TESTE LOCAL — tutor (${modo}). Recebi: "${msg}".`,
      `Materiais: ${/=== M\d+:/.test(prompt) ? "sim" : "não"}.`,
      `Fonte externa: ${/FONTE EXTERNA colada/.test(prompt) ? "sim" : "não"}.`,
      `Desempenho: ${/Desempenho registrado na plataforma/.test(prompt) ? "sim" : "não"}.`,
      `Histórico: ${/Conversa até aqui/.test(prompt) ? "sim" : "não"}.`,
      `Política: ${/use SOMENTE os materiais/.test(prompt) ? "só materiais" : "materiais e geral"}.`,
    ];
    return { text: `${partes.join(" ")}\n\n> [!DICA] Dica simulada do tutor.`, json: false };
  }
  if (/Corrija a resposta da estudante/.test(prompt))
    return { text: JSON.stringify({ resultado: "parcial", correcao: "TESTE LOCAL: correção simulada. Faltou citar a prioridade." }), json: true };
  if (/Explique o erro da estudante/.test(prompt))
    return { text: "TESTE LOCAL: explicação simulada do erro.\n\n> [!DICA] Dica simulada para lembrar.", json: false };
  if (/^Esta imagem/.test(prompt))
    return {
      text: "TESTE LOCAL: transcrição simulada da imagem.",
      json: false,
    };
  if (/ANÁLISE DOS MATERIAIS|JUNTAR A ANÁLISE/.test(tarefa))
    return { text: JSON.stringify(analise(prompt)), json: true };
  if (/INCORPORAR MATERIAIS NOVOS/.test(tarefa)) {
    const id = /- id "([^"]+)"/.exec(tarefa)?.[1] ?? "";
    const c = codigos(prompt)[0];
    const fontes = c ? [{ codigo: c.codigo, paginas: [c.paginas[0]] }] : [];
    return {
      text: JSON.stringify({
        assuntos: [
          {
            titulo: "Acréscimo ao assunto existente",
            descricao: "Simulado.",
            prioridade: "media",
            secaoExistente: id,
            fontes,
          },
          {
            titulo: "Assunto novo do material incorporado",
            descricao: "Simulado.",
            prioridade: "alta",
            secaoExistente: "",
            fontes,
          },
        ],
      }),
      json: true,
    };
  }
  if (/COMPLEMENTAR A SEÇÃO/.test(tarefa))
    return {
      text: `### Acréscimos dos materiais novos\n\nTESTE LOCAL: acréscimo simulado ${fonte(prompt)}.`,
      json: false,
    };
  const teo = /DESENVOLVIMENTO TEÓRICO DO ASSUNTO "([^"]+)"/.exec(tarefa);
  if (teo) return { text: teoria(teo[1], prompt), json: false };
  if (/QUESTÕES DE MÚLTIPLA ESCOLHA/.test(tarefa))
    return {
      text: JSON.stringify(questoes(/parte 2 de 2/.test(tarefa) ? 11 : 1)),
      json: true,
    };
  if (/QUESTÕES DISCURSIVAS/.test(tarefa))
    return {
      text: JSON.stringify({
        questoes: Array.from({ length: 5 }, (_, i) => ({
          enunciado: `TESTE LOCAL — discursiva ${i + 1}.`,
          respostaModelo: `Resposta-modelo simulada ${i + 1}.`,
          criterios: ["Critério 1", "Critério 2"],
          assunto: "Assunto",
          fonte: fonte(prompt),
        })),
      }),
      json: true,
    };
  if (/CASOS CLÍNICOS AVALIATIVOS/.test(tarefa))
    return {
      text: JSON.stringify({
        casos: Array.from({ length: 5 }, (_, i) => ({
          titulo: `Caso simulado ${i + 1}`,
          apresentacao: `**Identificação:** paciente fictício, 60 anos (TESTE LOCAL).\n\n**Queixa principal:** simulada.`,
          perguntas: [
            "Qual o principal diagnóstico de Enfermagem?",
            "Qual a prioridade?",
          ],
          resolucao: `Resolução simulada do caso ${i + 1}.`,
          fonte: fonte(prompt),
        })),
      }),
      json: true,
    };
  if (/FLASHCARDS/.test(tarefa))
    return {
      text: JSON.stringify({
        cartoes: Array.from({ length: 6 }, (_, i) => ({
          frente: `Pergunta simulada ${i + 1}?`,
          verso: `Resposta ${i + 1}.`,
          assunto: "Assunto",
          fonte: fonte(prompt),
        })),
      }),
      json: true,
    };
  const titulo = /Comece exatamente com "## ([^"]+)"/.exec(tarefa)?.[1];
  if (titulo === "Mapa mental")
    return {
      text: `## Mapa mental\n\n\`\`\`mermaid\nmindmap\n  root((Tema de teste))\n    Conceitos\n      Classificação\n    Fisiopatologia\n    Cuidados\n\`\`\`\n\n- Legenda simulada.`,
      json: false,
    };
  if (titulo === "Checklist de estudo")
    return {
      text: `## Checklist de estudo\n\n### Conceitos\n\n- [ ] Sei explicar o conceito\n- [x] Sei diferenciar os tipos`,
      json: false,
    };
  return {
    text: `## ${titulo ?? "Seção"}\n\nTESTE LOCAL: conteúdo simulado ${fonte(prompt)}.\n\n> [!COMPLEMENTAR] Trecho complementar simulado — sem referência verificada — confira na fonte oficial.`,
    json: false,
  };
}

async function sample(prompt: string, opts: Opts = {}) {
  const t = window.__iaTeste ?? (window.__iaTeste = {});
  const aposEtapa = prompt
    .slice(prompt.lastIndexOf("ETAPA ATUAL"))
    .split("\n")
    .slice(2)
    .join(" ");
  t.ultimoPrompt = prompt;
  (t.chamadas ??= []).push({
    tarefa: (prompt.includes("ETAPA ATUAL") ? aposEtapa : prompt).slice(0, 90),
    bytes: bytes(prompt),
    imagens: opts.images?.length ?? 0,
    tier: opts.modelTier ?? "default",
  });
  if (bytes(prompt) > 262_144) throw { code: "prompt_too_large", message: "" };
  if (t.falharCom)
    throw {
      code: t.falharCom,
      message: "falha simulada",
      ...(t.falharCom === "rate_limited" ? { reason: "usage_limit" } : {}),
    };
  const { text } = responder(prompt);
  const passos = 6;
  const atraso = t.atrasoMs ?? 300;
  let enviado = "";
  for (let i = 1; i <= passos; i++) {
    await new Promise<void>((resolve, reject) => {
      if (opts.signal?.aborted)
        return reject({ code: "cancelled", message: "" });
      const timer = setTimeout(resolve, atraso / passos);
      opts.signal?.addEventListener(
        "abort",
        () => (clearTimeout(timer), reject({ code: "cancelled", message: "" })),
        { once: true },
      );
    });
    const parte = text.slice(0, Math.round((text.length * i) / passos));
    opts.onText?.({ text: parte, delta: parte.slice(enviado.length) });
    enviado = parte;
  }
  return {
    text,
    truncated: false,
    modelTierApplied: opts.modelTier ?? "default",
  };
}

/** Criado sob demanda: sem efeitos no carregamento, para não entrar no build publicado. */
export const criarDevSample = () =>
  Object.assign(sample, {
    json: async (prompt: string, opts?: Opts) => {
      const r = await sample(prompt, opts);
      try {
        return JSON.parse(r.text);
      } catch {
        throw { code: "invalid_json", message: "", text: r.text };
      }
    },
    limits: async () => ({
      maxPromptBytes: 262_144,
      images: {
        maxCount: 5,
        maxInputBytes: 5 * 1024 * 1024,
        mediaTypes: ["image/jpeg", "image/png", "image/gif", "image/webp"],
      },
      modelTiers: ["quick", "default", "complex"],
    }),
  });

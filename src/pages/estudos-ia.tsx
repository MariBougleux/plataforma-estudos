import { useMemo, useState } from "react";
import { AlertTriangle, BookOpenText, Info, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { MaterialPicker } from "@/components/apostila/material-picker";
import { ApostilaCard } from "@/components/apostila/apostila-card";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { disciplinas } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { apostilas } from "@/lib/apostila/store";
import { etapasIniciais, precisaLeitura } from "@/lib/apostila/plan";
import { iniciar } from "@/lib/apostila/runner";
import { takePreselecao } from "@/lib/apostila/preselecao";
import { CONTEUDOS, CONTEUDOS_PADRAO, CONTEUDO_GRUPOS, MAX_ORIENTACAO_CHARS, type Conteudo } from "@/lib/apostila/types";
import { useStudyPrompt } from "@/lib/ai/study-prompt-store";
import { usePreferences } from "@/lib/preferences/store";
import { MODEL_TIER_LABELS } from "@/lib/preferences/types";
import { openSettingsSection } from "@/lib/settings-nav";
import { nowIso } from "@/lib/data/ids";
import { href, navigate } from "@/lib/router";

/** Aviso quando a IA não pode ser usada nesta visualização. */
export function AiUnavailableNote() {
  const avail = useAiAvailability();
  if (avail !== "indisponivel" && avail !== "negada") return null;
  return (
    <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-bege-soft px-4 py-3 text-[13.5px] leading-relaxed text-text" role="status">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bege" aria-hidden />
      <p>
        {avail === "negada"
          ? "O uso do Claude não foi autorizado nesta visita. Recarregue a página e permita quando o claude.ai perguntar."
          : "A IA só funciona com a plataforma aberta pelo claude.ai (ela usa o Claude da sua conta). Aqui você pode ver e ler as apostilas já geradas."}
      </p>
    </div>
  );
}

export default function EstudosIaPage() {
  const [pre] = useState(takePreselecao);
  const discs = disciplinas.useAll();
  const mats = materiais.useAll();
  const lista = apostilas.useAll();
  const prefs = usePreferences();
  const { active } = useStudyPrompt();
  const avail = useAiAvailability();

  const [disciplinaId, setDisciplinaId] = useState(pre?.disciplinaId ?? "");
  const [selecionados, setSelecionados] = useState<string[]>(pre?.materialIds ?? []);
  const [conteudos, setConteudos] = useState<Conteudo[]>(CONTEUDOS_PADRAO);
  const [titulo, setTitulo] = useState("");
  const [orientacao, setOrientacao] = useState("");

  const escolhidos = useMemo(() => selecionados.map((id) => mats.find((m) => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m), [selecionados, mats]);
  const emAndamento = lista.filter((a) => a.status !== "concluida");

  // Estimativa honesta do número de chamadas (a teoria depende da análise).
  const estimativa = useMemo(() => {
    const leitura = escolhidos.filter(precisaLeitura).reduce((s, m) => s + (m.tipo === "imagem" ? 1 : Math.ceil(Math.max(1, m.paginas - m.iaPaginas) / 5)), 0);
    const outras = conteudos.filter((c) => c !== "teoria").reduce((s, c) => s + (c === "objetivas" ? 2 : 1), 0);
    const teoria = conteudos.includes("teoria") ? [3, 12] : [0, 0];
    return { min: leitura + 1 + teoria[0] + outras, max: leitura + 1 + teoria[1] + outras, leitura };
  }, [escolhidos, conteudos]);

  const toggleConteudo = (c: Conteudo) => setConteudos((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));
  const pronto = escolhidos.length > 0 && conteudos.length > 0;

  const criar = () => {
    if (!pronto) return;
    const now = nowIso();
    const id = apostilas.add({
      titulo: titulo.trim() || "Apostila sem título",
      disciplinaId,
      materialIds: escolhidos.map((m) => m.id),
      conteudos,
      orientacao: orientacao.trim(),
      status: "rascunho",
      etapas: etapasIniciais(conteudos, escolhidos),
      analise: null,
      promptVersao: active.version,
      concluidas: [],
      secoesFavoritas: [],
      favorito: false,
      ultimoAcesso: now,
      ultimaSecao: "",
      execucao: null,
      criadoEm: now,
      atualizadoEm: now,
    });
    navigate(href("apostila", id));
    iniciar(id);
  };

  const tiers = [...new Set(Object.values(prefs.aiTiers))].map((t) => MODEL_TIER_LABELS[t].label).join(" / ");

  return (
    <>
      <PageHeader
        title="Estudos com IA"
        description="Escolha os materiais e o que você quer receber. A IA segue o seu prompt de estudo e gera a apostila em etapas: cada parte fica salva assim que termina."
        actions={
          <ButtonLink href={href("apostilas")} variant="outline">
            <BookOpenText className="size-4" aria-hidden /> Minhas apostilas
          </ButtonLink>
        }
      />
      <AiUnavailableNote />

      {emAndamento.length > 0 && (
        <section className="mb-8" aria-labelledby="andamento">
          <h2 id="andamento" className="mb-3 font-sans text-[15px] font-semibold text-text">
            Em andamento
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {emAndamento.slice(0, 6).map((a) => (
              <ApostilaCard key={a.id} a={a} />
            ))}
          </div>
        </section>
      )}

      <Card className="p-5 sm:p-6">
        <CardHeader icon={<Sparkles className="size-4" aria-hidden />} title="Novo estudo dirigido" />
        <form
          className="flex flex-col gap-7"
          onSubmit={(e) => {
            e.preventDefault();
            criar();
          }}
        >
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-[14px] font-semibold text-text">1. Materiais</legend>
            <Field label="Disciplina" htmlFor="novo-disc" hint="Filtra os materiais e organiza a apostila. Opcional.">
              <Select id="novo-disc" value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)}>
                <option value="">Sem disciplina</option>
                {discs
                  .filter((d) => !d.arquivada || d.id === disciplinaId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
              </Select>
            </Field>
            {mats.length === 0 ? (
              <EmptyState
                title="Nenhum material na biblioteca"
                description="Envie PDFs, slides, documentos, imagens ou escreva anotações; depois volte aqui."
                action={
                  <ButtonLink href={href("biblioteca")} variant="soft" size="sm">
                    Ir para a Biblioteca
                  </ButtonLink>
                }
              />
            ) : (
              <MaterialPicker key={disciplinaId} idPrefix="novo-mat" value={selecionados} onChange={setSelecionados} disciplinaId={disciplinaId} />
            )}
            <p className="text-[12.5px] text-muted">
              {escolhidos.length ? `${escolhidos.length} ${escolhidos.length === 1 ? "material escolhido" : "materiais escolhidos"}.` : "Escolha pelo menos um material."}{" "}
              {estimativa.leitura > 0 && "Os escaneados e as imagens são lidos pela IA antes (o texto lido fica salvo no material)."}
            </p>
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-[14px] font-semibold text-text">2. O que gerar</legend>
            <p className="-mt-2 text-[12.5px] text-muted">A análise dos materiais (item 1) é sempre feita primeiro. Os números indicam os itens do seu prompt de estudo.</p>
            {(Object.keys(CONTEUDO_GRUPOS) as (keyof typeof CONTEUDO_GRUPOS)[]).map((g) => (
              <div key={g}>
                <p className="mb-2 text-[13px] font-medium text-text">{CONTEUDO_GRUPOS[g]}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CONTEUDOS.filter((c) => c.grupo === g).map((c) => (
                    <label
                      key={c.id}
                      className="flex cursor-pointer gap-3 rounded-xl border border-border px-3 py-2.5 transition hover:bg-surface-2/60 has-[:checked]:border-accent has-[:checked]:bg-accent-soft/40"
                    >
                      <input type="checkbox" checked={conteudos.includes(c.id)} onChange={() => toggleConteudo(c.id)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
                      <span className="min-w-0">
                        <span className="block text-[14px] text-text">
                          {c.rotulo}
                          {c.itens && <span className="ml-1.5 text-[11.5px] text-muted">item {c.itens}</span>}
                        </span>
                        <span className="block text-[12px] leading-snug text-muted">{c.detalhe}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConteudos(CONTEUDOS_PADRAO)}>
                Estudo dirigido completo (1 a 14)
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConteudos(CONTEUDOS.map((c) => c.id))}>
                Tudo, com os extras
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConteudos(["teoria", "revisao", "resumo"])}>
                Só teoria e revisão
              </Button>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-[14px] font-semibold text-text">3. Detalhes (opcional)</legend>
            <Field label="Título" htmlFor="novo-titulo" hint="Se ficar em branco, a IA sugere um título na análise.">
              <TextInput id="novo-titulo" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
            </Field>
            <Field label="Orientação para esta apostila" htmlFor="novo-orient" hint="Ex.: foco na prova de quinta; ênfase em medicamentos; explicar com mais exemplos.">
              <TextArea id="novo-orient" rows={3} value={orientacao} maxLength={MAX_ORIENTACAO_CHARS} onChange={(e) => setOrientacao(e.target.value)} />
            </Field>
          </fieldset>

          <div className="flex flex-col gap-3 rounded-2xl bg-surface-2/70 px-4 py-3 text-[12.5px] leading-relaxed text-muted">
            <p className="flex gap-2">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Prompt de estudo: versão {active.version}
                {active.note ? ` (${active.note})` : ""}. Modelo: {tiers}.{" "}
                <button type="button" className="text-accent underline underline-offset-2" onClick={() => openSettingsSection("ia")}>
                  Alterar
                </button>
                <br />
                Cerca de {estimativa.min === estimativa.max ? estimativa.min : `${estimativa.min} a ${estimativa.max}`} chamadas ao Claude, uma por vez (o número exato depende de quantos assuntos a análise encontrar). Cada
                chamada usa o limite do seu plano; materiais grandes geram mais chamadas. A IA não acessa a internet: o que não estiver nos materiais vem marcado
                como complementar.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!pronto || avail === "indisponivel"}>
              <Sparkles className="size-4" aria-hidden /> Gerar apostila
            </Button>
            {!conteudos.length && <span className="text-[13px] text-muted">Escolha pelo menos um tipo de conteúdo.</span>}
          </div>
        </form>
      </Card>
    </>
  );
}

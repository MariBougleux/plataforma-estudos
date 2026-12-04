/** Gerar questões para o banco com a IA, a partir dos materiais escolhidos. */
import { useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { MaterialPicker } from "@/components/apostila/material-picker";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { apostilas } from "@/lib/apostila/store";
import { gerarQuestoes, type PedidoQuestoes } from "@/lib/pratica/ia";
import { sortPt } from "@/lib/text";
import { cn } from "@/lib/utils";
import { DIFICULDADES, DIFICULDADE_LABEL, TIPOS_QUESTAO, TIPO_QUESTAO_LABEL, type TipoQuestao } from "@/lib/pratica/types";
import { AssuntosDatalist, DisciplinaSelect, useAssuntos } from "./campos";
import { useIa } from "./use-ia";

/** Casos clínicos são longos: menos por chamada. */
const MAXIMO: Record<TipoQuestao, number> = { objetiva: 10, discursiva: 6, caso: 3 };

export function GerarIaDialog({
  inicial = {},
  onClose,
  onDone,
}: {
  inicial?: Partial<PedidoQuestoes>;
  onClose: () => void;
  onDone: (ids: string[]) => void;
}) {
  const avail = useAiAvailability();
  const ia = useIa();
  const [p, setP] = useState<PedidoQuestoes>({
    disciplinaId: "",
    assunto: "",
    tipo: "objetiva",
    quantidade: 5,
    dificuldade: "variada",
    materialIds: [],
    orientacao: "",
    ...inicial,
  });
  const set = (x: Partial<PedidoQuestoes>) => setP((v) => ({ ...v, ...x }));
  const usados = useAssuntos(p.disciplinaId);
  const aps = apostilas.useAll();
  const sugestoes = useMemo(() => {
    const s = new Set(usados);
    for (const a of aps) if (!p.disciplinaId || a.disciplinaId === p.disciplinaId) a.analise?.assuntos.forEach((x) => s.add(x.titulo));
    return [...s].sort(sortPt);
  }, [usados, aps, p.disciplinaId]);
  const max = MAXIMO[p.tipo];

  const gerar = async () => {
    const ids = await ia.run((o) => gerarQuestoes({ ...p, quantidade: Math.min(p.quantidade, max) }, o));
    if (ids) onDone(ids);
  };

  return (
    <Dialog
      open
      size="lg"
      title="Gerar questões com a IA"
      description="A IA segue o seu prompt de estudo e usa os materiais marcados. As questões entram no banco e podem ser editadas."
      onClose={() => (ia.cancelar(), onClose())}
      onSubmit={gerar}
      footer={
        ia.rodando ? (
          <>
            <span className="mr-auto flex items-center gap-2 text-[13px] text-muted" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Gerando… {ia.recebido ? `${ia.recebido.toLocaleString("pt-BR")} caracteres recebidos` : "aguardando o Claude"}
            </span>
            <Button variant="ghost" onClick={ia.cancelar}>
              Cancelar
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Fechar
            </Button>
            <Button type="submit" disabled={avail === "indisponivel"}>
              <Sparkles className="size-4" aria-hidden /> Gerar {Math.min(p.quantidade, max)}
            </Button>
          </>
        )
      }
    >
      <fieldset disabled={ia.rodando} className="flex flex-col gap-4">
        {avail === "indisponivel" && <p className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">A IA não está disponível nesta visualização. Abra a plataforma pelo claude.ai.</p>}
        <div role="radiogroup" aria-label="Tipo de questão" className="flex flex-wrap gap-2">
          {TIPOS_QUESTAO.map((t) => (
            <label key={t} className={cn("cursor-pointer rounded-full border px-3.5 py-1.5 text-[13.5px] transition", p.tipo === t ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}>
              <input type="radio" name="tipo-gerar" className="sr-only" checked={p.tipo === t} onChange={() => set({ tipo: t, quantidade: Math.min(p.quantidade, MAXIMO[t]) })} />
              {TIPO_QUESTAO_LABEL[t]}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Disciplina" htmlFor="gq-disc">
            <DisciplinaSelect id="gq-disc" value={p.disciplinaId} onChange={(e) => set({ disciplinaId: e.target.value })} />
          </Field>
          <Field label="Assunto" htmlFor="gq-ass" hint="Opcional. Vazio: a IA escolhe nos materiais.">
            <TextInput id="gq-ass" list="gq-assuntos" value={p.assunto} maxLength={200} onChange={(e) => set({ assunto: e.target.value })} />
          </Field>
          <Field label="Quantidade" htmlFor="gq-qtd" hint={`Até ${max} por vez${p.tipo === "caso" ? " (casos são longos)" : ""}.`}>
            <Select id="gq-qtd" value={Math.min(p.quantidade, max)} onChange={(e) => set({ quantidade: Number(e.target.value) })}>
              {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Dificuldade" htmlFor="gq-dif">
            <Select id="gq-dif" value={p.dificuldade} onChange={(e) => set({ dificuldade: e.target.value as PedidoQuestoes["dificuldade"] })}>
              <option value="variada">Variada</option>
              {DIFICULDADES.map((d) => (
                <option key={d} value={d}>
                  {DIFICULDADE_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <AssuntosDatalist id="gq-assuntos" assuntos={sugestoes} />
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-medium text-text">Materiais</p>
          <p className="text-[12px] leading-relaxed text-muted">Sem materiais, a IA usa conhecimento geral e avisa no comentário que o conteúdo é complementar (sem referência verificada).</p>
          <MaterialPicker value={p.materialIds} onChange={(materialIds) => set({ materialIds })} disciplinaId={p.disciplinaId} idPrefix="gq-mat" />
        </div>
        <Field label="Orientação para a IA" htmlFor="gq-ori" hint="Opcional. Ex.: no estilo da prova da professora, com foco em cálculo de medicação.">
          <TextArea id="gq-ori" value={p.orientacao} maxLength={1000} rows={2} onChange={(e) => set({ orientacao: e.target.value })} />
        </Field>
        {ia.erro && (
          <p className="text-[13px] text-danger" role="alert">
            {ia.erro}
          </p>
        )}
      </fieldset>
    </Dialog>
  );
}

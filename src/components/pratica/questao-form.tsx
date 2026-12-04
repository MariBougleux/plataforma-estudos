/** Cadastro e edição manual de uma questão. */
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { nowIso } from "@/lib/data/ids";
import { questoes, sanitizeQuestao } from "@/lib/pratica/store";
import { cn } from "@/lib/utils";
import { DIFICULDADES, DIFICULDADE_LABEL, LETRAS, MAX_ALTERNATIVAS, TIPOS_QUESTAO, TIPO_QUESTAO_LABEL, type Questao, type TipoQuestao } from "@/lib/pratica/types";
import { AssuntosDatalist, DisciplinaSelect, useAssuntos } from "./campos";

type Rascunho = Omit<Questao, "id" | "origem" | "apostilaId" | "favorita" | "criadoEm" | "atualizadoEm">;

const vazio = (tipo: TipoQuestao, disciplinaId: string): Rascunho => ({
  tipo,
  disciplinaId,
  assunto: "",
  subassunto: "",
  dificuldade: "media",
  enunciado: "",
  alternativas: ["", "", "", ""],
  correta: 0,
  justificativas: ["", "", "", ""],
  perguntas: [],
  respostaModelo: "",
  criterios: [],
  comentario: "",
  fonte: "",
});

const linhas = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

export function QuestaoFormDialog({ questao, disciplinaId = "", onClose, onSaved }: { questao?: Questao; disciplinaId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const [r, setR] = useState<Rascunho>(() => {
    if (!questao) return vazio("objetiva", disciplinaId);
    const alt = questao.alternativas.length ? questao.alternativas : ["", "", "", ""];
    return { ...questao, alternativas: alt, justificativas: alt.map((_, i) => questao.justificativas[i] ?? "") };
  });
  const [perguntas, setPerguntas] = useState(questao?.perguntas.join("\n") ?? "");
  const [criterios, setCriterios] = useState(questao?.criterios.join("\n") ?? "");
  const [verJust, setVerJust] = useState(!!questao?.justificativas.some(Boolean));
  const [erro, setErro] = useState("");
  const assuntos = useAssuntos(r.disciplinaId);
  const set = (p: Partial<Rascunho>) => setR((x) => ({ ...x, ...p }));
  const id = questao?.id ?? "nova";

  const setAlt = (i: number, campo: "alternativas" | "justificativas", v: string) => set({ [campo]: r[campo].map((x, k) => (k === i ? v : x)) } as Partial<Rascunho>);
  const addAlt = () => set({ alternativas: [...r.alternativas, ""], justificativas: [...r.justificativas, ""] });
  const delAlt = (i: number) =>
    set({
      alternativas: r.alternativas.filter((_, k) => k !== i),
      justificativas: r.justificativas.filter((_, k) => k !== i),
      correta: r.correta === i ? 0 : r.correta > i ? r.correta - 1 : r.correta,
    });

  const salvar = () => {
    const alternativas = r.alternativas.map((a) => a.trim());
    if (r.tipo === "objetiva" && alternativas.some((a) => !a)) return setErro("Preencha todas as alternativas (ou remova as que sobrarem).");
    const dados = {
      ...r,
      alternativas,
      perguntas: linhas(perguntas),
      criterios: linhas(criterios),
      origem: questao?.origem ?? "manual",
      apostilaId: questao?.apostilaId ?? "",
      favorita: questao?.favorita ?? false,
      criadoEm: questao?.criadoEm ?? nowIso(),
      atualizadoEm: nowIso(),
    };
    const ok = sanitizeQuestao(id === "nova" ? "tmp" : id, dados);
    if (!ok) return setErro(r.enunciado.trim() ? "Uma objetiva precisa de pelo menos duas alternativas." : "Escreva o enunciado.");
    const { id: _i, ...limpo } = ok;
    void _i;
    if (questao) {
      questoes.update(questao.id, limpo);
      onSaved?.(questao.id);
    } else {
      const novaId = questoes.add(limpo);
      onSaved?.(novaId);
    }
    onClose();
  };

  return (
    <Dialog
      open
      size="lg"
      title={questao ? "Editar questão" : "Nova questão"}
      description="O enunciado, os comentários e a resposta-modelo aceitam Markdown (**negrito**, listas, tabelas)."
      onClose={onClose}
      onSubmit={salvar}
      footer={<DialogActions onCancel={onClose} submitLabel={questao ? "Salvar" : "Adicionar ao banco"} />}
    >
      <div className="flex flex-col gap-4">
        {!questao && (
          <div role="radiogroup" aria-label="Tipo de questão" className="flex flex-wrap gap-2">
            {TIPOS_QUESTAO.map((t) => (
              <label key={t} className={cn("cursor-pointer rounded-full border px-3.5 py-1.5 text-[13.5px] transition", r.tipo === t ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}>
                <input type="radio" name="tipo-questao" className="sr-only" checked={r.tipo === t} onChange={() => set({ tipo: t })} />
                {TIPO_QUESTAO_LABEL[t]}
              </label>
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Disciplina" htmlFor={`${id}-disc`}>
            <DisciplinaSelect id={`${id}-disc`} value={r.disciplinaId} onChange={(e) => set({ disciplinaId: e.target.value })} />
          </Field>
          <Field label="Dificuldade" htmlFor={`${id}-dif`}>
            <Select id={`${id}-dif`} value={r.dificuldade} onChange={(e) => set({ dificuldade: e.target.value as Rascunho["dificuldade"] })}>
              {DIFICULDADES.map((d) => (
                <option key={d} value={d}>
                  {DIFICULDADE_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assunto" htmlFor={`${id}-ass`}>
            <TextInput id={`${id}-ass`} list={`${id}-assuntos`} value={r.assunto} maxLength={200} onChange={(e) => set({ assunto: e.target.value })} placeholder="Ex.: Sinais vitais" />
          </Field>
          <Field label="Subassunto" htmlFor={`${id}-sub`} hint="Opcional.">
            <TextInput id={`${id}-sub`} value={r.subassunto} maxLength={200} onChange={(e) => set({ subassunto: e.target.value })} placeholder="Ex.: Pressão arterial" />
          </Field>
        </div>
        <AssuntosDatalist id={`${id}-assuntos`} assuntos={assuntos} />
        <Field label={r.tipo === "caso" ? "Apresentação do caso" : "Enunciado"} htmlFor={`${id}-enun`} hint={r.tipo === "caso" ? "Use apenas dados fictícios: nada que identifique um paciente real." : undefined}>
          <TextArea id={`${id}-enun`} value={r.enunciado} maxLength={12000} rows={r.tipo === "caso" ? 8 : 4} onChange={(e) => set({ enunciado: e.target.value })} />
        </Field>

        {r.tipo === "objetiva" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] font-medium text-text">Alternativas (marque a correta)</legend>
            {r.alternativas.map((a, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <label className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-semibold" title="Alternativa correta">
                    <input type="radio" name={`${id}-correta`} checked={r.correta === i} onChange={() => set({ correta: i })} className="size-4 accent-[var(--accent)]" aria-label={`A alternativa ${LETRAS[i]} é a correta`} />
                    {LETRAS[i]})
                  </label>
                  <TextInput value={a} maxLength={2000} onChange={(e) => setAlt(i, "alternativas", e.target.value)} aria-label={`Alternativa ${LETRAS[i]}`} />
                  <IconButton label={`Remover a alternativa ${LETRAS[i]}`} tone="danger" disabled={r.alternativas.length <= 2} onClick={() => delAlt(i)}>
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
                {verJust && (
                  <TextInput className="ml-12 w-auto" value={r.justificativas[i] ?? ""} maxLength={3000} onChange={(e) => setAlt(i, "justificativas", e.target.value)} placeholder={`Por que a ${LETRAS[i]} está ${r.correta === i ? "certa" : "errada"} (opcional)`} aria-label={`Justificativa da alternativa ${LETRAS[i]}`} />
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={addAlt} disabled={r.alternativas.length >= MAX_ALTERNATIVAS}>
                <Plus className="size-4" aria-hidden /> Alternativa
              </Button>
              {!verJust && (
                <Button size="sm" variant="ghost" onClick={() => setVerJust(true)}>
                  Justificar cada alternativa
                </Button>
              )}
            </div>
          </fieldset>
        )}

        {r.tipo === "caso" && (
          <Field label="Perguntas sobre o caso" htmlFor={`${id}-perg`} hint="Uma por linha.">
            <TextArea id={`${id}-perg`} value={perguntas} onChange={(e) => setPerguntas(e.target.value)} rows={4} />
          </Field>
        )}
        {r.tipo !== "objetiva" && (
          <Field label={r.tipo === "caso" ? "Resolução" : "Resposta-modelo"} htmlFor={`${id}-rm`}>
            <TextArea id={`${id}-rm`} value={r.respostaModelo} maxLength={20000} onChange={(e) => set({ respostaModelo: e.target.value })} rows={6} />
          </Field>
        )}
        {r.tipo === "discursiva" && (
          <Field label="Critérios de correção" htmlFor={`${id}-crit`} hint="Opcional. Um por linha: o que uma boa resposta precisa conter.">
            <TextArea id={`${id}-crit`} value={criterios} onChange={(e) => setCriterios(e.target.value)} rows={3} />
          </Field>
        )}
        <Field label="Comentário (gabarito comentado)" htmlFor={`${id}-com`} hint="Opcional.">
          <TextArea id={`${id}-com`} value={r.comentario} maxLength={12000} onChange={(e) => set({ comentario: e.target.value })} rows={3} />
        </Field>
        <Field label="Fonte" htmlFor={`${id}-fonte`} hint="Opcional. Ex.: Apostila de Semiologia, p. 12.">
          <TextInput id={`${id}-fonte`} value={r.fonte} maxLength={300} onChange={(e) => set({ fonte: e.target.value })} />
        </Field>
        {erro && (
          <p className="text-[13px] text-danger" role="alert">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** Nova conversa ou ajustes de uma conversa: disciplina, materiais, fontes e fonte externa. */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { MaterialPicker } from "@/components/apostila/material-picker";
import { nowIso } from "@/lib/data/ids";
import { conversas } from "@/lib/tutor/store";
import { FONTES_TUTOR, LIMITES_TUTOR, type Conversa, type FontesTutor } from "@/lib/tutor/types";

export function ConversaDialog({
  conversa,
  disciplinaId = "",
  inicial,
  onClose,
  onCriada,
}: {
  conversa?: Conversa;
  disciplinaId?: string;
  /** Valores iniciais de uma conversa nova (ex.: a partir de um projeto de pesquisa). */
  inicial?: { titulo?: string; materialIds?: string[] };
  onClose: () => void;
  onCriada?: (id: string) => void;
}) {
  const [titulo, setTitulo] = useState(conversa?.titulo ?? inicial?.titulo ?? "");
  const [disc, setDisc] = useState(conversa?.disciplinaId ?? disciplinaId);
  const [mats, setMats] = useState<string[]>(conversa?.materialIds ?? inicial?.materialIds ?? []);
  const [fontes, setFontes] = useState<FontesTutor>(conversa?.fontes ?? "materiais-e-geral");
  const [extNome, setExtNome] = useState(conversa?.externaNome ?? "");
  const [extTexto, setExtTexto] = useState(conversa?.externaTexto ?? "");
  const semFonte = fontes === "materiais" && !mats.length && !extTexto.trim();

  const salvar = () => {
    if (semFonte) return;
    const dados = { titulo: titulo.trim() || conversa?.titulo || "Conversa", disciplinaId: disc, materialIds: mats, fontes, externaNome: extNome.trim(), externaTexto: extTexto, atualizadoEm: nowIso() };
    if (conversa) conversas.update(conversa.id, dados);
    else {
      const id = conversas.add({ ...dados, mensagens: [], criadoEm: nowIso() });
      // Quem recebe a conversa nova fecha o diálogo.
      if (onCriada) return onCriada(id);
    }
    onClose();
  };

  return (
    <Dialog
      open
      size="lg"
      title={conversa ? "Ajustar a conversa" : "Nova conversa com o tutor"}
      description="O tutor lê os materiais escolhidos a cada pergunta. Ele não acessa a internet: uma fonte externa só entra se você colar o texto dela aqui."
      onClose={onClose}
      onSubmit={salvar}
      footer={<DialogActions onCancel={onClose} submitLabel={conversa ? "Salvar" : "Começar"} disabled={semFonte} />}
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título" htmlFor="tu-titulo" hint={conversa ? undefined : "Opcional: vem da primeira pergunta."}>
            <TextInput id="tu-titulo" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
          </Field>
          <Field label="Disciplina" htmlFor="tu-disc">
            <DisciplinaSelect id="tu-disc" value={disc} onChange={(e) => setDisc(e.target.value)} />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-text">De onde o tutor pode tirar as respostas</legend>
          <div className="flex flex-col gap-2">
            {(Object.keys(FONTES_TUTOR) as FontesTutor[]).map((k) => (
              <label key={k} className="flex cursor-pointer gap-2.5 rounded-xl border border-border px-3 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-accent-soft/40">
                <input type="radio" name="tu-fontes" value={k} checked={fontes === k} onChange={() => setFontes(k)} className="mt-1 accent-[var(--accent)]" />
                <span>
                  <span className="block text-[14px] font-medium text-text">{FONTES_TUTOR[k].rotulo}</span>
                  <span className="block text-[12.5px] leading-relaxed text-muted">{FONTES_TUTOR[k].descricao}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="mb-2 text-[13px] font-medium text-text">Materiais ({mats.length})</p>
          <MaterialPicker value={mats} onChange={setMats} disciplinaId={disc} idPrefix="tu-mat" />
        </div>

        <details className="rounded-xl border border-border px-3 py-2" open={!!conversa?.externaTexto}>
          <summary className="cursor-pointer text-[13.5px] font-medium text-text">Fonte externa (opcional)</summary>
          <div className="mt-3 flex flex-col gap-3">
            <p className="text-[12.5px] leading-relaxed text-muted">
              Cole aqui o trecho de uma fonte que você pode conferir (protocolo do Ministério da Saúde, bula, diretriz, artigo). O tutor cita pelo nome que você der.
            </p>
            <Field label="Nome da fonte" htmlFor="tu-ext-nome">
              <TextInput id="tu-ext-nome" value={extNome} maxLength={200} placeholder="Ex.: Protocolo de sepse do hospital, 2026" onChange={(e) => setExtNome(e.target.value)} />
            </Field>
            <Field label="Texto da fonte" htmlFor="tu-ext-texto" hint={`${extTexto.length.toLocaleString("pt-BR")} de ${LIMITES_TUTOR.externa.toLocaleString("pt-BR")} caracteres.`}>
              <TextArea id="tu-ext-texto" value={extTexto} maxLength={LIMITES_TUTOR.externa} rows={5} onChange={(e) => setExtTexto(e.target.value)} />
            </Field>
          </div>
        </details>

        {semFonte && (
          <p role="alert" className="text-[13px] text-danger">
            Com "Só os materiais", escolha pelo menos um material ou cole uma fonte externa.
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** Criar ou editar um baralho. */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { nowIso } from "@/lib/data/ids";
import { baralhos, criarBaralho } from "@/lib/flashcards/store";
import type { Baralho } from "@/lib/flashcards/types";

export function BaralhoFormDialog({ baralho, disciplinaId = "", onClose, onSaved }: { baralho?: Baralho; disciplinaId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const [nome, setNome] = useState(baralho?.nome ?? "");
  const [disc, setDisc] = useState(baralho?.disciplinaId ?? disciplinaId);
  const [descricao, setDescricao] = useState(baralho?.descricao ?? "");
  const salvar = () => {
    if (!nome.trim()) return;
    const dados = { nome: nome.trim(), disciplinaId: disc, descricao: descricao.trim() };
    let id = baralho?.id;
    if (id) baralhos.update(id, { ...dados, atualizadoEm: nowIso() });
    else id = criarBaralho(dados);
    onSaved?.(id);
    onClose();
  };
  return (
    <Dialog open title={baralho ? "Editar baralho" : "Novo baralho"} description="Um baralho junta cartões de uma disciplina ou de um assunto. Cada cartão pode ter o próprio assunto." onClose={onClose} onSubmit={salvar} footer={<DialogActions onCancel={onClose} disabled={!nome.trim()} submitLabel={baralho ? "Salvar" : "Criar baralho"} />}>
      <div className="flex flex-col gap-4">
        <Field label="Nome" htmlFor="bf-nome">
          <TextInput id="bf-nome" value={nome} maxLength={120} required onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Farmacologia — antibióticos" />
        </Field>
        <Field label="Disciplina" htmlFor="bf-disc">
          <DisciplinaSelect id="bf-disc" value={disc} onChange={(e) => setDisc(e.target.value)} />
        </Field>
        <Field label="Descrição" htmlFor="bf-desc" hint="Opcional.">
          <TextArea id="bf-desc" value={descricao} maxLength={1000} rows={2} onChange={(e) => setDescricao(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

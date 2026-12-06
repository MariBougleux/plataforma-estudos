/** Leva o cronograma para a agenda do celular ou do computador, num arquivo .ics. */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { gerarIcs, vaiParaAgenda } from "@/lib/agenda/ics";
import type { ItemAgenda } from "@/lib/agenda/types";
import { somarMeses } from "@/lib/agenda/datas";
import { todayLocal } from "@/lib/data/ids";
import { saveFile } from "@/platform/files";

export function ExportarAgendaDialog({
  gerar,
  nomeDe,
  onClose,
}: {
  gerar: (de: string, ate: string) => ItemAgenda[];
  nomeDe: (it: ItemAgenda) => string;
  onClose: () => void;
}) {
  const [meses, setMeses] = useState("6");
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");
  const hoje = todayLocal();
  const itens = gerar(hoje, somarMeses(hoje, Number(meses))).filter(vaiParaAgenda);
  const baixar = async () => {
    setErro("");
    const r = await saveFile(`meus-estudos-agenda-${hoje}.ics`, gerarIcs(itens, nomeDe));
    if (r.ok) setFeito(`Arquivo baixado com ${itens.length} ${itens.length === 1 ? "item" : "itens"}.`);
    else setErro(r.message);
  };
  return (
    <Dialog
      open
      title="Levar para a agenda do celular"
      description="Gera um arquivo .ics com o que está no cronograma, para importar no Google Agenda, no Calendário do iPhone ou no Outlook."
      onClose={onClose}
      onSubmit={() => void baixar()}
      footer={<DialogActions onCancel={onClose} submitLabel="Baixar o arquivo" disabled={!itens.length} />}
    >
      <div className="flex flex-col gap-4">
        <Field label="Período" htmlFor="ics-meses">
          <Select id="ics-meses" value={meses} onChange={(e) => setMeses(e.target.value)}>
            <option value="1">Próximo mês</option>
            <option value="3">Próximos 3 meses</option>
            <option value="6">Próximos 6 meses</option>
            <option value="12">Próximos 12 meses</option>
          </Select>
        </Field>
        <p className="text-[13.5px] text-text" data-ics-total>
          {itens.length ? `${itens.length} ${itens.length === 1 ? "item" : "itens"} de hoje até o fim do período: aulas, avaliações, compromissos, blocos de estudo, ligas e pesquisa.` : "Nada marcado nesse período."}
        </p>
        <ul className="list-disc pl-5 text-[13px] text-muted">
          <li>No Google Agenda (pelo computador): Configurações → Importar e exportar → Importar. No iPhone, abra o arquivo e toque em “Adicionar todos”.</li>
          <li>É uma cópia de agora: o que você mudar depois na plataforma não muda lá sozinho. Baixe de novo quando quiser atualizar. O Google Agenda atualiza os itens já importados; outras agendas podem duplicar.</li>
          <li>As revisões de flashcards não vão, porque mudam todo dia.</li>
        </ul>
        {feito && (
          <p role="status" className="rounded-xl bg-salvia-soft px-3 py-2 text-[13.5px] text-text">
            {feito}
          </p>
        )}
        {erro && (
          <p role="alert" className="text-[13px] text-danger">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

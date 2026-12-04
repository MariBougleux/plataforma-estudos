/**
 * Novo compromisso ou edição de um compromisso do cronograma.
 * Provas, trabalhos, seminários e atividades são gravados como avaliações
 * da disciplina (com nota e peso na página dela) e aparecem no calendário.
 */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { avaliacoes } from "@/lib/academic/store";
import { ASSESSMENT_TYPE_LABELS, type AssessmentType } from "@/lib/academic/types";
import { nowIso, todayLocal } from "@/lib/data/ids";
import { DIAS_SEMANA } from "@/lib/preferences/types";
import { diaDaSemana } from "@/lib/agenda/datas";
import { criarEvento, eventos } from "@/lib/agenda/store";
import { TIPOS_EVENTO, TIPO_EVENTO_LABEL, type Evento, type TipoEvento } from "@/lib/agenda/types";

const TIPOS_AVALIACAO = ["prova", "trabalho", "seminario", "atividade"] as const satisfies readonly AssessmentType[];
type TipoForm = TipoEvento | (typeof TIPOS_AVALIACAO)[number];
const ehAvaliacao = (t: TipoForm): t is (typeof TIPOS_AVALIACAO)[number] => (TIPOS_AVALIACAO as readonly string[]).includes(t);

export type InicialEvento = Partial<Pick<Evento, "data" | "hora" | "disciplinaId" | "duracao" | "titulo">> & { tipo?: TipoForm };

export function EventoFormDialog({ evento, inicial, onClose, onSaved }: { evento?: Evento; inicial?: InicialEvento; onClose: () => void; onSaved?: (id: string) => void }) {
  const base = evento ?? inicial ?? {};
  const [tipo, setTipo] = useState<TipoForm>(base.tipo ?? "estudo");
  const [titulo, setTitulo] = useState(base.titulo ?? "");
  const [data, setData] = useState(base.data ?? todayLocal());
  const [hora, setHora] = useState(base.hora ?? "");
  const [duracao, setDuracao] = useState(base.duracao ? String(base.duracao) : "");
  const [disciplinaId, setDisciplinaId] = useState(base.disciplinaId ?? "");
  const [descricao, setDescricao] = useState(evento?.descricao ?? "");
  const [repetir, setRepetir] = useState(evento?.repetirSemanal ?? false);
  const [ate, setAte] = useState(evento?.repetirAte ?? "");
  const [erro, setErro] = useState("");
  const avaliacao = ehAvaliacao(tipo);

  const salvar = () => {
    if (!data) return setErro("Escolha a data.");
    if (avaliacao) {
      if (!disciplinaId) return setErro("Provas, trabalhos, seminários e atividades ficam numa disciplina: escolha qual.");
      const agora = nowIso();
      const id = avaliacoes.add({
        disciplinaId,
        tipo,
        titulo: titulo.trim() || ASSESSMENT_TYPE_LABELS[tipo],
        data,
        hora,
        conteudo: descricao.trim(),
        notaMaxima: 10,
        concluida: false,
        observacoes: "",
        criadoEm: agora,
        atualizadoEm: agora,
      });
      onSaved?.(id);
      return onClose();
    }
    const nome = titulo.trim();
    if (!nome) return setErro("Dê um título ao compromisso.");
    if (repetir && ate && ate < data) return setErro("A data final da repetição é anterior à primeira data.");
    const corpo = {
      tipo,
      titulo: nome,
      data,
      hora,
      duracao: Math.max(0, Math.min(24 * 60, Math.round(Number(duracao) || 0))),
      disciplinaId,
      descricao: descricao.trim(),
      repetirSemanal: repetir,
      repetirAte: repetir ? ate : "",
    };
    if (evento) {
      eventos.update(evento.id, { ...corpo, atualizadoEm: nowIso() });
      onSaved?.(evento.id);
    } else {
      // Fora da chamada opcional: com onSaved ausente, os argumentos nem seriam avaliados.
      const id = criarEvento(corpo);
      onSaved?.(id);
    }
    onClose();
  };

  return (
    <Dialog
      open
      size="lg"
      title={evento ? "Editar compromisso" : "Novo compromisso"}
      description={evento?.repetirSemanal ? "As mudanças valem para todas as semanas." : undefined}
      onClose={onClose}
      onSubmit={salvar}
      footer={<DialogActions onCancel={onClose} />}
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <div className="sm:col-span-2">
          <Field label="Tipo" htmlFor="ev-tipo">
            <Select id="ev-tipo" value={tipo} onChange={(e) => (setTipo(e.target.value as TipoForm), setErro(""))}>
              <optgroup label="Compromisso">
                {TIPOS_EVENTO.map((t) => (
                  <option key={t} value={t}>
                    {TIPO_EVENTO_LABEL[t]}
                  </option>
                ))}
              </optgroup>
              {!evento && (
                <optgroup label="Avaliação da disciplina">
                  {TIPOS_AVALIACAO.map((t) => (
                    <option key={t} value={t}>
                      {ASSESSMENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-4">
          <Field label="Título" htmlFor="ev-titulo" hint={avaliacao ? "Opcional." : undefined}>
            <TextInput
              id="ev-titulo"
              value={titulo}
              maxLength={200}
              placeholder={avaliacao ? `Ex.: ${ASSESSMENT_TYPE_LABELS[tipo]} 1` : tipo === "aula" ? "Ex.: Aula de Farmacologia" : "Ex.: Estudar sinais vitais"}
              onChange={(e) => (setTitulo(e.target.value), setErro(""))}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label={repetir ? "Primeira data" : "Data"} htmlFor="ev-data">
            <TextInput id="ev-data" type="date" value={data} onChange={(e) => (setData(e.target.value), setErro(""))} required />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Horário" htmlFor="ev-hora" hint="Vazio = dia todo.">
            <TextInput id="ev-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Field>
        </div>
        {!avaliacao && (
          <div className="sm:col-span-2">
            <Field label="Duração (min)" htmlFor="ev-dur" hint="Opcional.">
              <TextInput id="ev-dur" type="number" min={0} max={1440} step={5} inputMode="numeric" value={duracao} onChange={(e) => setDuracao(e.target.value)} />
            </Field>
          </div>
        )}
        <div className="sm:col-span-6">
          <Field label="Disciplina" htmlFor="ev-disc" hint={avaliacao ? "Obrigatória: a avaliação fica na página da disciplina, com nota e peso." : "Opcional."}>
            <DisciplinaSelect id="ev-disc" value={disciplinaId} onChange={(e) => (setDisciplinaId(e.target.value), setErro(""))} vazio={avaliacao ? "Escolha a disciplina" : "Sem disciplina"} />
          </Field>
        </div>
        <div className="sm:col-span-6">
          <Field label={avaliacao ? "Conteúdo cobrado" : "Descrição"} htmlFor="ev-desc" hint={avaliacao ? "Opcional. O planejador usa para marcar as revisões." : "Opcional."}>
            <TextArea id="ev-desc" value={descricao} maxLength={4000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
          </Field>
        </div>
        {!avaliacao && (
          <div className="flex flex-col gap-3 sm:col-span-6">
            <label className="flex items-center gap-2.5 text-[14px] text-text">
              <input type="checkbox" className="size-[18px] accent-[var(--accent)]" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />
              Repetir toda semana{data ? ` (${DIAS_SEMANA[diaDaSemana(data)].toLowerCase()})` : ""}
            </label>
            {repetir && (
              <div className="max-w-60">
                <Field label="Até" htmlFor="ev-ate" hint="Vazio = sem data para acabar.">
                  <TextInput id="ev-ate" type="date" value={ate} min={data} onChange={(e) => setAte(e.target.value)} />
                </Field>
              </div>
            )}
          </div>
        )}
        {erro && (
          <p role="alert" className="text-[13px] text-danger sm:col-span-6">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

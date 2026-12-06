/** Janelas de criação e edição da estrutura acadêmica. */
import { useState } from "react";
import { Plus } from "lucide-react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { aulas, avaliacoes, disciplinas, nextOrder, periodos, professores, programas, unidades } from "@/lib/academic/store";
import {
  ASSESSMENT_TYPES,
  ASSESSMENT_TYPE_LABELS,
  LESSON_STATUS,
  LESSON_STATUS_LABELS,
  PERIOD_STATUS,
  PERIOD_STATUS_LABELS,
  PROGRAM_TYPES,
  PROGRAM_TYPE_LABELS,
  type Aula,
  type Avaliacao,
  type Disciplina,
  type LessonStatus,
  type Periodo,
  type Professor,
  type Programa,
  type Unidade,
} from "@/lib/academic/types";
import { SUBJECT_ICON_KEYS } from "@/lib/academic/icons";
import { nowIso } from "@/lib/data/ids";
import type { Tone } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { IconPicker, TonePicker } from "./pickers";

/** "7,5" → 7.5; vazio → undefined. */
export function parseNumber(s: string): number | undefined {
  const t = s.trim().replace(",", ".");
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}
const numText = (n?: number) => (n === undefined ? "" : String(n).replace(".", ","));

type Close = { onClose: () => void };

export function ProgramDialog({ item, onClose, onCreated }: Close & { item?: Programa; onCreated?: (id: string) => void }) {
  const [nome, setNome] = useState(item?.nome ?? "");
  const [tipo, setTipo] = useState(item?.tipo ?? "graduacao");
  const [instituicao, setInstituicao] = useState(item?.instituicao ?? "");
  const [observacoes, setObservacoes] = useState(item?.observacoes ?? "");
  const save = () => {
    if (!nome.trim()) return;
    const data = { nome: nome.trim(), tipo, instituicao: instituicao.trim(), observacoes, atualizadoEm: nowIso() };
    if (item) programas.update(item.id, data);
    else {
      const id = programas.add({ ...data, ordem: nextOrder(programas.all()), arquivado: false, criadoEm: nowIso() });
      onCreated?.(id);
    }
    onClose();
  };
  return (
    <Dialog
      open
      title={item ? "Editar curso" : "Novo curso"}
      description="Graduação, residência, especialização, concurso… A mesma estrutura serve para todos."
      onClose={onClose}
      onSubmit={save}
      footer={<DialogActions onCancel={onClose} disabled={!nome.trim()} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nome" htmlFor="prog-nome">
            <TextInput id="prog-nome" value={nome} maxLength={120} required placeholder="Ex.: Fonoaudiologia" onChange={(e) => setNome(e.target.value)} />
          </Field>
        </div>
        <Field label="Tipo" htmlFor="prog-tipo">
          <Select id="prog-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as Programa["tipo"])}>
            {PROGRAM_TYPES.map((t) => (
              <option key={t} value={t}>
                {PROGRAM_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Instituição" htmlFor="prog-inst" hint="Opcional.">
          <TextInput id="prog-inst" value={instituicao} maxLength={160} onChange={(e) => setInstituicao(e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Observações" htmlFor="prog-obs" hint="Opcional.">
            <TextArea id="prog-obs" value={observacoes} maxLength={4000} rows={3} onChange={(e) => setObservacoes(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

export function PeriodDialog({ item, programaId, onClose }: Close & { item?: Periodo; programaId: string }) {
  const siblings = periodos.all().filter((p) => p.programaId === programaId);
  const [nome, setNome] = useState(item?.nome ?? `${siblings.length + 1}º semestre`);
  const [status, setStatus] = useState(item?.status ?? (siblings.length === 0 ? "em-andamento" : "planejado"));
  const [inicio, setInicio] = useState(item?.inicio ?? "");
  const [fim, setFim] = useState(item?.fim ?? "");
  const invalidDates = !!inicio && !!fim && fim < inicio;
  const save = () => {
    if (!nome.trim() || invalidDates) return;
    const data = { nome: nome.trim(), status, inicio, fim, atualizadoEm: nowIso() };
    if (item) periodos.update(item.id, data);
    else periodos.add({ ...data, programaId, ordem: nextOrder(siblings), criadoEm: nowIso() });
    onClose();
  };
  return (
    <Dialog
      open
      title={item ? "Editar semestre" : "Novo semestre"}
      description="Também serve para ano, módulo, trimestre ou fase do curso."
      onClose={onClose}
      onSubmit={save}
      footer={<DialogActions onCancel={onClose} disabled={!nome.trim() || invalidDates} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="per-nome">
          <TextInput id="per-nome" value={nome} maxLength={120} required onChange={(e) => setNome(e.target.value)} />
        </Field>
        <Field label="Situação" htmlFor="per-status">
          <Select id="per-status" value={status} onChange={(e) => setStatus(e.target.value as Periodo["status"])}>
            {PERIOD_STATUS.map((s) => (
              <option key={s} value={s}>
                {PERIOD_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Início" htmlFor="per-inicio" hint="Opcional.">
          <TextInput id="per-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </Field>
        <Field label="Fim" htmlFor="per-fim" hint={invalidDates ? <span className="text-danger">O fim vem antes do início.</span> : "Opcional."}>
          <TextInput id="per-fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function SubjectDialog({ item, periodoId, onClose, onCreated }: Close & { item?: Disciplina; periodoId: string; onCreated?: (id: string) => void }) {
  const allPeriods = periodos.useAll();
  const allProgramas = programas.useAll();
  const allProfs = professores.useAll();
  const [nome, setNome] = useState(item?.nome ?? "");
  const [codigo, setCodigo] = useState(item?.codigo ?? "");
  const [perId, setPerId] = useState(item?.periodoId ?? periodoId);
  const [cor, setCor] = useState<Tone>(item?.cor ?? (["lilas", "rosa", "salvia", "azul", "bege"] as Tone[])[disciplinas.all().length % 5]);
  const [icone, setIcone] = useState(item?.icone ?? SUBJECT_ICON_KEYS[0]);
  const [carga, setCarga] = useState(numText(item?.cargaHoraria));
  const [profIds, setProfIds] = useState<string[]>(item?.professorIds ?? []);
  const [descricao, setDescricao] = useState(item?.descricao ?? "");
  const [novoProf, setNovoProf] = useState("");

  const addProf = () => {
    const n = novoProf.trim();
    if (!n) return;
    const id = professores.add({ nome: n, contato: "", observacoes: "", criadoEm: nowIso(), atualizadoEm: nowIso() });
    setProfIds((l) => [...l, id]);
    setNovoProf("");
  };
  const save = () => {
    if (!nome.trim()) return;
    const per = allPeriods.find((p) => p.id === perId);
    const data = {
      nome: nome.trim(),
      codigo: codigo.trim(),
      periodoId: perId,
      programaId: per?.programaId ?? "",
      cor,
      icone,
      cargaHoraria: parseNumber(carga),
      professorIds: profIds,
      descricao,
      atualizadoEm: nowIso(),
    };
    if (item) disciplinas.update(item.id, data);
    else {
      const id = disciplinas.add({
        ...data,
        arquivada: false,
        ordem: nextOrder(disciplinas.all().filter((d) => d.periodoId === perId)),
        ultimoAcesso: "",
        criadoEm: nowIso(),
      });
      onCreated?.(id);
    }
    onClose();
  };
  return (
    <Dialog
      open
      size="lg"
      title={item ? "Editar disciplina" : "Nova disciplina"}
      onClose={onClose}
      onSubmit={save}
      footer={<DialogActions onCancel={onClose} disabled={!nome.trim()} />}
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <div className="sm:col-span-4">
          <Field label="Nome" htmlFor="disc-nome">
            <TextInput id="disc-nome" value={nome} maxLength={160} required placeholder="Ex.: Semiologia e Semiotécnica" onChange={(e) => setNome(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Código" htmlFor="disc-cod" hint="Opcional.">
            <TextInput id="disc-cod" value={codigo} maxLength={40} onChange={(e) => setCodigo(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-4">
          <Field label="Semestre" htmlFor="disc-per">
            <Select id="disc-per" value={perId} onChange={(e) => setPerId(e.target.value)}>
              {allProgramas.map((pg) => (
                <optgroup key={pg.id} label={pg.nome}>
                  {allPeriods
                    .filter((p) => p.programaId === pg.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Carga horária (h)" htmlFor="disc-ch" hint="Opcional.">
            <TextInput id="disc-ch" inputMode="decimal" value={carga} onChange={(e) => setCarga(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-6">
          <p className="mb-1.5 text-[13px] font-medium text-text">Cor</p>
          <TonePicker value={cor} onChange={setCor} />
        </div>
        <div className="sm:col-span-6">
          <p className="mb-1.5 text-[13px] font-medium text-text">Ícone</p>
          <IconPicker value={icone} tone={cor} onChange={setIcone} />
        </div>
        <fieldset className="sm:col-span-6">
          <legend className="mb-1.5 text-[13px] font-medium text-text">Professores</legend>
          {allProfs.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {allProfs.map((p) => {
                const on = profIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setProfIds((l) => (on ? l.filter((x) => x !== p.id) : [...l, p.id]))}
                    className={cn(
                      "inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] transition",
                      on ? "border-accent bg-accent-soft text-text" : "border-border text-muted hover:bg-surface-2",
                    )}
                  >
                    {p.nome}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex gap-2">
            <TextInput
              aria-label="Nome de um novo professor"
              placeholder="Adicionar professor"
              value={novoProf}
              maxLength={120}
              onChange={(e) => setNovoProf(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addProf();
                }
              }}
            />
            <Button variant="outline" onClick={addProf} disabled={!novoProf.trim()}>
              <Plus className="size-4" aria-hidden />
              Adicionar
            </Button>
          </div>
        </fieldset>
        <div className="sm:col-span-6">
          <Field label="Descrição ou ementa" htmlFor="disc-desc" hint="Opcional.">
            <TextArea id="disc-desc" value={descricao} maxLength={8000} rows={4} onChange={(e) => setDescricao(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

export function ProfessorDialog({ item, onClose }: Close & { item?: Professor }) {
  const [nome, setNome] = useState(item?.nome ?? "");
  const [contato, setContato] = useState(item?.contato ?? "");
  const [observacoes, setObservacoes] = useState(item?.observacoes ?? "");
  const save = () => {
    if (!nome.trim()) return;
    const data = { nome: nome.trim(), contato: contato.trim(), observacoes, atualizadoEm: nowIso() };
    if (item) professores.update(item.id, data);
    else professores.add({ ...data, criadoEm: nowIso() });
    onClose();
  };
  return (
    <Dialog open title={item ? "Editar professor" : "Novo professor"} onClose={onClose} onSubmit={save} footer={<DialogActions onCancel={onClose} disabled={!nome.trim()} />}>
      <div className="grid gap-4">
        <Field label="Nome" htmlFor="prof-nome">
          <TextInput id="prof-nome" value={nome} maxLength={120} required onChange={(e) => setNome(e.target.value)} />
        </Field>
        <Field label="Contato" htmlFor="prof-contato" hint="Opcional: e-mail institucional, sala, horário de atendimento.">
          <TextInput id="prof-contato" value={contato} maxLength={200} onChange={(e) => setContato(e.target.value)} />
        </Field>
        <Field label="Observações" htmlFor="prof-obs" hint="Opcional.">
          <TextArea id="prof-obs" value={observacoes} maxLength={2000} rows={3} onChange={(e) => setObservacoes(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function UnitDialog({ item, disciplinaId, onClose }: Close & { item?: Unidade; disciplinaId: string }) {
  const siblings = unidades.all().filter((u) => u.disciplinaId === disciplinaId);
  const [nome, setNome] = useState(item?.nome ?? "");
  const [descricao, setDescricao] = useState(item?.descricao ?? "");
  const save = () => {
    if (!nome.trim()) return;
    const data = { nome: nome.trim(), descricao, atualizadoEm: nowIso() };
    if (item) unidades.update(item.id, data);
    else unidades.add({ ...data, disciplinaId, ordem: nextOrder(siblings), criadoEm: nowIso() });
    onClose();
  };
  return (
    <Dialog
      open
      title={item ? "Editar unidade" : "Nova unidade"}
      description="Unidade temática, módulo ou assunto que agrupa aulas."
      onClose={onClose}
      onSubmit={save}
      footer={<DialogActions onCancel={onClose} disabled={!nome.trim()} />}
    >
      <div className="grid gap-4">
        <Field label="Nome" htmlFor="uni-nome">
          <TextInput id="uni-nome" value={nome} maxLength={160} required placeholder="Ex.: Sinais vitais" onChange={(e) => setNome(e.target.value)} />
        </Field>
        <Field label="Descrição" htmlFor="uni-desc" hint="Opcional.">
          <TextArea id="uni-desc" value={descricao} maxLength={4000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function LessonDialog({
  item,
  disciplinaId,
  unidadeId = "",
  onClose,
  extra,
}: Close & { item?: Aula; disciplinaId: string; unidadeId?: string; extra?: React.ReactNode }) {
  const units = unidades.useAll().filter((u) => u.disciplinaId === disciplinaId);
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [uniId, setUniId] = useState(item?.unidadeId ?? unidadeId);
  const [data, setData] = useState(item?.data ?? "");
  const [assuntos, setAssuntos] = useState(item?.assuntos ?? "");
  const [status, setStatus] = useState<LessonStatus>(item?.status ?? "pendente");
  const [anotacoes, setAnotacoes] = useState(item?.anotacoes ?? "");
  const save = () => {
    if (!titulo.trim()) return;
    const body = { titulo: titulo.trim(), unidadeId: uniId, data, assuntos, status, anotacoes, atualizadoEm: nowIso() };
    if (item) aulas.update(item.id, body);
    else
      aulas.add({
        ...body,
        disciplinaId,
        ordem: nextOrder(aulas.all().filter((a) => a.disciplinaId === disciplinaId && a.unidadeId === uniId)),
        criadoEm: nowIso(),
      });
    onClose();
  };
  return (
    <Dialog
      open
      size="lg"
      title={item ? "Aula" : "Nova aula"}
      onClose={onClose}
      onSubmit={save}
      footer={<DialogActions onCancel={onClose} disabled={!titulo.trim()} />}
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <div className="sm:col-span-4">
          <Field label="Título" htmlFor="aula-titulo">
            <TextInput id="aula-titulo" value={titulo} maxLength={200} required placeholder="Ex.: Aferição de pressão arterial" onChange={(e) => setTitulo(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Data" htmlFor="aula-data" hint="Opcional.">
            <TextInput id="aula-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field label="Unidade" htmlFor="aula-uni">
            <Select id="aula-uni" value={uniId} onChange={(e) => setUniId(e.target.value)}>
              <option value="">Sem unidade</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset className="sm:col-span-3">
          <legend className="mb-1.5 text-[13px] font-medium text-text">Situação</legend>
          <div className="flex flex-wrap gap-1.5">
            {LESSON_STATUS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-3.5 text-[13px] transition",
                  status === s ? "border-accent bg-accent-soft text-text" : "border-border text-muted hover:bg-surface-2",
                )}
              >
                {LESSON_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-6">
          <Field label="Assuntos" htmlFor="aula-assuntos" hint="Tópicos da aula; usados também pela IA (Fase 4).">
            <TextArea id="aula-assuntos" value={assuntos} maxLength={4000} rows={3} onChange={(e) => setAssuntos(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-6">
          <Field label="Anotações" htmlFor="aula-notas">
            <TextArea id="aula-notas" value={anotacoes} maxLength={60000} rows={6} className="font-reading text-[14.5px]" onChange={(e) => setAnotacoes(e.target.value)} />
          </Field>
        </div>
        {extra && <div className="sm:col-span-6">{extra}</div>}
      </div>
    </Dialog>
  );
}

export function AssessmentDialog({ item, disciplinaId, onClose }: Close & { item?: Avaliacao; disciplinaId: string }) {
  const [tipo, setTipo] = useState(item?.tipo ?? "prova");
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [data, setData] = useState(item?.data ?? "");
  const [hora, setHora] = useState(item?.hora ?? "");
  const [conteudo, setConteudo] = useState(item?.conteudo ?? "");
  const [peso, setPeso] = useState(numText(item?.peso));
  const [nota, setNota] = useState(numText(item?.nota));
  const [notaMaxima, setNotaMaxima] = useState(numText(item?.notaMaxima ?? 10));
  const [concluida, setConcluida] = useState(item?.concluida ?? false);
  const [observacoes, setObservacoes] = useState(item?.observacoes ?? "");
  const tituloFinal = titulo.trim() || ASSESSMENT_TYPE_LABELS[tipo];
  const save = () => {
    const body = {
      tipo,
      titulo: tituloFinal,
      data,
      hora,
      conteudo,
      peso: parseNumber(peso),
      nota: parseNumber(nota),
      notaMaxima: parseNumber(notaMaxima),
      concluida,
      observacoes,
      atualizadoEm: nowIso(),
    };
    if (item) avaliacoes.update(item.id, body);
    else avaliacoes.add({ ...body, disciplinaId, criadoEm: nowIso() });
    onClose();
  };
  return (
    <Dialog open size="lg" title={item ? "Editar avaliação" : "Nova avaliação"} onClose={onClose} onSubmit={save} footer={<DialogActions onCancel={onClose} />}>
      <div className="grid gap-4 sm:grid-cols-6">
        <div className="sm:col-span-2">
          <Field label="Tipo" htmlFor="av-tipo">
            <Select id="av-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as Avaliacao["tipo"])}>
              {ASSESSMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ASSESSMENT_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-4">
          <Field label="Título" htmlFor="av-titulo">
            <TextInput id="av-titulo" value={titulo} maxLength={200} placeholder={`Ex.: ${ASSESSMENT_TYPE_LABELS[tipo]} 1`} onChange={(e) => setTitulo(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field label="Data" htmlFor="av-data">
            <TextInput id="av-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field label="Horário" htmlFor="av-hora" hint="Opcional.">
            <TextInput id="av-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-6">
          <Field label="Conteúdo cobrado" htmlFor="av-conteudo" hint="Opcional. O planejador usa para marcar as revisões.">
            <TextArea id="av-conteudo" value={conteudo} maxLength={8000} rows={3} onChange={(e) => setConteudo(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Peso" htmlFor="av-peso" hint="Opcional.">
            <TextInput id="av-peso" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Nota obtida" htmlFor="av-nota" hint="Depois da avaliação.">
            <TextInput id="av-nota" inputMode="decimal" value={nota} onChange={(e) => setNota(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Nota máxima" htmlFor="av-max">
            <TextInput id="av-max" inputMode="decimal" value={notaMaxima} onChange={(e) => setNotaMaxima(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center gap-2.5 text-[14px] text-text sm:col-span-6">
          <input type="checkbox" className="size-[18px] accent-[var(--accent)]" checked={concluida} onChange={(e) => setConcluida(e.target.checked)} />
          {tipo === "prova" ? "Já fiz esta prova" : "Já entreguei / apresentei"}
        </label>
        <div className="sm:col-span-6">
          <Field label="Observações" htmlFor="av-obs" hint="Opcional.">
            <TextArea id="av-obs" value={observacoes} maxLength={4000} rows={2} onChange={(e) => setObservacoes(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

/** Nova atividade (ou edição) de uma liga ou de um projeto de iniciação científica. */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { todayLocal, nowIso } from "@/lib/data/ids";
import { atividades, criarAtividades } from "@/lib/extra/store";
import { TIPOS_COM_DATA, TIPOS_LIGA, TIPOS_PROJETO, TIPO_ATIVIDADE_LABEL, type Atividade, type OrigemAtividade, type TipoAtividade } from "@/lib/extra/types";

const DESCRICAO: Partial<Record<TipoAtividade, { rotulo: string; dica?: string }>> = {
  reuniao: { rotulo: "Pauta e o que foi decidido", dica: "Dá para preencher antes (pauta) e completar depois (decisões e próximos passos)." },
  leitura: { rotulo: "Fichamento e notas", dica: "O que o texto traz de útil para o projeto." },
  anotacao: { rotulo: "Texto" },
  tarefa: { rotulo: "Detalhes" },
};

export function AtividadeDialog({
  origem,
  origemId,
  atividade,
  tipoInicial,
  onClose,
}: {
  origem: OrigemAtividade;
  origemId: string;
  atividade?: Atividade;
  tipoInicial?: TipoAtividade;
  onClose: () => void;
}) {
  const tipos = origem === "liga" ? TIPOS_LIGA : TIPOS_PROJETO;
  const [tipo, setTipo] = useState<TipoAtividade>(atividade?.tipo ?? tipoInicial ?? tipos[0]);
  const [titulo, setTitulo] = useState(atividade?.titulo ?? "");
  const [data, setData] = useState(atividade?.data ?? (tipoInicial === "anotacao" ? todayLocal() : ""));
  const [hora, setHora] = useState(atividade?.hora ?? "");
  const [duracao, setDuracao] = useState(atividade?.duracao ? String(atividade.duracao) : "");
  const [local, setLocal] = useState(atividade?.local ?? "");
  const [horas, setHoras] = useState(atividade?.horas ? String(atividade.horas).replace(".", ",") : "");
  const [link, setLink] = useState(atividade?.link ?? "");
  const [descricao, setDescricao] = useState(atividade?.descricao ?? "");
  const [repetirAte, setRepetirAte] = useState("");
  const comData = TIPOS_COM_DATA.includes(tipo);
  const encontro = comData && tipo !== "etapa";
  const horasN = horas.trim() ? Number(horas.replace(",", ".")) : 0;
  const linkOk = !link.trim() || /^https:\/\/\S+$/i.test(link.trim());
  const erro = !titulo.trim()
    ? ""
    : comData && !data
      ? "Informe a data."
      : !Number.isFinite(horasN) || horasN < 0 || horasN > 500
        ? "Carga horária inválida."
        : !linkOk
          ? "O link precisa começar com https://"
          : repetirAte && repetirAte <= data
            ? "A data final da repetição precisa ser depois da primeira."
            : "";
  const valido = !!titulo.trim() && !erro;

  const salvar = () => {
    if (!valido) return;
    const corpo = {
      origem,
      origemId,
      tipo,
      titulo: titulo.trim(),
      data,
      hora: comData ? hora : "",
      duracao: comData ? Math.max(0, Math.round(Number(duracao) || 0)) : 0,
      local: encontro ? local.trim() : "",
      descricao,
      horas: encontro || tipo === "acao" ? horasN : 0,
      link: tipo === "leitura" ? link.trim() : "",
    };
    if (atividade) atividades.update(atividade.id, { ...corpo, atualizadoEm: nowIso() });
    else criarAtividades({ ...corpo, concluido: false, presenca: "" }, encontro ? repetirAte : "");
    onClose();
  };

  const desc = DESCRICAO[tipo] ?? { rotulo: "Descrição" };
  return (
    <Dialog
      open
      title={atividade ? "Editar" : origem === "liga" ? "Nova atividade da liga" : "Novo registro do projeto"}
      onClose={onClose}
      onSubmit={salvar}
      footer={<DialogActions onCancel={onClose} submitLabel="Salvar" disabled={!valido} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="at-tipo">
          <Select id="at-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoAtividade)}>
            {tipos.map((t) => (
              <option key={t} value={t}>
                {TIPO_ATIVIDADE_LABEL[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={tipo === "leitura" ? "Referência" : "Título"} htmlFor="at-titulo" hint={tipo === "leitura" ? "Autor, título, ano (como for citar)." : undefined}>
          <TextInput id="at-titulo" value={titulo} maxLength={300} required onChange={(e) => setTitulo(e.target.value)} />
        </Field>
        <Field label={comData ? "Data" : tipo === "tarefa" ? "Prazo (opcional)" : "Data (opcional)"} htmlFor="at-data">
          <TextInput id="at-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
        {comData && (
          <Field label="Horário (opcional)" htmlFor="at-hora">
            <TextInput id="at-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Field>
        )}
        {encontro && (
          <>
            <Field label="Duração em minutos (opcional)" htmlFor="at-dur">
              <TextInput id="at-dur" type="number" min={0} max={1440} value={duracao} onChange={(e) => setDuracao(e.target.value)} />
            </Field>
            <Field label="Local (opcional)" htmlFor="at-local">
              <TextInput id="at-local" value={local} maxLength={200} placeholder="Sala, auditório ou link da chamada" onChange={(e) => setLocal(e.target.value)} />
            </Field>
            <Field label="Carga horária (opcional)" htmlFor="at-horas" hint="Horas que contam no certificado, ex.: 1,5.">
              <TextInput id="at-horas" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} />
            </Field>
            {!atividade && (
              <Field label="Repetir toda semana até (opcional)" htmlFor="at-rep" hint="Cria um encontro por semana, cada um com a própria presença.">
                <TextInput id="at-rep" type="date" value={repetirAte} min={data || undefined} onChange={(e) => setRepetirAte(e.target.value)} />
              </Field>
            )}
          </>
        )}
        {tipo === "leitura" && (
          <div className="sm:col-span-2">
            <Field label="Link (opcional)" htmlFor="at-link">
              <TextInput id="at-link" value={link} maxLength={1000} placeholder="https://" onChange={(e) => setLink(e.target.value)} />
            </Field>
          </div>
        )}
        <div className="sm:col-span-2">
          <Field label={desc.rotulo} htmlFor="at-desc" hint={desc.dica}>
            <TextArea id="at-desc" value={descricao} maxLength={8000} rows={tipo === "anotacao" ? 8 : 4} onChange={(e) => setDescricao(e.target.value)} />
          </Field>
        </div>
        {erro && (
          <p role="alert" className="text-[13px] text-danger sm:col-span-2">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

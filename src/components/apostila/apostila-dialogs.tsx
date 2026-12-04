import { useMemo, useState } from "react";
import { FileCode2, FileText } from "lucide-react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import type { Collection } from "@/lib/data/collection";
import { useSub } from "@/lib/apostila/store";
import { salvarSecao } from "@/lib/apostila/runner";
import { dadosMd } from "@/lib/apostila/render-md";
import { MAX_SECAO_CHARS, type Secao, type VersaoSecao } from "@/lib/apostila/types";
import { formatDateTime } from "@/lib/dates";
import { nowIso } from "@/lib/data/ids";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";
import { MaterialPicker } from "./material-picker";

type Cols = { secoes: Collection<Secao>; versoes: Collection<VersaoSecao> };

export function EditarSecaoDialog({ secao, cols, onClose }: { secao: Secao; cols: Cols; onClose: () => void }) {
  const [texto, setTexto] = useState(secao.markdown);
  const [titulo, setTitulo] = useState(secao.titulo);
  const [ver, setVer] = useState(false);
  const mudou = texto !== secao.markdown || titulo !== secao.titulo;
  const salvar = () => {
    if (!mudou) return onClose();
    salvarSecao(cols, secao.id, { ...secao, titulo: titulo.trim() || secao.titulo, markdown: texto.slice(0, MAX_SECAO_CHARS), editadoEm: nowIso() }, "edicao");
    onClose();
  };
  return (
    <Dialog
      open
      size="lg"
      title="Editar seção"
      description="O texto usa Markdown (## títulos, **negrito**, tabelas, > [!IMPORTANTE] quadros). A versão atual fica guardada no histórico."
      onClose={onClose}
      onSubmit={salvar}
      footer={<DialogActions onCancel={onClose} submitLabel="Salvar nova versão" disabled={!mudou} />}
    >
      <div className="flex flex-col gap-4">
        <Field label="Título" htmlFor="sec-titulo">
          <TextInput id="sec-titulo" value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} />
        </Field>
        <div className="flex gap-1" role="tablist" aria-label="Modo">
          <Button size="sm" variant={ver ? "ghost" : "soft"} onClick={() => setVer(false)} role="tab" aria-selected={!ver}>
            Texto
          </Button>
          <Button size="sm" variant={ver ? "soft" : "ghost"} onClick={() => setVer(true)} role="tab" aria-selected={ver}>
            Pré-visualizar
          </Button>
        </div>
        {ver ? (
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border p-4">
            <Markdown source={texto} idPrefix="previa" />
          </div>
        ) : (
          <TextArea aria-label="Texto da seção" rows={18} value={texto} maxLength={MAX_SECAO_CHARS} onChange={(e) => setTexto(e.target.value)} className="font-mono text-[13px] leading-relaxed" />
        )}
        <p className="text-[12px] text-muted">
          {texto.length.toLocaleString("pt-BR")} de {MAX_SECAO_CHARS.toLocaleString("pt-BR")} caracteres. Grifos cujo trecho deixar de existir continuam na lista de anotações.
        </p>
      </div>
    </Dialog>
  );
}

export function VersoesDialog({ apostilaId, secao, cols, onClose }: { apostilaId: string; secao: Secao; cols: Cols; onClose: () => void }) {
  const col = useSub<VersaoSecao>(apostilaId, "versoes");
  const todas = col.useAll();
  const loaded = col.useLoaded();
  const versoes = useMemo(() => todas.filter((v) => v.secaoId === secao.id), [todas, secao.id]);
  const [sel, setSel] = useState<string | null>(null);
  const v = versoes.find((x) => x.id === sel) ?? versoes[0];
  const MOTIVO = { edicao: "Antes de uma edição", regeneracao: "Antes de gerar de novo", complemento: "Antes de incorporar materiais", restauracao: "Antes de restaurar outra versão" };
  const restaurar = () => {
    if (!v) return;
    salvarSecao(cols, secao.id, { ...secao, titulo: v.titulo || secao.titulo, markdown: v.markdown, dados: v.dados, editadoEm: nowIso() }, "restauracao");
    onClose();
  };
  return (
    <Dialog
      open
      size="lg"
      title={`Versões anteriores — ${secao.titulo}`}
      description="Cada edição, regeneração ou incorporação guarda a versão anterior. Restaurar também guarda a atual."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={restaurar} disabled={!v}>
            Restaurar esta versão
          </Button>
        </>
      }
    >
      {!loaded ? (
        <p className="text-[14px] text-muted">Carregando…</p>
      ) : !versoes.length ? (
        <EmptyState title="Nenhuma versão anterior" description="Esta seção ainda não foi editada nem gerada de novo." />
      ) : (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-wrap gap-1.5" aria-label="Versões">
            {versoes.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setSel(x.id)}
                  className={cn("rounded-full border px-3 py-1 text-[12.5px]", x.id === v?.id ? "border-accent bg-accent-soft text-text" : "border-border text-muted hover:text-text")}
                >
                  {formatDateTime(x.criadoEm)} · {MOTIVO[x.motivo]}
                </button>
              </li>
            ))}
          </ul>
          {v && (
            <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border p-4">
              <Markdown source={v.dados ? dadosMd(v.titulo, v.dados) : v.markdown} idPrefix="versao" />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

export function NotaDialog({ inicial, citacao, onSave, onClose }: { inicial: string; citacao: string; onSave: (nota: string) => void; onClose: () => void }) {
  const [nota, setNota] = useState(inicial);
  return (
    <Dialog
      open
      title="Anotação"
      description={<span className="line-clamp-3 italic">“{citacao}”</span>}
      onClose={onClose}
      onSubmit={() => (onSave(nota.trim()), onClose())}
      footer={<DialogActions onCancel={onClose} />}
    >
      <TextArea aria-label="Sua anotação" rows={5} value={nota} maxLength={5000} onChange={(e) => setNota(e.target.value)} placeholder="O que você quer lembrar sobre este trecho?" />
    </Dialog>
  );
}

export function IncorporarDialog({ disciplinaId, jaIncluidos, onConfirm, onClose }: { disciplinaId: string; jaIncluidos: string[]; onConfirm: (ids: string[]) => void; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <Dialog
      open
      size="lg"
      title="Incorporar novos materiais"
      description="A IA analisa os materiais novos, acrescenta o que eles trazem às seções existentes (a versão anterior fica no histórico) e cria seções para assuntos novos. Questões e revisões não são refeitas: use “Gerar de novo” nelas, se quiser."
      onClose={onClose}
      onSubmit={() => ids.length && (onConfirm(ids), onClose())}
      footer={<DialogActions onCancel={onClose} submitLabel="Incorporar" disabled={!ids.length} />}
    >
      <MaterialPicker idPrefix="inc-mat" value={ids} onChange={setIds} disciplinaId={disciplinaId} excluir={jaIncluidos} />
    </Dialog>
  );
}

export function ExportarDialog({ onHtml, onMarkdown, onClose, msg }: { onHtml: () => void; onMarkdown: () => void; onClose: () => void; msg: string }) {
  return (
    <Dialog
      open
      title="Exportar apostila"
      onClose={onClose}
      footer={
        <Button variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onHtml} className="flex gap-3 rounded-2xl border border-border p-4 text-left transition hover:bg-surface-2/60">
          <FileCode2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <span>
            <span className="block text-[14px] font-medium text-text">Página HTML (para ler e imprimir)</span>
            <span className="block text-[12.5px] text-muted">Com tabelas, quadros e diagramas. Para PDF: abra o arquivo no navegador, Imprimir → Salvar como PDF.</span>
          </span>
        </button>
        <button type="button" onClick={onMarkdown} className="flex gap-3 rounded-2xl border border-border p-4 text-left transition hover:bg-surface-2/60">
          <FileText className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <span>
            <span className="block text-[14px] font-medium text-text">Markdown (.md)</span>
            <span className="block text-[12.5px] text-muted">Texto puro, para editar em outros programas (Obsidian, Notion, Typora…). Diagramas ficam como código Mermaid.</span>
          </span>
        </button>
        {msg && (
          <p className="text-[13px] text-muted" role="status">
            {msg}
          </p>
        )}
      </div>
    </Dialog>
  );
}

export function RenomearDialog({ titulo, onSave, onClose }: { titulo: string; onSave: (t: string) => void; onClose: () => void }) {
  const [t, setT] = useState(titulo);
  return (
    <Dialog open title="Renomear apostila" onClose={onClose} onSubmit={() => t.trim() && (onSave(t.trim()), onClose())} footer={<DialogActions onCancel={onClose} disabled={!t.trim()} />}>
      <Field label="Título" htmlFor="ap-titulo">
        <TextInput id="ap-titulo" value={t} maxLength={200} onChange={(e) => setT(e.target.value)} />
      </Field>
    </Dialog>
  );
}

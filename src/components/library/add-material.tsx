import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Link2, Loader2, NotebookPen, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { getAssets } from "@/platform/assets";
import { materiais, parseTags, formatBytes } from "@/lib/library/store";
import { ACCEPT, planFor, uploadMaterial, type UploadPreset } from "@/lib/library/upload";
import { MAX_NOTE_CHARS } from "@/lib/library/types";
import { nowIso } from "@/lib/data/ids";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { SubjectLessonSelect } from "./subject-select";

type Which = "arquivo" | "link" | "nota" | null;

/** Botões "Enviar arquivos", "Link" e "Anotação", com as janelas correspondentes. */
export function AddMaterialButtons({ preset = {}, compact }: { preset?: UploadPreset; compact?: boolean }) {
  const [open, setOpen] = useState<Which>(null);
  const size = compact ? "sm" : "md";
  return (
    <>
      <Button size={size} onClick={() => setOpen("arquivo")}>
        <Upload className="size-4" aria-hidden />
        {compact ? (
          "Arquivo"
        ) : (
          <>
            <span className="sm:hidden">Arquivos</span>
            <span className="hidden sm:inline">Enviar arquivos</span>
          </>
        )}
      </Button>
      <Button size={size} variant="outline" onClick={() => setOpen("link")}>
        <Link2 className="size-4" aria-hidden />
        Link
      </Button>
      <Button size={size} variant="outline" onClick={() => setOpen("nota")}>
        <NotebookPen className="size-4" aria-hidden />
        Anotação
      </Button>
      {open === "arquivo" && <UploadDialog preset={preset} onClose={() => setOpen(null)} />}
      {open === "link" && <LinkDialog preset={preset} onClose={() => setOpen(null)} />}
      {open === "nota" && <NoteDialog preset={preset} onClose={() => setOpen(null)} />}
    </>
  );
}

type Item = { key: string; file: File; status: "aguardando" | "enviando" | "pronto" | "erro" | "recusado"; message: string; id?: string };

function toItems(files: FileList | File[]): Item[] {
  return Array.from(files).map((file, i): Item => {
    const plan = planFor(file);
    return {
      key: `${Date.now()}-${i}-${file.name}`,
      file,
      status: plan.ok ? "aguardando" : "recusado",
      message: plan.ok ? (plan.note ?? "") : plan.reason,
    };
  });
}

export function UploadDialog({ preset, onClose, initialFiles }: { preset: UploadPreset; onClose: () => void; initialFiles?: File[] }) {
  const [items, setItems] = useState<Item[]>(() => (initialFiles ? toItems(initialFiles) : []));
  const [target, setTarget] = useState({ disciplinaId: preset.disciplinaId ?? "", aulaId: preset.aulaId ?? "" });
  const [tags, setTags] = useState("");
  const [phase, setPhase] = useState<"escolher" | "enviando" | "concluido">("escolher");
  const [canUpload, setCanUpload] = useState<boolean | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getAssets().then((a) => setCanUpload(!!a));
  }, []);

  const addFiles = (files: FileList | File[]) => {
    const next = toItems(files);
    setItems((l) => [...l, ...next]);
  };

  const set = (key: string, patch: Partial<Item>) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const ready = items.filter((i) => i.status === "aguardando");

  async function start() {
    setPhase("enviando");
    const etiquetas = parseTags(tags);
    for (const it of ready) {
      set(it.key, { status: "enviando", message: "Preparando…" });
      try {
        const id = await uploadMaterial(it.file, { ...target, etiquetas }, (msg) => set(it.key, { message: msg }));
        const m = materiais.get(id);
        set(it.key, {
          status: "pronto",
          id,
          message:
            m?.textoStatus === "sem-texto"
              ? "Guardado. Sem texto selecionável (talvez escaneado): a busca não acha o conteúdo."
              : m?.textoStatus === "erro"
                ? "Guardado, mas o texto não pôde ser extraído. Você pode tentar de novo na página do material."
                : "Guardado.",
        });
      } catch (e) {
        set(it.key, { status: "erro", message: e instanceof Error ? e.message : "Falha no envio." });
      }
    }
    setPhase("concluido");
  }

  const done = items.filter((i) => i.status === "pronto");
  return (
    <Dialog
      open
      size="lg"
      title="Enviar arquivos"
      description="PDF, imagens, vídeos curtos e textos ficam guardados (até 20 MB cada). De Word e PowerPoint, só o texto."
      onClose={phase === "enviando" ? () => {} : onClose}
      footer={
        phase === "escolher" ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={start} disabled={!ready.length || !canUpload}>
              Enviar {ready.length > 0 ? `${ready.length} arquivo(s)` : ""}
            </Button>
          </>
        ) : (
          <>
            {phase === "concluido" && done.length === 1 && (
              <Button variant="outline" onClick={() => (onClose(), navigate(href("material", done[0].id!)))}>
                Abrir material
              </Button>
            )}
            <Button onClick={onClose} disabled={phase === "enviando"}>
              {phase === "enviando" ? "Enviando…" : "Concluir"}
            </Button>
          </>
        )
      }
    >
      {canUpload === false && (
        <p className="mb-4 flex gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] text-text">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />O envio de arquivos só funciona com a plataforma aberta no claude.ai, na
          conta dona da plataforma.
        </p>
      )}
      {phase === "escolher" && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
          }}
          className={cn(
            "mb-4 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition",
            dragging ? "border-accent bg-accent-soft/50" : "border-border",
          )}
        >
          <Upload className="size-6 text-muted" aria-hidden />
          <p className="text-[14px] text-text">Arraste os arquivos para cá</p>
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            Escolher arquivos
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {items.length > 0 && (
        <ul className="mb-5 flex flex-col gap-1.5" aria-live="polite">
          {items.map((it) => (
            <li key={it.key} className="flex items-start gap-2.5 rounded-xl border border-border px-3 py-2">
              <StatusIcon status={it.status} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-text">{it.file.name}</p>
                <p className={cn("text-[12px] leading-relaxed", it.status === "erro" || it.status === "recusado" ? "text-danger" : "text-muted")}>
                  {[formatBytes(it.file.size), it.message].filter(Boolean).join(" · ")}
                </p>
              </div>
              {phase === "escolher" && (
                <button
                  type="button"
                  className="inline-flex size-7 items-center justify-center rounded-full text-muted hover:bg-surface-2"
                  aria-label={`Tirar ${it.file.name} da lista`}
                  onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {phase === "escolher" && (
        <div className="flex flex-col gap-4">
          <SubjectLessonSelect idPrefix="up" disciplinaId={target.disciplinaId} aulaId={target.aulaId} onChange={setTarget} />
          <Field label="Etiquetas" htmlFor="up-tags" hint="Separadas por vírgula. Ex.: sinais vitais, prova 1">
            <TextInput id="up-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
          </Field>
          <p className="text-[12px] leading-relaxed text-muted">
            Não envie documentos com dados reais identificáveis de pacientes (nomes, prontuários, fotos).
          </p>
        </div>
      )}
    </Dialog>
  );
}

function StatusIcon({ status }: { status: Item["status"] }) {
  if (status === "pronto") return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-salvia" aria-label="Enviado" />;
  if (status === "enviando") return <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted" aria-label="Enviando" />;
  if (status === "erro" || status === "recusado") return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Não enviado" />;
  return <span className="mt-1 size-3 shrink-0 rounded-full border-2 border-border" aria-label="Aguardando" />;
}

function baseMaterial(preset: UploadPreset) {
  const now = nowIso();
  return {
    assetId: "",
    arquivoNome: "",
    contentType: "",
    tamanho: 0,
    textoAssetId: "",
    textoCaracteres: 0,
    textoOrigem: "arquivo" as const,
    iaPaginas: 0,
    paginas: 0,
    etiquetas: preset.etiquetas ?? [],
    favorito: false,
    ultimoAcesso: "",
    criadoEm: now,
    atualizadoEm: now,
  };
}

export function LinkDialog({ preset, onClose }: { preset: UploadPreset; onClose: () => void }) {
  const [titulo, setTitulo] = useState("");
  const [url, setUrl] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tags, setTags] = useState("");
  const [target, setTarget] = useState({ disciplinaId: preset.disciplinaId ?? "", aulaId: preset.aulaId ?? "" });
  const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : url.trim() ? `https://${url.trim()}` : "";
  const valid = /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(normalized);
  const save = () => {
    if (!valid) return;
    materiais.add({
      ...baseMaterial(preset),
      titulo: titulo.trim() || normalized.replace(/^https?:\/\//, "").slice(0, 120),
      tipo: "link",
      url: normalized,
      conteudo: "",
      descricao,
      textoStatus: "nao-se-aplica",
      etiquetas: parseTags(tags),
      ...target,
    });
    onClose();
  };
  return (
    <Dialog open size="lg" title="Adicionar link" description="Artigo, protocolo, vídeo, página de referência…" onClose={onClose} onSubmit={save} footer={<DialogActions onCancel={onClose} disabled={!valid} />}>
      <div className="flex flex-col gap-4">
        <Field label="Endereço" htmlFor="link-url" hint={url && !valid ? <span className="text-danger">Endereço inválido.</span> : undefined}>
          <TextInput id="link-url" type="url" inputMode="url" value={url} placeholder="https://" required onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <Field label="Título" htmlFor="link-titulo" hint="Opcional.">
          <TextInput id="link-titulo" value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} />
        </Field>
        <Field label="Descrição" htmlFor="link-desc" hint="Opcional: do que se trata, por que é útil.">
          <TextArea id="link-desc" value={descricao} maxLength={4000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
        </Field>
        <SubjectLessonSelect idPrefix="link" disciplinaId={target.disciplinaId} aulaId={target.aulaId} onChange={setTarget} />
        <Field label="Etiquetas" htmlFor="link-tags" hint="Separadas por vírgula.">
          <TextInput id="link-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function NoteDialog({ preset, onClose }: { preset: UploadPreset; onClose: () => void }) {
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [tags, setTags] = useState("");
  const [target, setTarget] = useState({ disciplinaId: preset.disciplinaId ?? "", aulaId: preset.aulaId ?? "" });
  const save = () => {
    if (!titulo.trim()) return;
    materiais.add({
      ...baseMaterial(preset),
      titulo: titulo.trim(),
      tipo: "nota",
      url: "",
      conteudo,
      descricao: "",
      textoStatus: "nao-se-aplica",
      etiquetas: parseTags(tags),
      ...target,
    });
    onClose();
  };
  return (
    <Dialog open size="lg" title="Nova anotação" onClose={onClose} onSubmit={save} footer={<DialogActions onCancel={onClose} disabled={!titulo.trim()} />}>
      <div className="flex flex-col gap-4">
        <Field label="Título" htmlFor="nota-titulo">
          <TextInput id="nota-titulo" value={titulo} maxLength={200} required onChange={(e) => setTitulo(e.target.value)} />
        </Field>
        <Field label="Texto" htmlFor="nota-texto" hint={`${conteudo.length.toLocaleString("pt-BR")} de ${MAX_NOTE_CHARS.toLocaleString("pt-BR")} caracteres`}>
          <TextArea
            id="nota-texto"
            value={conteudo}
            maxLength={MAX_NOTE_CHARS}
            rows={10}
            className="font-reading text-[15px]"
            onChange={(e) => setConteudo(e.target.value)}
          />
        </Field>
        <SubjectLessonSelect idPrefix="nota" disciplinaId={target.disciplinaId} aulaId={target.aulaId} onChange={setTarget} />
        <Field label="Etiquetas" htmlFor="nota-tags" hint="Separadas por vírgula.">
          <TextInput id="nota-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

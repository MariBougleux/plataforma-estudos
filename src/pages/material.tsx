import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, ExternalLink, Loader2, Pencil, RefreshCw, Star, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { KindIcon } from "@/components/library/kind-icon";
import { PdfViewer } from "@/components/library/pdf-viewer";
import { SubjectLessonSelect } from "@/components/library/subject-select";
import { aulas, disciplinas } from "@/lib/academic/store";
import { formatBytes, materiais, parseTags } from "@/lib/library/store";
import { deleteMaterial, loadExtractedText, retryExtraction } from "@/lib/library/upload";
import { takePendingPage } from "@/lib/library/open";
import { MATERIAL_KIND_LABELS, MAX_NOTE_CHARS, type ExtractedText, type Material } from "@/lib/library/types";
import { assetUrl, fetchAsset } from "@/platform/assets";
import { saveFile } from "@/platform/files";
import { formatDateTime } from "@/lib/dates";
import { nowIso } from "@/lib/data/ids";
import { href, navigate } from "@/lib/router";
import { Sparkles, Square } from "lucide-react";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { lerComIa, type OcrProgress } from "@/lib/library/ocr";
import { precisaLeitura, utilizavel } from "@/lib/apostila/plan";
import { novoEstudoCom } from "@/lib/apostila/preselecao";
import { apostilas } from "@/lib/apostila/store";
import { tierFor } from "@/lib/preferences/store";
import { aiErrorMessage, isCancelled } from "@/platform/ai";

export default function MaterialPage({ id }: { id: string }) {
  const loaded = materiais.useLoaded();
  const m = materiais.useItem(id);
  const d = disciplinas.useItem(m?.disciplinaId || undefined);
  const a = aulas.useItem(m?.aulaId || undefined);
  const [dlg, setDlg] = useState<"editar" | "excluir" | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [startPage] = useState(() => takePendingPage(id));

  const exists = !!m;
  useEffect(() => {
    const cur = materiais.get(id);
    if (cur && (!cur.ultimoAcesso || Date.now() - new Date(cur.ultimoAcesso).getTime() > 60_000)) materiais.update(id, { ultimoAcesso: nowIso() });
  }, [id, exists]);

  if (!m) return loaded ? <NotFound what="Material" backHref={href("biblioteca")} backLabel="Voltar para a Biblioteca" /> : <LoadingBlock />;

  const download = async () => {
    setBusy(true);
    setMsg("");
    try {
      const blob = await (await fetchAsset(m.assetId)).blob();
      const r = await saveFile(m.arquivoNome || `${m.titulo}`, blob);
      setMsg(r.ok ? "" : r.message);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não foi possível baixar.");
    } finally {
      setBusy(false);
    }
  };
  const retry = async () => {
    setBusy(true);
    setMsg("Extraindo o texto…");
    try {
      await retryExtraction(m, setMsg);
      setMsg("Texto extraído.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não foi possível extrair o texto.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Breadcrumbs items={[{ label: "Biblioteca", href: href("biblioteca") }, { label: m.titulo }]} />
      <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start">
        <KindIcon kind={m.tipo} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] leading-tight font-medium break-words text-text sm:text-[28px]">{m.titulo}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <span>{MATERIAL_KIND_LABELS[m.tipo]}</span>
            {m.paginas > 0 && <span>· {m.paginas} {m.tipo === "slides" ? "slides" : "páginas"}</span>}
            {m.tamanho > 0 && <span>· {formatBytes(m.tamanho)}</span>}
            {d && (
              <>
                ·{" "}
                <a href={href("disciplina", d.id)} className="text-accent hover:underline">
                  {d.nome}
                </a>
              </>
            )}
            {a && <span>· {a.titulo}</span>}
            <span>· enviado em {formatDateTime(m.criadoEm)}</span>
          </p>
          {m.etiquetas.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-1">
              {m.etiquetas.map((t) => (
                <Badge key={t} tone="bege">
                  {t}
                </Badge>
              ))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {m.tipo === "link" && m.url && (
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-surface hover:opacity-90 dark:text-bg">
              <ExternalLink className="size-4" aria-hidden />
              Abrir link
            </a>
          )}
          {m.assetId && (
            <Button variant="outline" onClick={download} disabled={busy}>
              <Download className="size-4" aria-hidden />
              Baixar
            </Button>
          )}
          {utilizavel(m) && (
            <Button variant="soft" onClick={() => novoEstudoCom({ materialIds: [m.id], disciplinaId: m.disciplinaId })}>
              <Sparkles className="size-4" aria-hidden />
              Gerar estudo
            </Button>
          )}
          <IconButton label={m.favorito ? "Tirar dos favoritos" : "Marcar como favorito"} aria-pressed={m.favorito} onClick={() => materiais.update(m.id, { favorito: !m.favorito })} className={m.favorito ? "text-bege" : ""}>
            <Star className="size-4" fill={m.favorito ? "currentColor" : "none"} aria-hidden />
          </IconButton>
          <IconButton label="Editar informações" onClick={() => setDlg("editar")}>
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Excluir material" tone="danger" onClick={() => setDlg("excluir")}>
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
        </div>
      </header>

      {msg && (
        <p className="mb-4 text-[13px] text-text" role="status">
          {msg}
        </p>
      )}
      {precisaLeitura(m) ? <LeituraIa m={m} /> : <TextStatusNotice m={m} onRetry={retry} busy={busy} />}
      {m.textoOrigem !== "arquivo" && m.textoStatus === "ok" && (
        <Notice>
          O texto deste {m.tipo === "imagem" ? "arquivo" : "PDF"} foi {m.textoOrigem === "misto" ? "completado" : "lido"} pela IA a partir das imagens: pode conter erros de leitura.
          Confira trechos importantes no original.
        </Notice>
      )}
      <ApostilasDoMaterial id={m.id} />
      {m.descricao && m.tipo !== "link" && <p className="mb-5 max-w-3xl text-[14.5px] leading-relaxed whitespace-pre-wrap text-text">{m.descricao}</p>}

      {m.assetId && <ArquivoAusente key={m.assetId} assetId={m.assetId} />}
      <MaterialBody m={m} startPage={startPage} />

      {dlg === "editar" && <EditMaterialDialog m={m} onClose={() => setDlg(null)} />}
      {dlg === "excluir" && (
        <ConfirmDialog
          title={`Excluir “${m.titulo}”?`}
          message={m.assetId ? "O arquivo guardado e o texto extraído serão apagados. Esta ação não pode ser desfeita." : "Esta ação não pode ser desfeita."}
          onConfirm={() => {
            void deleteMaterial(m);
            navigate(href("biblioteca"));
          }}
          onClose={() => setDlg(null)}
        />
      )}
    </>
  );
}

function TextStatusNotice({ m, onRetry, busy }: { m: Material; onRetry: () => void; busy: boolean }) {
  const canRetry = !!m.assetId && (m.tipo === "pdf" || m.tipo === "texto");
  if (m.textoStatus === "sem-texto")
    return (
      <Notice>
        Este arquivo não tem texto selecionável (provavelmente é escaneado ou feito de imagens). A busca não encontra o conteúdo dele.
      </Notice>
    );
  if (m.textoStatus === "erro" || m.textoStatus === "pendente")
    return (
      <Notice>
        {m.textoStatus === "erro" ? "O texto deste arquivo não foi extraído." : "O texto deste arquivo ainda não foi extraído."} Sem ele, a busca não encontra o
        conteúdo.
        {canRetry && (
          <Button size="sm" variant="outline" className="ml-2" onClick={onRetry} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
            Extrair agora
          </Button>
        )}
      </Notice>
    );
  if (m.tipo === "documento" || m.tipo === "slides")
    return <Notice>Do arquivo do {m.tipo === "slides" ? "PowerPoint" : "Word"}, só o texto foi guardado. Para ter o arquivo com imagens, exporte como PDF e envie.</Notice>;
  return null;
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-5 flex max-w-3xl flex-wrap items-center gap-2 rounded-xl bg-bege-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-text">
      <AlertTriangle className="size-4 shrink-0 text-bege" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
    </p>
  );
}

function MaterialBody({ m, startPage }: { m: Material; startPage: number }) {
  if (m.tipo === "pdf" && m.assetId) return <PdfViewer assetId={m.assetId} initialPage={startPage} />;
  if (m.tipo === "imagem" && m.assetId)
    return (
      <Card className="flex justify-center p-3">
        <img src={assetUrl(m.assetId)} alt={m.titulo} className="max-h-[80dvh] max-w-full rounded-lg object-contain" />
      </Card>
    );
  if (m.tipo === "video" && m.assetId)
    return (
      <Card className="p-3">
        <video src={assetUrl(m.assetId)} controls className="max-h-[80dvh] w-full rounded-lg" />
      </Card>
    );
  if (m.tipo === "nota") return <NoteEditor m={m} />;
  if (m.tipo === "link")
    return (
      <Card className="max-w-3xl">
        <p className="text-[13px] text-muted">Endereço</p>
        <p className="mt-1 text-[14.5px] break-all text-text">{m.url}</p>
        {m.descricao && <p className="mt-4 text-[14.5px] leading-relaxed whitespace-pre-wrap text-text">{m.descricao}</p>}
        <p className="mt-4 text-[12.5px] text-muted">A plataforma não abre outros sites dentro dela; o link abre numa nova aba.</p>
      </Card>
    );
  return <ExtractedTextView m={m} />;
}

/** Avisa quando o arquivo não está mais guardado (ex.: material que voltou de um backup). */
function ArquivoAusente({ assetId }: { assetId: string }) {
  const [ausente, setAusente] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    // Só o status interessa: a resposta chega com os cabeçalhos e o download é cancelado em seguida.
    fetch(assetUrl(assetId), { signal: ctrl.signal })
      .then((r) => {
        setAusente(r.status === 404);
        ctrl.abort();
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [assetId]);
  if (!ausente) return null;
  return (
    <p role="status" className="mb-4 max-w-3xl rounded-xl bg-bege-soft px-4 py-3 text-[13.5px] leading-relaxed text-text" data-arquivo-ausente>
      O arquivo deste material não está guardado nesta plataforma. Isso acontece com materiais que voltaram de um backup, porque o backup não leva
      os arquivos. Envie o arquivo de novo pela Biblioteca; este cadastro continua com as anotações e as ligações que já tinha.
    </p>
  );
}

/** Mostra o texto extraído (Word, PowerPoint, arquivos de texto). */
function ExtractedTextView({ m }: { m: Material }) {
  const [text, setText] = useState<ExtractedText | null | "carregando">("carregando");
  useEffect(() => {
    let alive = true;
    setText("carregando");
    loadExtractedText(m).then((t) => alive && setText(t));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recarrega só quando o arquivo de texto muda, não a cada edição do material
  }, [m.textoAssetId]);
  if (text === "carregando") return <LoadingBlock label="Carregando o texto…" />;
  if (!text) return <p className="text-[14px] text-muted">Não há texto para mostrar.</p>;
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {text.paginas.map((p) => (
        <Card key={p.n}>
          {text.paginas.length > 1 && <p className="mb-2 text-[12px] font-semibold tracking-wide text-muted uppercase">{`${text.rotulo} ${p.n}`}</p>}
          <p className="font-reading text-[15px] leading-relaxed whitespace-pre-wrap text-text">{p.texto || "(sem texto)"}</p>
        </Card>
      ))}
    </div>
  );
}

function NoteEditor({ m }: { m: Material }) {
  const [value, setValue] = useState(m.conteudo);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(value);
  useEffect(
    () => () => {
      // Ao sair da página, grava o que faltar.
      if (timer.current) {
        clearTimeout(timer.current);
        materiais.update(m.id, { conteudo: latest.current, atualizadoEm: nowIso() });
      }
    },
    [m.id],
  );
  return (
    <div className="max-w-3xl">
      <label htmlFor="nota-editor" className="sr-only">
        Texto da anotação
      </label>
      <textarea
        id="nota-editor"
        value={value}
        maxLength={MAX_NOTE_CHARS}
        onChange={(e) => {
          setValue(e.target.value);
          latest.current = e.target.value;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            timer.current = null;
            materiais.update(m.id, { conteudo: latest.current, atualizadoEm: nowIso() });
          }, 800);
        }}
        placeholder="Escreva aqui. O texto é salvo automaticamente."
        className="min-h-[60dvh] w-full resize-y rounded-[var(--radius-card)] border border-border bg-surface px-5 py-4 font-reading text-[16px] leading-relaxed text-text focus:border-ring focus:ring-2 focus:ring-ring/25 focus:outline-none"
      />
      <p className="mt-1 text-right text-[12px] text-muted">
        {value.length.toLocaleString("pt-BR")} de {MAX_NOTE_CHARS.toLocaleString("pt-BR")} caracteres
      </p>
    </div>
  );
}

function EditMaterialDialog({ m, onClose }: { m: Material; onClose: () => void }) {
  const [titulo, setTitulo] = useState(m.titulo);
  const [descricao, setDescricao] = useState(m.descricao);
  const [url, setUrl] = useState(m.url);
  const [tags, setTags] = useState(m.etiquetas.join(", "));
  const [target, setTarget] = useState({ disciplinaId: m.disciplinaId, aulaId: m.aulaId });
  const urlOk = m.tipo !== "link" || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url.trim());
  const save = () => {
    if (!titulo.trim() || !urlOk) return;
    materiais.update(m.id, {
      titulo: titulo.trim(),
      descricao,
      ...(m.tipo === "link" ? { url: url.trim() } : {}),
      etiquetas: parseTags(tags),
      ...target,
      atualizadoEm: nowIso(),
    });
    onClose();
  };
  return (
    <Dialog open size="lg" title="Editar informações" onClose={onClose} onSubmit={save} footer={<DialogActions onCancel={onClose} disabled={!titulo.trim() || !urlOk} />}>
      <div className="flex flex-col gap-4">
        <Field label="Título" htmlFor="mat-titulo">
          <TextInput id="mat-titulo" value={titulo} maxLength={200} required onChange={(e) => setTitulo(e.target.value)} />
        </Field>
        {m.tipo === "link" && (
          <Field label="Endereço" htmlFor="mat-url">
            <TextInput id="mat-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
        )}
        <Field label="Descrição" htmlFor="mat-desc" hint="Opcional.">
          <TextArea id="mat-desc" value={descricao} maxLength={4000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
        </Field>
        <SubjectLessonSelect idPrefix="mat" disciplinaId={target.disciplinaId} aulaId={target.aulaId} onChange={setTarget} />
        <Field label="Etiquetas" htmlFor="mat-tags" hint="Separadas por vírgula.">
          <TextInput id="mat-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}

/** Leitura pela IA de um PDF escaneado ou de uma imagem (salva a cada lote de páginas). */
function LeituraIa({ m }: { m: Material }) {
  const avail = useAiAvailability();
  const [prog, setProg] = useState<OcrProgress | null>(null);
  const [erro, setErro] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const ler = async () => {
    ctrl.current = new AbortController();
    setErro("");
    setProg({ feitas: 0, total: 0, mensagem: "Começando…" });
    try {
      await lerComIa(m, { tier: tierFor("leitura"), signal: ctrl.current.signal, onProgress: setProg });
      setProg(null);
    } catch (e) {
      setProg(null);
      setErro(isCancelled(e) ? "Leitura interrompida. O que já foi lido está salvo; continue quando quiser." : e instanceof Error ? e.message : aiErrorMessage(e));
    } finally {
      ctrl.current = null;
    }
  };
  useEffect(() => () => ctrl.current?.abort(), []);
  return (
    <Notice>
      {m.tipo === "imagem"
        ? "A IA pode ler esta imagem e guardar o texto dela (para a busca e para gerar estudos)."
        : `Este PDF não tem texto selecionável (provavelmente é escaneado). A IA pode ler as páginas como imagem e guardar o texto${m.iaPaginas ? ` — ${m.iaPaginas} página${m.iaPaginas > 1 ? "s" : ""} já lida${m.iaPaginas > 1 ? "s" : ""}` : ""}.`}{" "}
      {prog ? (
        <span className="mt-1 flex w-full items-center gap-2" role="status">
          <Loader2 className="size-3.5 animate-spin" aria-hidden /> {prog.mensagem} {prog.total ? `(${prog.feitas} de ${prog.total})` : ""}
          <Button size="sm" variant="outline" onClick={() => ctrl.current?.abort()}>
            <Square className="size-3" aria-hidden /> Parar
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="outline" className="ml-1" onClick={() => void ler()} disabled={avail === "indisponivel" || avail === "negada"}>
          <Sparkles className="size-3.5" aria-hidden /> {m.iaPaginas ? "Continuar a leitura com a IA" : "Ler com a IA"}
        </Button>
      )}
      {erro && <span className="mt-1 block w-full text-danger">{erro}</span>}
      {!prog && <span className="mt-1 block w-full text-[12px] text-muted">Usa o limite do seu plano do Claude (cerca de uma chamada a cada 5 páginas).</span>}
    </Notice>
  );
}

function ApostilasDoMaterial({ id }: { id: string }) {
  const lista = apostilas.useAll().filter((a) => a.materialIds.includes(id));
  if (!lista.length) return null;
  return (
    <p className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
      Usado em:
      {lista.map((a) => (
        <a key={a.id} href={href("apostila", a.id)} className="text-accent hover:underline">
          {a.titulo}
        </a>
      ))}
    </p>
  );
}

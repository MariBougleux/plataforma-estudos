/** Criar ou editar um cartão (frente, verso, imagens, assunto e baralho). */
import { useEffect, useRef, useState } from "react";
import { Eye, ImagePlus, Loader2, Pencil, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, TextArea, TextInput } from "@/components/ui/field";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { AssuntosDatalist } from "@/components/pratica/campos";
import { deleteAsset } from "@/platform/assets";
import { ACEITA_IMAGEM, enviarImagem } from "@/lib/flashcards/imagens";
import { baralhos, criarBaralho, criarCartao, editarCartao, type DadosCartao } from "@/lib/flashcards/store";
import { LIMITES, type Cartao } from "@/lib/flashcards/types";
import { BaralhoSelect, useAssuntosCartoes } from "./campos";
import { FaceCartao } from "./face";

const NOVO = "novo";

export function CartaoFormDialog({
  cartao,
  inicial = {},
  baralhoId = "",
  disciplinaId = "",
  onClose,
  onSaved,
}: {
  cartao?: Cartao;
  inicial?: Partial<DadosCartao>;
  baralhoId?: string;
  /** Disciplina sugerida para um baralho novo. */
  disciplinaId?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const lista = baralhos.useAll();
  const [deck, setDeck] = useState(cartao?.baralhoId ?? inicial.baralhoId ?? (baralhoId || lista[0]?.id || NOVO));
  const [novoNome, setNovoNome] = useState("");
  const [novoDisc, setNovoDisc] = useState(disciplinaId);
  const [assunto, setAssunto] = useState(cartao?.assunto ?? inicial.assunto ?? "");
  const [frente, setFrente] = useState(cartao?.frente ?? inicial.frente ?? "");
  const [verso, setVerso] = useState(cartao?.verso ?? inicial.verso ?? "");
  const [imgF, setImgF] = useState(cartao?.imagemFrente ?? "");
  const [imgV, setImgV] = useState(cartao?.imagemVerso ?? "");
  const [fonte, setFonte] = useState(cartao?.fonte ?? inicial.fonte ?? "");
  const [enviando, setEnviando] = useState<"" | "frente" | "verso">("");
  const [erro, setErro] = useState("");
  const [previa, setPrevia] = useState(false);
  const [salvos, setSalvos] = useState(0);
  const assuntos = useAssuntosCartoes(deck === NOVO ? "" : deck);
  /** Imagens enviadas nesta janela: as que não forem usadas são apagadas ao fechar. */
  const enviadas = useRef(new Set<string>());
  const usadas = useRef(new Set<string>());
  useEffect(
    () => () => {
      for (const id of enviadas.current) if (!usadas.current.has(id)) void deleteAsset(id);
    },
    [],
  );

  const escolherImagem = async (lado: "frente" | "verso", file: File | undefined) => {
    if (!file) return;
    setErro("");
    setEnviando(lado);
    try {
      const id = await enviarImagem(file);
      enviadas.current.add(id);
      if (lado === "frente") setImgF(id);
      else setImgV(id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar a imagem.");
    } finally {
      setEnviando("");
    }
  };

  const valido = (frente.trim() || imgF) && (verso.trim() || imgV) && (deck !== NOVO || novoNome.trim()) && !enviando;

  const salvar = (outro: boolean) => {
    if (!valido) return;
    const baralhoFinal = deck === NOVO ? criarBaralho({ nome: novoNome.trim(), disciplinaId: novoDisc, descricao: "" }) : deck;
    const dados: DadosCartao = {
      ...inicial,
      baralhoId: baralhoFinal,
      assunto: assunto.trim(),
      frente: frente.trim(),
      verso: verso.trim(),
      imagemFrente: imgF,
      imagemVerso: imgV,
      fonte: fonte.trim(),
    };
    for (const id of [imgF, imgV]) if (id) usadas.current.add(id);
    let id = cartao?.id;
    if (id) editarCartao(id, dados);
    else id = criarCartao(dados);
    onSaved?.(id);
    if (outro && !cartao) {
      setDeck(baralhoFinal);
      setNovoNome("");
      setFrente("");
      setVerso("");
      setImgF("");
      setImgV("");
      setFonte("");
      setPrevia(false);
      setSalvos((n) => n + 1);
      requestAnimationFrame(() => document.getElementById("cf-frente")?.focus());
    } else onClose();
  };

  return (
    <Dialog
      open
      size="lg"
      title={cartao ? "Editar cartão" : "Novo cartão"}
      description="Frente e verso aceitam Markdown simples (**negrito**, listas com -). Imagens são reduzidas antes de guardar."
      onClose={onClose}
      onSubmit={() => salvar(false)}
      footer={
        <>
          {salvos > 0 && (
            <span className="mr-auto self-center text-[13px] text-salvia" role="status">
              {salvos === 1 ? "Cartão salvo." : `${salvos} cartões salvos.`}
            </span>
          )}
          <Button variant="ghost" onClick={onClose}>
            {salvos ? "Fechar" : "Cancelar"}
          </Button>
          {!cartao && (
            <Button variant="outline" disabled={!valido} onClick={() => salvar(true)}>
              Salvar e criar outro
            </Button>
          )}
          <Button type="submit" disabled={!valido}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Baralho" htmlFor="cf-baralho">
            <BaralhoSelect id="cf-baralho" value={deck} onChange={(e) => setDeck(e.target.value)}>
              <option value={NOVO}>+ Novo baralho…</option>
            </BaralhoSelect>
          </Field>
          <Field label="Assunto" htmlFor="cf-assunto" hint="Opcional. Serve para filtrar e revisar por assunto.">
            <TextInput id="cf-assunto" list="cf-assuntos" value={assunto} maxLength={LIMITES.assunto} onChange={(e) => setAssunto(e.target.value)} />
          </Field>
          {deck === NOVO && (
            <>
              <Field label="Nome do novo baralho" htmlFor="cf-novo-nome">
                <TextInput id="cf-novo-nome" value={novoNome} maxLength={120} onChange={(e) => setNovoNome(e.target.value)} />
              </Field>
              <Field label="Disciplina do novo baralho" htmlFor="cf-novo-disc">
                <DisciplinaSelect id="cf-novo-disc" value={novoDisc} onChange={(e) => setNovoDisc(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        <AssuntosDatalist id="cf-assuntos" assuntos={assuntos} />

        {previa ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["Frente", frente, imgF],
                ["Verso", verso, imgV],
              ] as const
            ).map(([rot, t, img]) => (
              <div key={rot} className="rounded-2xl border border-border bg-surface-2/40 p-4">
                <p className="mb-2 text-[12px] font-medium text-muted">{rot}</p>
                <FaceCartao texto={t} imagem={img} idPrefix={`cf-prev-${rot}`} rotuloImagem={`Imagem da ${rot.toLowerCase()}`} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <LadoCampo id="cf-frente" rotulo="Frente (pergunta)" texto={frente} setTexto={setFrente} max={LIMITES.frente} imagem={imgF} setImagem={setImgF} enviando={enviando === "frente"} onArquivo={(f) => escolherImagem("frente", f)} />
            <LadoCampo id="cf-verso" rotulo="Verso (resposta)" texto={verso} setTexto={setVerso} max={LIMITES.verso} imagem={imgV} setImagem={setImgV} enviando={enviando === "verso"} onArquivo={(f) => escolherImagem("verso", f)} />
          </>
        )}
        <div>
          <Button size="sm" variant="ghost" onClick={() => setPrevia((v) => !v)}>
            {previa ? <Pencil className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            {previa ? "Voltar a editar" : "Pré-visualizar"}
          </Button>
        </div>
        <Field label="Fonte" htmlFor="cf-fonte" hint="Opcional. Ex.: [fonte: Aula 3.pdf, p. 12]">
          <TextInput id="cf-fonte" value={fonte} maxLength={LIMITES.fonte} onChange={(e) => setFonte(e.target.value)} />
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

function LadoCampo({
  id,
  rotulo,
  texto,
  setTexto,
  max,
  imagem,
  setImagem,
  enviando,
  onArquivo,
}: {
  id: string;
  rotulo: string;
  texto: string;
  setTexto: (v: string) => void;
  max: number;
  imagem: string;
  setImagem: (v: string) => void;
  enviando: boolean;
  onArquivo: (f: File | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-text">
        {rotulo}
      </label>
      <TextArea id={id} value={texto} maxLength={max} rows={3} onChange={(e) => setTexto(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept={ACEITA_IMAGEM} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => (onArquivo(e.target.files?.[0]), (e.target.value = ""))} data-imagem={id} />
        <Button size="sm" variant="ghost" disabled={enviando} onClick={() => input.current?.click()}>
          {enviando ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
          {enviando ? "Enviando a imagem…" : imagem ? "Trocar a imagem" : `Imagem na ${rotulo.split(" ")[0].toLowerCase()}`}
        </Button>
        {imagem && !enviando && (
          <Button size="sm" variant="ghost" onClick={() => setImagem("")}>
            <Trash2 className="size-3.5" aria-hidden /> Tirar a imagem
          </Button>
        )}
        {imagem && <span className="text-[12px] text-salvia">Imagem anexada</span>}
      </div>
    </div>
  );
}

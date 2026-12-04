/**
 * Tutor: conversas com a IA, com os materiais escolhidos, o modo de ajuda
 * (dúvida, explicação, caso clínico, correção, exercícios, estratégia,
 * lacunas…) e as fontes permitidas. Cada conversa fica salva.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageSquarePlus, Send, Settings2, Square, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Select, TextArea } from "@/components/ui/field";
import { LoadingBlock } from "@/components/ui/loading";
import { Markdown } from "@/components/apostila/markdown";
import { useIa } from "@/components/pratica/use-ia";
import { ConversaDialog } from "@/components/tutor/config-dialog";
import { disciplinas } from "@/lib/academic/store";
import { nowIso } from "@/lib/data/ids";
import { formatDateTime } from "@/lib/dates";
import { perguntarAoTutor } from "@/lib/tutor/ia";
import { takeConversaPendente, takePedidoTutor, type PedidoAberto } from "@/lib/tutor/navegar";
import { acrescentar, conversaCheia, conversas, tituloDe } from "@/lib/tutor/store";
import { FONTES_TUTOR, LIMITES_TUTOR, MODOS_TUTOR, MODO_TUTOR, type Conversa, type ModoTutor } from "@/lib/tutor/types";
import { cn } from "@/lib/utils";

// Volta para a mesma conversa ao sair e entrar de novo.
let ultima = "";

export default function TutorPage() {
  const loaded = conversas.useLoaded();
  const lista = conversas.useAll();
  const [pedido, setPedido] = useState<PedidoAberto | null>(() => takePedidoTutor());
  // Vindo de outra página com uma pergunta pronta: abre uma conversa nova para ela.
  const [atualId, setAtualIdState] = useState(() => (pedido ? "" : takeConversaPendente() || ultima));
  const [nova, setNova] = useState<{ disciplinaId: string } | null>(pedido ? { disciplinaId: pedido.disciplinaId } : null);
  const atual = conversas.useItem(atualId || undefined);
  const setAtual = (id: string) => ((ultima = id), setAtualIdState(id));

  return (
    <>
      <PageHeader
        title="Tutor"
        description="Converse com um tutor de IA sobre os seus materiais: dúvidas, explicações, exemplos, casos clínicos, correção de respostas, exercícios e estratégias."
        actions={
          <Button onClick={() => setNova({ disciplinaId: atual?.disciplinaId ?? "" })}>
            <MessageSquarePlus className="size-4" aria-hidden /> Nova conversa
          </Button>
        }
      />
      {!loaded ? (
        <LoadingBlock />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav aria-label="Conversas" className={cn("min-w-0", atual && "hidden lg:block")}>
            {lista.length === 0 ? (
              <EmptyState title="Nenhuma conversa ainda" description="Comece uma conversa e escolha os materiais que o tutor deve usar." />
            ) : (
              <ul className="flex flex-col gap-1" data-conversas>
                {lista.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setAtual(c.id)}
                      aria-current={c.id === atual?.id ? "true" : undefined}
                      className={cn("block w-full rounded-xl px-3 py-2 text-left hover:bg-surface-2", c.id === atual?.id && "bg-accent-soft/60")}
                    >
                      <span className="block truncate text-[14px] font-medium text-text">{c.titulo}</span>
                      <span className="block truncate text-[12px] text-muted">
                        {[disciplinas.get(c.disciplinaId)?.nome, `${c.mensagens.length} mensagens`, formatDateTime(c.atualizadoEm)].filter(Boolean).join(" · ")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>
          <div className={cn("min-w-0", !atual && "hidden lg:block")}>
            {atual ? (
              <Chat key={atual.id} c={atual} onVoltar={() => setAtual("")} rascunho={pedido} onRascunhoUsado={() => setPedido(null)} />
            ) : (
              <Card className="flex flex-col items-start gap-3">
                <p className="text-[14px] text-text">Escolha uma conversa ou comece outra.</p>
                <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] text-muted">
                  <li>"Só os materiais": o tutor responde apenas com o que está nos arquivos escolhidos.</li>
                  <li>"Materiais e conhecimento geral": o que não estiver nos materiais vem marcado como complementar, sem referência verificada.</li>
                  <li>Nenhum caso usa dados reais de pacientes.</li>
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
      {nova && (
        <ConversaDialog
          disciplinaId={nova.disciplinaId}
          onClose={() => {
            setNova(null);
            setPedido(null);
          }}
          onCriada={(id) => {
            setAtual(id);
            setNova(null);
          }}
        />
      )}
    </>
  );
}

function Chat({ c, onVoltar, rascunho, onRascunhoUsado }: { c: Conversa; onVoltar: () => void; rascunho: PedidoAberto | null; onRascunhoUsado: () => void }) {
  const disc = disciplinas.useItem(c.disciplinaId || undefined);
  const ia = useIa();
  const [modo, setModo] = useState<ModoTutor>(rascunho?.modo ?? "duvida");
  const [texto, setTexto] = useState(rascunho?.texto ?? "");
  const [parcial, setParcial] = useState("");
  const [aviso, setAviso] = useState("");
  const [ajustando, setAjustando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const cheia = conversaCheia(c);
  const ultima = c.mensagens[c.mensagens.length - 1];
  const semResposta = ultima?.papel === "estudante" && !ia.rodando;
  const semFonte = c.fontes === "materiais" && !c.materialIds.length && !c.externaTexto.trim();

  useEffect(() => {
    if (rascunho) onRascunhoUsado();
  }, [rascunho, onRascunhoUsado]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [c.mensagens.length, parcial]);

  async function responder(base: Conversa, pergunta: string, m: ModoTutor) {
    setParcial("");
    setAviso("");
    const r = await ia.run((o) => perguntarAoTutor({ conversa: base, modo: m, texto: pergunta }, { signal: o.signal, onText: (t) => (o.onText(t), setParcial(t)) }));
    setParcial("");
    if (!r) return;
    if (r.texto) acrescentar(c.id, { papel: "tutor", texto: r.texto, modo: m, em: nowIso() });
    if (r.semTexto.length) setAviso(`Sem texto para o tutor ler: ${r.semTexto.join(", ")}. Use "Ler com a IA" na página do material.`);
  }

  function enviar() {
    const t = texto.trim();
    if (!t || ia.rodando || cheia || semFonte) return;
    const antes = conversas.get(c.id) ?? c;
    if (!antes.mensagens.length && (antes.titulo === "Conversa" || !antes.titulo)) conversas.update(c.id, { titulo: tituloDe(t) });
    acrescentar(c.id, { papel: "estudante", texto: t.slice(0, LIMITES_TUTOR.pergunta), modo, em: nowIso() });
    setTexto("");
    void responder(antes, t, modo);
  }

  function tentarDeNovo() {
    const atual = conversas.get(c.id) ?? c;
    const ult = atual.mensagens[atual.mensagens.length - 1];
    if (!ult || ult.papel !== "estudante") return;
    void responder({ ...atual, mensagens: atual.mensagens.slice(0, -1) }, ult.texto, ult.modo);
  }

  return (
    <Card className="flex min-h-[60vh] flex-col gap-4 p-4 sm:p-5" data-chat={c.id}>
      <div className="flex flex-wrap items-start gap-2 border-b border-border pb-3">
        <Button size="sm" variant="ghost" onClick={onVoltar} className="px-2 lg:hidden" aria-label="Voltar às conversas">
          <ArrowLeft className="size-4" aria-hidden />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-sans text-[16px] font-semibold text-text">{c.titulo}</h2>
          <p className="text-[12.5px] text-muted" data-fontes>
            {[disc?.nome, `${c.materialIds.length} ${c.materialIds.length === 1 ? "material" : "materiais"}`, c.externaTexto.trim() ? `fonte externa: ${c.externaNome || "sem nome"}` : "", FONTES_TUTOR[c.fontes].rotulo].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setAjustando(true)}>
          <Settings2 className="size-3.5" aria-hidden /> Materiais e fontes
        </Button>
        <ConfirmButton question="Excluir esta conversa?" confirmLabel="Excluir" onConfirm={() => (conversas.remove(c.id), onVoltar())}>
          <Trash2 className="size-4" aria-hidden />
          <span className="sr-only">Excluir a conversa</span>
        </ConfirmButton>
      </div>

      <div className="flex flex-1 flex-col gap-4" aria-live="polite" data-mensagens>
        {c.mensagens.length === 0 && !ia.rodando && <p className="text-[13.5px] text-muted">Escolha o tipo de ajuda e escreva sua pergunta.</p>}
        {c.mensagens.map((m, i) =>
          m.papel === "estudante" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5" data-msg="estudante">
              <p className="mb-0.5 text-[11.5px] font-medium text-muted">{MODO_TUTOR[m.modo].rotulo}</p>
              <p className="text-[14px] whitespace-pre-wrap text-text">{m.texto}</p>
            </div>
          ) : (
            <div key={i} className="max-w-full rounded-2xl rounded-bl-md border border-border px-4 py-3" data-msg="tutor">
              <Markdown source={m.texto} idPrefix={`tu-${c.id}-${i}`} className="text-[14.5px]" />
            </div>
          ),
        )}
        {ia.rodando && (
          <div className="max-w-full rounded-2xl rounded-bl-md border border-dashed border-border px-4 py-3" data-msg="pendente">
            <p className="mb-1 text-[12px] text-muted">O tutor está escrevendo…</p>
            {parcial && <p className="text-[14px] whitespace-pre-wrap text-text">{parcial}</p>}
            <Button size="sm" variant="ghost" onClick={ia.cancelar} className="mt-2">
              <Square className="size-3.5" aria-hidden /> Parar
            </Button>
          </div>
        )}
        {ia.erro && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">
            <span className="min-w-0 flex-1">{ia.erro}</span>
            {semResposta && (
              <Button size="sm" variant="outline" onClick={tentarDeNovo}>
                Tentar de novo
              </Button>
            )}
          </div>
        )}
        {!ia.erro && semResposta && (
          <p className="text-[13px] text-muted">
            A última pergunta ficou sem resposta.{" "}
            <button type="button" className="text-accent hover:underline" onClick={tentarDeNovo}>
              Pedir a resposta
            </button>
          </p>
        )}
        {aviso && <p className="rounded-xl bg-bege-soft px-3 py-2 text-[13px] text-text">{aviso}</p>}
        <div ref={fim} />
      </div>

      {cheia ? (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-text">Esta conversa chegou ao tamanho máximo. Comece uma conversa nova (esta continua salva para consulta).</p>
      ) : (
        <form
          className="flex flex-col gap-2 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <div className="grid gap-2 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-center">
            <Field label="Tipo de ajuda" htmlFor="tu-modo">
              <Select id="tu-modo" value={modo} onChange={(e) => setModo(e.target.value as ModoTutor)}>
                {MODOS_TUTOR.map((m) => (
                  <option key={m} value={m}>
                    {MODO_TUTOR[m].rotulo}
                  </option>
                ))}
              </Select>
            </Field>
            <p className="text-[12.5px] text-muted sm:pt-6">{MODO_TUTOR[modo].dica}</p>
          </div>
          <label htmlFor="tu-texto" className="sr-only">
            Sua mensagem
          </label>
          <TextArea
            id="tu-texto"
            value={texto}
            maxLength={LIMITES_TUTOR.pergunta}
            rows={3}
            placeholder={MODO_TUTOR[modo].placeholder}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                enviar();
              }
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-muted">{semFonte ? 'Com "Só os materiais", escolha um material em "Materiais e fontes".' : "Ctrl + Enter envia. Respostas da IA podem ter erros: confira nos materiais."}</span>
            <Button type="submit" disabled={!texto.trim() || ia.rodando || semFonte}>
              <Send className="size-4" aria-hidden /> Enviar
            </Button>
          </div>
        </form>
      )}
      {ajustando && <ConversaDialog conversa={c} onClose={() => setAjustando(false)} />}
    </Card>
  );
}

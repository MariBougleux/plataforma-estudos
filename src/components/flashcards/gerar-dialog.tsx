/** Gerar cartões com a IA, a partir dos materiais escolhidos, direto num baralho. */
import { useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { MaterialPicker } from "@/components/apostila/material-picker";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { AssuntosDatalist, DisciplinaSelect } from "@/components/pratica/campos";
import { useIa } from "@/components/pratica/use-ia";
import { apostilas } from "@/lib/apostila/store";
import { gerarCartoes, MAX_CARTOES_IA } from "@/lib/flashcards/ia";
import { baralhos, criarBaralho } from "@/lib/flashcards/store";
import { sortPt } from "@/lib/text";
import { BaralhoSelect, useAssuntosCartoes } from "./campos";

const NOVO = "novo";
const QUANTIDADES = [5, 10, 15, 20, 25, 30].filter((n) => n <= MAX_CARTOES_IA);

export function GerarCartoesDialog({ baralhoId = "", assunto: assuntoInicial = "", disciplinaId = "", onClose, onDone }: { baralhoId?: string; assunto?: string; disciplinaId?: string; onClose: () => void; onDone: (ids: string[], baralhoId: string) => void }) {
  const avail = useAiAvailability();
  const ia = useIa();
  const lista = baralhos.useAll();
  const [deck, setDeck] = useState(baralhoId || lista[0]?.id || NOVO);
  const [novoNome, setNovoNome] = useState("");
  const [novoDisc, setNovoDisc] = useState(disciplinaId);
  const [assunto, setAssunto] = useState(assuntoInicial);
  const [quantidade, setQuantidade] = useState(10);
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [orientacao, setOrientacao] = useState("");
  const discDoBaralho = deck === NOVO ? novoDisc : (lista.find((b) => b.id === deck)?.disciplinaId ?? "");
  const usados = useAssuntosCartoes(deck === NOVO ? "" : deck);
  const aps = apostilas.useAll();
  const sugestoes = useMemo(() => {
    const s = new Set(usados);
    for (const a of aps) if (!discDoBaralho || a.disciplinaId === discDoBaralho) a.analise?.assuntos.forEach((x) => s.add(x.titulo));
    return [...s].sort(sortPt);
  }, [usados, aps, discDoBaralho]);
  const pronto = deck !== NOVO || !!novoNome.trim();

  const gerar = async () => {
    if (!pronto) return;
    const alvo = deck === NOVO ? criarBaralho({ nome: novoNome.trim(), disciplinaId: novoDisc, descricao: "" }) : deck;
    if (deck === NOVO) setDeck(alvo);
    const ids = await ia.run((o) => gerarCartoes({ baralhoId: alvo, assunto: assunto.trim(), quantidade, materialIds, orientacao }, o));
    if (ids) onDone(ids, alvo);
  };

  return (
    <Dialog
      open
      size="lg"
      title="Gerar flashcards com a IA"
      description="A IA segue o seu prompt de estudo e usa os materiais marcados. Os cartões entram no baralho como novos e podem ser editados."
      onClose={() => (ia.cancelar(), onClose())}
      onSubmit={gerar}
      footer={
        ia.rodando ? (
          <>
            <span className="mr-auto flex items-center gap-2 text-[13px] text-muted" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Gerando… {ia.recebido ? `${ia.recebido.toLocaleString("pt-BR")} caracteres recebidos` : "aguardando o Claude"}
            </span>
            <Button variant="ghost" onClick={ia.cancelar}>
              Cancelar
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Fechar
            </Button>
            <Button type="submit" disabled={avail === "indisponivel" || !pronto}>
              <Sparkles className="size-4" aria-hidden /> Gerar {quantidade}
            </Button>
          </>
        )
      }
    >
      <fieldset disabled={ia.rodando} className="flex flex-col gap-4">
        {avail === "indisponivel" && <p className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">A IA não está disponível nesta visualização. Abra a plataforma pelo claude.ai.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Baralho" htmlFor="gc-baralho">
            <BaralhoSelect id="gc-baralho" value={deck} onChange={(e) => setDeck(e.target.value)}>
              <option value={NOVO}>+ Novo baralho…</option>
            </BaralhoSelect>
          </Field>
          <Field label="Assunto" htmlFor="gc-assunto" hint="Opcional. Vazio: a IA cobre os assuntos dos materiais.">
            <TextInput id="gc-assunto" list="gc-assuntos" value={assunto} maxLength={200} onChange={(e) => setAssunto(e.target.value)} />
          </Field>
          {deck === NOVO && (
            <>
              <Field label="Nome do novo baralho" htmlFor="gc-novo-nome">
                <TextInput id="gc-novo-nome" value={novoNome} maxLength={120} onChange={(e) => setNovoNome(e.target.value)} />
              </Field>
              <Field label="Disciplina do novo baralho" htmlFor="gc-novo-disc">
                <DisciplinaSelect id="gc-novo-disc" value={novoDisc} onChange={(e) => setNovoDisc(e.target.value)} />
              </Field>
            </>
          )}
          <Field label="Quantidade" htmlFor="gc-qtd" hint={`Até ${MAX_CARTOES_IA} por vez.`}>
            <Select id="gc-qtd" value={quantidade} onChange={(e) => setQuantidade(Number(e.target.value))}>
              {QUANTIDADES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <AssuntosDatalist id="gc-assuntos" assuntos={sugestoes} />
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-medium text-text">Materiais</p>
          <p className="text-[12px] leading-relaxed text-muted">Sem materiais, a IA usa conhecimento geral e marca cada verso como complementar (sem referência verificada).</p>
          <MaterialPicker value={materialIds} onChange={setMaterialIds} disciplinaId={discDoBaralho} idPrefix="gc-mat" />
        </div>
        <Field label="Orientação para a IA" htmlFor="gc-ori" hint="Opcional. Ex.: foco em doses e vias de administração.">
          <TextArea id="gc-ori" value={orientacao} maxLength={1000} rows={2} onChange={(e) => setOrientacao(e.target.value)} />
        </Field>
        {ia.erro && (
          <p className="text-[13px] text-danger" role="alert">
            {ia.erro}
          </p>
        )}
      </fieldset>
    </Dialog>
  );
}

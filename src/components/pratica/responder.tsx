/** Responder uma questão fora de simulado (a resposta entra no histórico e, se errada, no caderno de erros). */
import { useRef, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { Markdown } from "@/components/apostila/markdown";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { corrigirResposta, type Correcao } from "@/lib/pratica/ia";
import { registrarTentativa, resultadoObjetiva } from "@/lib/pratica/registro";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";
import { RESULTADO_LABEL, RESULTADOS, type Questao, type Resultado } from "@/lib/pratica/types";
import { Alternativas, Enunciado, Gabarito, letraDe } from "./questao-view";
import { useIa } from "./use-ia";

const TOM_RESULTADO: Record<Resultado, string> = {
  certa: "border-salvia bg-salvia-soft text-text",
  parcial: "border-bege bg-bege-soft text-text",
  errada: "border-danger bg-danger-soft text-text",
};

export function ResultadoFaixa({ resultado, children }: { resultado: Resultado; children?: React.ReactNode }) {
  const Icone = resultado === "errada" ? XCircle : CheckCircle2;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[14px]", TOM_RESULTADO[resultado])} role="status">
      <Icone className={cn("mt-0.5 size-4 shrink-0", resultado === "errada" ? "text-danger" : resultado === "parcial" ? "text-bege" : "text-salvia")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{resultado === "certa" ? "Resposta certa" : resultado === "parcial" ? "Certa em parte" : "Resposta errada"}</p>
        {children}
      </div>
    </div>
  );
}

/**
 * Autoavaliação de uma resposta escrita, com correção opcional pela IA
 * (a IA sugere; quem decide o resultado é a estudante).
 */
export function AutoAvaliacao({ q, texto, onAvaliar, idPrefix }: { q: Questao; texto: string; onAvaliar: (r: Resultado, correcaoIa: string) => void; idPrefix: string }) {
  const avail = useAiAvailability();
  const ia = useIa();
  const [correcao, setCorrecao] = useState<Correcao | null>(null);
  const corrigir = async () => {
    const r = await ia.run((o) => corrigirResposta(q, texto, o));
    if (r) setCorrecao(r);
  };
  return (
    <div className="flex flex-col gap-3" data-autoavaliacao>
      {correcao && (
        <div className="rounded-2xl border border-lilas/40 bg-lilas-soft/40 px-4 py-3">
          <p className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-lilas">
            <Sparkles className="size-3.5" aria-hidden /> Correção da IA · sugere “{RESULTADO_LABEL[correcao.resultado]}”
          </p>
          <Markdown source={correcao.texto} idPrefix={`${idPrefix}-cia`} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <p className="text-[13.5px] text-text">Compare com o gabarito. Como foi a sua resposta?</p>
        <div className="flex flex-wrap gap-2">
          {RESULTADOS.map((r) => (
            <Button key={r} size="sm" variant={correcao?.resultado === r ? "primary" : "outline"} onClick={() => onAvaliar(r, correcao?.texto ?? "")}>
              {RESULTADO_LABEL[r]}
            </Button>
          ))}
          {texto.trim() && !correcao && avail !== "indisponivel" && (
            <Button size="sm" variant="soft" onClick={corrigir} disabled={ia.rodando}>
              {ia.rodando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
              {ia.rodando ? "Corrigindo…" : "Corrigir com a IA"}
            </Button>
          )}
          {ia.rodando && (
            <Button size="sm" variant="ghost" onClick={ia.cancelar}>
              Cancelar
            </Button>
          )}
        </div>
        {ia.erro && <p className="text-[13px] text-danger">{ia.erro}</p>}
      </div>
    </div>
  );
}

function RespostaAvulsa({ q, onDeNovo }: { q: Questao; onDeNovo: () => void }) {
  const inicio = useRef(Date.now());
  const [escolhida, setEscolhida] = useState(-1);
  const [texto, setTexto] = useState("");
  const [revelado, setRevelado] = useState(false);
  const [resultado, setResultado] = useState<Resultado | "">("");
  const segundos = () => Math.round((Date.now() - inicio.current) / 1000);
  const prefixo = `r-${q.id}`;

  const registrar = (r: Resultado, correcaoIa = "") => {
    setResultado(r);
    registrarTentativa(q, { escolhida: q.tipo === "objetiva" ? escolhida : -1, resultado: r, modo: "avulsa", simuladoId: "", segundos: segundos(), texto: q.tipo === "objetiva" ? "" : texto, correcaoIa });
  };

  const conferir = () => {
    setRevelado(true);
    registrar(resultadoObjetiva(q, escolhida));
  };

  const final = resultado && (
    <div className="flex flex-col gap-2">
      <ResultadoFaixa resultado={resultado}>
        {q.tipo === "objetiva" && resultado === "errada" && <p>A correta é a {letraDe(q, q.correta)}.</p>}
        {resultado !== "certa" && (
          <p className="text-[13px] text-muted">
            Foi para o{" "}
            <a href={href("caderno-de-erros")} className="text-accent underline underline-offset-2">
              caderno de erros
            </a>
            .
          </p>
        )}
      </ResultadoFaixa>
      <div>
        <Button size="sm" variant="ghost" onClick={onDeNovo}>
          <RotateCcw className="size-4" aria-hidden /> Responder de novo
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <Enunciado q={q} idPrefix={prefixo} />
      {q.tipo === "objetiva" ? (
        <>
          <Alternativas q={q} escolhida={escolhida} onEscolher={setEscolhida} revelar={revelado} name={prefixo} />
          {!revelado && (
            <div>
              <Button onClick={conferir} disabled={escolhida < 0}>
                Conferir
              </Button>
            </div>
          )}
          {final}
          {revelado && <Gabarito q={q} idPrefix={prefixo} />}
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-text">Sua resposta</span>
            <TextArea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, 6000))} readOnly={revelado} rows={q.tipo === "caso" ? 9 : 6} placeholder="Escreva como numa prova. Se preferir, só pense na resposta e depois veja o gabarito." />
          </label>
          {!revelado && (
            <div>
              <Button onClick={() => setRevelado(true)}>Ver o gabarito e avaliar</Button>
            </div>
          )}
          {revelado && <Gabarito q={q} idPrefix={prefixo} />}
          {revelado && !resultado && <AutoAvaliacao q={q} texto={texto} onAvaliar={registrar} idPrefix={prefixo} />}
          {final}
        </>
      )}
    </div>
  );
}

export function Responder({ q }: { q: Questao }) {
  const [rodada, setRodada] = useState(0);
  return <RespostaAvulsa key={`${q.id}-${rodada}-${q.atualizadoEm}`} q={q} onDeNovo={() => setRodada((r) => r + 1)} />;
}

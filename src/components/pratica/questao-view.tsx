/** Partes de uma questão: cabeçalho, enunciado, alternativas e gabarito comentado. */
import { Check, X } from "lucide-react";
import { Markdown } from "@/components/apostila/markdown";
import { Badge } from "@/components/ui/badge";
import { disciplinas } from "@/lib/academic/store";
import { cn } from "@/lib/utils";
import { DIFICULDADE_LABEL, LETRAS, TIPO_QUESTAO_LABEL, type Questao } from "@/lib/pratica/types";

const TOM_DIFICULDADE = { facil: "salvia", media: "bege", dificil: "rosa" } as const;
const TOM_TIPO = { objetiva: "azul", discursiva: "lilas", caso: "accent" } as const;

export function QuestaoMeta({ q, className }: { q: Questao; className?: string }) {
  const d = disciplinas.useItem(q.disciplinaId || undefined);
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <Badge tone={TOM_TIPO[q.tipo]}>{TIPO_QUESTAO_LABEL[q.tipo]}</Badge>
      <Badge tone={TOM_DIFICULDADE[q.dificuldade]}>{DIFICULDADE_LABEL[q.dificuldade]}</Badge>
      {d && <span className="text-[12.5px] text-muted">{d.nome}</span>}
      {q.assunto && <span className="text-[12.5px] text-muted">· {q.assunto}</span>}
      {q.subassunto && <span className="text-[12.5px] text-muted">› {q.subassunto}</span>}
    </div>
  );
}

const SEM_MARGEM = "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0";

export function Enunciado({ q, idPrefix }: { q: Questao; idPrefix: string }) {
  return (
    <div className="flex flex-col gap-3">
      <Markdown source={q.enunciado} idPrefix={`${idPrefix}-e`} className={SEM_MARGEM} />
      {q.perguntas.length > 0 && (
        <ol className="ml-5 flex list-decimal flex-col gap-1.5 text-[15px] text-text">
          {q.perguntas.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Ordem de exibição das alternativas (índices originais). */
export const ordemPadrao = (q: Questao) => q.alternativas.map((_, i) => i);

/**
 * Alternativas de uma objetiva. `escolhida` é o índice original; as letras
 * seguem a ordem mostrada. Com `revelar`, marca a certa e a errada escolhida
 * e mostra as justificativas.
 */
export function Alternativas({
  q,
  ordem = ordemPadrao(q),
  escolhida,
  onEscolher,
  revelar,
  name,
  disabled,
}: {
  q: Questao;
  ordem?: number[];
  escolhida: number;
  onEscolher?: (i: number) => void;
  revelar: boolean;
  name: string;
  disabled?: boolean;
}) {
  const valida = ordem.length === q.alternativas.length ? ordem : ordemPadrao(q);
  return (
    <div role="radiogroup" aria-label="Alternativas" className="flex flex-col gap-1.5">
      {valida.map((orig, pos) => {
        const marcada = escolhida === orig;
        const certa = revelar && orig === q.correta;
        const errada = revelar && marcada && orig !== q.correta;
        const just = revelar ? q.justificativas[orig] : "";
        return (
          <label
            key={orig}
            data-alternativa={LETRAS[pos]}
            className={cn(
              "flex gap-2.5 rounded-xl border px-3 py-2.5 text-[15px] transition",
              disabled || revelar ? "cursor-default" : "cursor-pointer",
              certa ? "border-salvia bg-salvia-soft" : errada ? "border-danger bg-danger-soft" : marcada ? "border-accent bg-accent-soft/50" : "border-border",
              !disabled && !revelar && !marcada && "hover:bg-surface-2/60",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={marcada}
              disabled={disabled || revelar}
              onChange={() => onEscolher?.(orig)}
            />
            <span className="font-semibold">{LETRAS[pos]})</span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-pre-line">{q.alternativas[orig]}</span>
              {just && <span className="mt-1 block text-[13px] leading-relaxed text-muted">{just}</span>}
            </span>
            {certa && <Check className="mt-0.5 size-4 shrink-0 text-salvia" aria-label="Correta" />}
            {errada && <X className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Sua resposta, incorreta" />}
          </label>
        );
      })}
    </div>
  );
}

/** Letra da alternativa original `i` na ordem mostrada. */
export function letraDe(q: Questao, i: number, ordem = ordemPadrao(q)) {
  const valida = ordem.length === q.alternativas.length ? ordem : ordemPadrao(q);
  const pos = valida.indexOf(i);
  return pos >= 0 ? LETRAS[pos] : "—";
}

/** Gabarito comentado: resposta-modelo, critérios, comentário e fonte. */
export function Gabarito({ q, idPrefix, ordem }: { q: Questao; idPrefix: string; ordem?: number[] }) {
  const vazio = !q.comentario && !q.respostaModelo && !q.criterios.length && !q.fonte && q.tipo !== "objetiva";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-2/40 px-4 py-3.5" data-gabarito>
      {q.tipo === "objetiva" && (
        <p className="text-[14px] font-medium text-text">
          Resposta: {letraDe(q, q.correta, ordem)}
        </p>
      )}
      {q.respostaModelo && (
        <div>
          <p className="mb-1 text-[13px] font-medium text-muted">{q.tipo === "caso" ? "Resolução" : "Resposta-modelo"}</p>
          <Markdown source={q.respostaModelo} idPrefix={`${idPrefix}-rm`} className={SEM_MARGEM} />
        </div>
      )}
      {q.criterios.length > 0 && (
        <div>
          <p className="mb-1 text-[13px] font-medium text-muted">Critérios de correção</p>
          <ul className="ml-5 list-disc text-[14px] text-text">
            {q.criterios.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {q.comentario && (
        <div>
          <p className="mb-1 text-[13px] font-medium text-muted">Comentário</p>
          <Markdown source={q.comentario} idPrefix={`${idPrefix}-c`} className={SEM_MARGEM} />
        </div>
      )}
      {q.fonte && <p className="text-[12.5px] text-muted">Fonte: {q.fonte.replace(/^\[fonte:\s*/i, "").replace(/\]$/, "")}</p>}
      {vazio && <p className="text-[13px] text-muted">Esta questão não tem resposta-modelo nem comentário cadastrados.</p>}
    </div>
  );
}

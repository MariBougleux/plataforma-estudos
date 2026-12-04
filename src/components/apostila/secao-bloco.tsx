import { memo } from "react";
import { AlertTriangle, BookMarked, CheckCircle2, Circle, CircleHelp, History, Layers, Loader2, Pencil, RefreshCw, Star } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import type { ItemLeitura } from "@/lib/apostila/plan";
import type { Secao } from "@/lib/apostila/types";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";
import { DadosView } from "./dados-view";

/** O texto gerado começa com "## Título"; o leitor já mostra o título da seção. */
export function semPrimeiroTitulo(md: string) {
  return md.replace(/^\s*##\s+[^\n]*\n?/, "");
}

export type AcoesSecao = {
  estudada: boolean;
  favorita: boolean;
  podeRegerar: boolean;
  onEstudada: () => void;
  onFavorita: () => void;
  onEditar?: () => void;
  onHistorico?: () => void;
  onRegerar?: () => void;
  /** Seções de questões ou flashcards: quantos itens ainda não estão no banco de questões ou nos baralhos. */
  banco?: { destino: "questoes" | "flashcards"; faltam: number; total: number; importar: () => void };
};

/** Uma seção da apostila (ou o espaço dela, enquanto não é gerada). */
export const SecaoBloco = memo(function SecaoBloco({
  item,
  secao,
  gerandoAgora,
  markdownGabarito,
  gabaritoId,
  acoes,
}: {
  item: ItemLeitura;
  secao?: Secao;
  gerandoAgora: boolean;
  /** Só para a seção virtual do gabarito. */
  markdownGabarito?: string;
  gabaritoId: string;
  acoes: AcoesSecao;
}) {
  const e = item.etapa;
  const titulo = secao?.titulo || item.titulo;
  const temConteudo = !!secao || !!markdownGabarito;
  const prefixo = `s-${item.id}`;

  let corpo;
  if (markdownGabarito !== undefined) {
    corpo = markdownGabarito ? (
      <Markdown source={semPrimeiroTitulo(markdownGabarito)} idPrefix={prefixo} />
    ) : (
      <p className="text-[14px] text-muted">O gabarito aparece aqui quando as questões forem geradas.</p>
    );
  } else if (secao) {
    corpo = secao.dados ? <DadosView d={secao.dados} idPrefix={prefixo} gabaritoId={gabaritoId} /> : <Markdown source={semPrimeiroTitulo(secao.markdown)} idPrefix={prefixo} />;
  } else if (gerandoAgora) {
    corpo = (
      <p className="flex items-center gap-2 text-[14px] text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Gerando esta seção agora…
      </p>
    );
  } else if (e?.status === "erro") {
    corpo = (
      <p className="flex gap-2 text-[14px] text-text">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        <span>
          Não foi gerada: {e.erro || "erro desconhecido"} <span className="text-muted">Use “Continuar” no painel de geração para tentar de novo.</span>
        </span>
      </p>
    );
  } else {
    corpo = <p className="text-[14px] text-muted">{e?.id === "teoria" ? "Os assuntos são definidos pela análise dos materiais; cada um vira uma seção." : "Ainda não gerada."}</p>;
  }

  return (
    <section id={`secao-${item.id}`} data-secao={item.id} data-origem={secao?.origem} className="scroll-mt-32 border-t border-border pt-8 first:border-0 first:pt-0">
      <header className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-[24px] leading-tight font-medium text-text">{titulo}</h2>
        {temConteudo && (
          <div className="flex shrink-0 items-center gap-0.5" data-nao-exportar>
            <IconButton label={acoes.favorita ? "Tirar dos favoritos" : "Marcar como favorita"} onClick={acoes.onFavorita} aria-pressed={acoes.favorita}>
              <Star className={cn("size-4", acoes.favorita && "fill-current text-bege")} aria-hidden />
            </IconButton>
            {acoes.onEditar && (
              <IconButton label="Editar o texto" onClick={acoes.onEditar}>
                <Pencil className="size-4" aria-hidden />
              </IconButton>
            )}
            {acoes.onHistorico && (
              <IconButton label="Versões anteriores" onClick={acoes.onHistorico}>
                <History className="size-4" aria-hidden />
              </IconButton>
            )}
            {acoes.onRegerar && (
              <IconButton label="Gerar de novo com a IA" onClick={acoes.onRegerar} disabled={!acoes.podeRegerar}>
                <RefreshCw className="size-4" aria-hidden />
              </IconButton>
            )}
          </div>
        )}
      </header>
      {secao?.origem === "complementar" && (
        <p className="mb-3 flex gap-2 rounded-xl bg-azul-soft px-3 py-2 text-[13px] text-text" data-sem-grifo>
          <BookMarked className="mt-0.5 size-4 shrink-0 text-azul" aria-hidden />
          Seção complementar: não vem dos seus materiais e não tem referência verificada (a IA não acessa a internet). Confira na fonte oficial.
        </p>
      )}
      {secao?.aviso && (
        <p className="mb-3 flex gap-2 rounded-xl bg-bege-soft px-3 py-2 text-[13px] text-text" data-sem-grifo>
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bege" aria-hidden />
          {secao.aviso}
        </p>
      )}
      <div data-secao-texto={item.id}>{corpo}</div>
      {temConteudo && (
        <div className="mt-5 flex flex-wrap items-center gap-2" data-nao-exportar data-sem-grifo>
          <Button size="sm" variant={acoes.estudada ? "soft" : "outline"} onClick={acoes.onEstudada} aria-pressed={acoes.estudada}>
            {acoes.estudada ? <CheckCircle2 className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
            {acoes.estudada ? "Estudada" : "Marcar como estudada"}
          </Button>
          {acoes.banco &&
            (acoes.banco.faltam ? (
              <Button size="sm" variant="outline" onClick={acoes.banco.importar}>
                {acoes.banco.destino === "flashcards" ? <Layers className="size-4" aria-hidden /> : <CircleHelp className="size-4" aria-hidden />}
                {acoes.banco.destino === "flashcards" ? "Levar para os flashcards" : "Adicionar ao banco de questões"} ({acoes.banco.faltam})
              </Button>
            ) : (
              <a href={`#${acoes.banco.destino}`} className="inline-flex items-center gap-1.5 px-2 text-[13px] text-muted hover:text-text">
                <CheckCircle2 className="size-4 text-salvia" aria-hidden /> {acoes.banco.destino === "flashcards" ? "Nos flashcards, com revisão espaçada" : "No banco de questões"}
              </a>
            ))}
        </div>
      )}
    </section>
  );
});

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Loader2, Pause, Play, Square, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { progresso } from "@/lib/apostila/plan";
import { iniciar, ocupadaEmOutraAba, parar, pausar, useGeracao } from "@/lib/apostila/runner";
import type { Apostila, Etapa } from "@/lib/apostila/types";
import { cn } from "@/lib/utils";

function Tempo({ desde }: { desde: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((Date.now() - desde) / 1000));
  return <span className="tabular-nums">{s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`}</span>;
}

function IconeEtapa({ e, ativa }: { e: Etapa; ativa: boolean }) {
  if (ativa) return <Loader2 className="size-4 shrink-0 animate-spin text-accent" aria-label="Gerando" />;
  if (e.status === "feita") return <CheckCircle2 className="size-4 shrink-0 text-salvia" aria-label="Concluída" />;
  if (e.status === "erro") return <XCircle className="size-4 shrink-0 text-danger" aria-label="Erro" />;
  return <Circle className="size-4 shrink-0 text-muted/60" aria-label="Pendente" />;
}

/** Progresso da geração, com pausar, parar e continuar. */
export function GeracaoPainel({ a }: { a: Apostila }) {
  const g = useGeracao();
  const avail = useAiAvailability();
  const [aberto, setAberto] = useState(false);
  const ativa = g.apostilaId === a.id;
  const p = progresso(a.etapas);
  const outraAba = !ativa && ocupadaEmOutraAba(a);
  const etapaAtual = ativa ? a.etapas.find((e) => e.id === g.etapaId) : undefined;
  const erroInicio = g.erroApostila === a.id ? g.erro : "";
  const ocupadoComOutra = g.fase !== "parado" && !ativa;
  const falta = p.total - p.feitas;
  if (!ativa && falta === 0 && !erroInicio) return null;

  return (
    <section className="mb-6 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5" aria-label="Geração da apostila" data-nao-exportar>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-text">
            {ativa
              ? g.fase === "pausando"
                ? "Pausando ao fim desta etapa…"
                : g.fase === "parando"
                  ? "Parando…"
                  : "Gerando a apostila"
              : outraAba
                ? "Sendo gerada em outra aba ou aparelho"
                : p.feitas === 0
                  ? "Geração ainda não começou"
                  : "Geração pausada"}
          </p>
          <p className="text-[12.5px] text-muted">
            {p.feitas} de {p.total} etapas concluídas
            {p.erros ? ` · ${p.erros} com erro` : ""}
            {a.etapas.some((e) => e.id === "teoria") ? " · a teoria vira uma etapa por assunto depois da análise" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ativa ? (
            <>
              <Button size="sm" variant="outline" onClick={pausar} disabled={g.fase !== "executando"}>
                <Pause className="size-4" aria-hidden /> Pausar
              </Button>
              <Button size="sm" variant="danger" onClick={parar} disabled={g.fase === "parando"}>
                <Square className="size-3.5" aria-hidden /> Parar agora
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => iniciar(a.id)} disabled={outraAba || ocupadoComOutra || avail === "indisponivel" || avail === "negada"}>
              <Play className="size-4" aria-hidden /> {p.feitas === 0 && !p.erros ? "Começar" : "Continuar"}
            </Button>
          )}
        </div>
      </div>
      <ProgressBar value={p.fracao} className="mt-3" label="Etapas concluídas" />

      {ativa && (
        <div className="mt-3 rounded-xl bg-surface-2/70 px-3 py-2.5 text-[13px]" role="status" aria-live="polite">
          <p className="font-medium text-text">
            {etapaAtual ? etapaAtual.titulo : "Preparando…"} {g.inicioEtapa > 0 && <span className="font-normal text-muted">· <Tempo desde={g.inicioEtapa} /></span>}
          </p>
          <p className="text-muted">
            {g.detalhe ||
              (g.parcial
                ? `Recebendo… ${g.parcial.length.toLocaleString("pt-BR")} caracteres`
                : "Aguardando a resposta do Claude (os níveis Padrão e Avançado pensam antes de escrever: pode levar até um minuto).")}
          </p>
          {g.parcial && !g.parcial.trimStart().startsWith("{") && (
            <p className="mt-1.5 line-clamp-3 font-reading text-[13px] whitespace-pre-line text-text/80">{g.parcial.slice(-400)}</p>
          )}
        </div>
      )}
      {ativa && <p className="mt-2 text-[12px] text-muted">Pode ler as seções prontas enquanto gera. Não feche esta aba: a geração roda nela.</p>}
      {outraAba && <p className="mt-2 text-[12.5px] text-muted">Para continuar aqui, pause ou feche a outra aba e espere cerca de um minuto.</p>}
      {ocupadoComOutra && <p className="mt-2 text-[12.5px] text-muted">Outra apostila está sendo gerada nesta aba. Ela precisa terminar ou ser pausada antes.</p>}
      {erroInicio && (
        <p className="mt-3 flex gap-2 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-text" role="alert">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          {erroInicio}
        </p>
      )}

      <button type="button" className="mt-3 text-[12.5px] text-accent underline underline-offset-2" onClick={() => setAberto((x) => !x)} aria-expanded={aberto}>
        {aberto ? "Esconder as etapas" : "Ver as etapas"}
      </button>
      {aberto && (
        <ol className="mt-2 flex flex-col gap-1.5">
          {a.etapas.map((e) => (
            <li key={e.id} className="flex gap-2 text-[13px]">
              <IconeEtapa e={e} ativa={ativa && g.etapaId === e.id} />
              <span className="min-w-0">
                <span className={cn(e.status === "feita" ? "text-muted" : "text-text")}>{e.titulo}</span>
                {e.erro && <span className="block text-[12px] text-danger">{e.erro}</span>}
                {e.aviso && <span className="block text-[12px] text-bege">{e.aviso}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

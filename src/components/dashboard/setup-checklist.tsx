import { ArrowRight, CircleCheck, Circle } from "lucide-react";
import { DEFAULT_PREFERENCES } from "@/lib/preferences/types";
import { usePreferences, usePreferencesStatus } from "@/lib/preferences/store";
import { BUILT_IN_PROMPT_VERSIONS, useStudyPrompt } from "@/lib/ai/study-prompt-store";
import { openSettingsSection } from "@/lib/settings-nav";
import { disciplinas } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { href } from "@/lib/router";
import { cn } from "@/lib/utils";

type Step = { label: string; detail: string; done: boolean; section?: string; to?: string; phase?: number };

/** Lista de configuração inicial. Os itens marcados refletem o que já foi feito de verdade. */
export function SetupChecklist() {
  const prefs = usePreferences();
  const { versions } = useStudyPrompt();
  const status = usePreferencesStatus();
  const discCount = disciplinas.useAll().length;
  const matCount = materiais.useAll().length;
  const personalized =
    prefs.userName.trim() !== "" ||
    prefs.platformName !== DEFAULT_PREFERENCES.platformName ||
    prefs.accent !== DEFAULT_PREFERENCES.accent;

  const steps: Step[] = [
    {
      label: "Personalizar a plataforma",
      detail: "Seu nome, o nome da plataforma e a cor de destaque.",
      done: personalized,
      section: "perfil",
    },
    {
      label: "Revisar o prompt de estudo",
      detail: versions.length > BUILT_IN_PROMPT_VERSIONS ? "Você já salvou uma versão própria." : "Já está salvo; você pode ajustar quando quiser.",
      done: true,
      section: "ia",
    },
    {
      label: "Salvar na sua conta",
      detail:
        status.kind === "local"
          ? "Abra a plataforma pelo claude.ai para salvar seus dados."
          : status.kind === "erro"
            ? status.message
            : "Automático: seus dados ficam no claude.ai, numa área só sua.",
      done: status.kind === "salvo" || status.kind === "salvando",
    },
    {
      label: "Cadastrar suas disciplinas",
      detail: discCount ? `${discCount} ${discCount === 1 ? "disciplina cadastrada" : "disciplinas cadastradas"}.` : "Curso, semestre e disciplinas, com aulas e datas de prova.",
      done: discCount > 0,
      to: href("cursos"),
    },
    {
      label: "Enviar o primeiro material",
      detail: matCount ? `${matCount} ${matCount === 1 ? "material" : "materiais"} na Biblioteca.` : "PDFs e slides das aulas, ligados às disciplinas.",
      done: matCount > 0,
      to: href("biblioteca"),
    },
    {
      label: "Autorizar a inteligência artificial",
      detail: prefs.iaUsadaEm
        ? "Autorizada. Gere estudos em Estudos com IA."
        : "Um teste rápido em Configurações; o claude.ai pergunta se você permite.",
      done: !!prefs.iaUsadaEm,
      section: "ia",
    },
  ];

  return (
    <ol className="flex flex-col gap-1">
      {steps.map((step) => {
        const Icon = step.done ? CircleCheck : Circle;
        const content = (
          <>
            <Icon
              className={cn("mt-0.5 size-[18px] shrink-0", step.done ? "text-salvia" : "text-muted/60")}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className={cn("block text-[14px] font-medium", step.done ? "text-muted" : "text-text")}>
                {step.label}
                <span className="sr-only">{step.done ? " (concluído)" : " (pendente)"}</span>
              </span>
              <span className="block text-[12.5px] leading-relaxed text-muted">{step.detail}</span>
            </span>
            {step.section || step.to ? (
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
            ) : step.phase ? (
              <span className="mt-0.5 shrink-0 text-[11px] font-medium text-muted">Fase {step.phase}</span>
            ) : null}
          </>
        );
        return (
          <li key={step.label}>
            {step.section ? (
              <button
                type="button"
                onClick={() => openSettingsSection(step.section!)}
                className="flex w-full gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-2"
              >
                {content}
              </button>
            ) : step.to ? (
              <a href={step.to} className="flex w-full gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                {content}
              </a>
            ) : (
              <div className="flex gap-3 px-2 py-2.5">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

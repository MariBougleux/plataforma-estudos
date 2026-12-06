import { useState } from "react";
import { ChevronDown, History, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PLATFORM_RULES } from "@/lib/ai/platform-rules";
import { activateStudyPromptVersion, MAX_PROMPT_CHARS, saveStudyPrompt, useStudyPrompt } from "@/lib/ai/study-prompt-store";
import { cn } from "@/lib/utils";
import { FONO_STUDY_PROMPT } from "@/lib/ai/default-study-prompt";
import { usePreferences } from "@/lib/preferences/store";
import { inputClasses } from "@/components/ui/field";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function StudyPromptEditor() {
  const { versions, active } = useStudyPrompt();
  // Rascunho local; null = sem edição em andamento (mostra a versão ativa).
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const value = draft ?? active.content;
  const dirty = draft !== null && draft !== active.content;
  const tooLong = value.length > MAX_PROMPT_CHARS;
  const curso = usePreferences().course.trim();
  const falaDeEnfermagem = /enfermagem/i.test(active.content) && !/enferm/i.test(curso);
  const ehFono = /fono/i.test(curso);

  async function usarModeloFono() {
    setSaving(true);
    setError("");
    try {
      const version = await saveStudyPrompt(FONO_STUDY_PROMPT, "Adaptado para Fonoaudiologia");
      setDraft(null);
      setSavedMessage(`Versão ${version} (Fonoaudiologia) salva e ativada. As anteriores continuam no histórico.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (!dirty || !draft?.trim() || tooLong) return;
    setSaving(true);
    setError("");
    try {
      const version = await saveStudyPrompt(draft, note.trim() || undefined);
      setDraft(null);
      setNote("");
      setSavedMessage(`Versão ${version} salva e ativada.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="studyPrompt" className="text-[13px] font-medium text-text">
          Prompt de estudo
        </label>
        <Badge tone="salvia" className="ml-auto">
          Versão ativa: {active.version}
        </Badge>
      </div>
      {falaDeEnfermagem && draft === null && (
        <div className="rounded-xl border border-bege/40 bg-bege-soft px-4 py-3 text-[13.5px] text-text" data-aviso-prompt>
          {ehFono ? (
            <>
              <p>O prompt de estudo ativo foi escrito para Enfermagem (cuidados e diagnósticos de Enfermagem, NANDA-I, COFEN), mas o seu curso é {curso}.</p>
              <p className="mt-1 text-muted">Há um modelo com a mesma estrutura (itens 1 a 14) adaptado para Fonoaudiologia: avaliação e instrumentos, diagnóstico e conduta fonoaudiológica, CFFa e SBFa.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void usarModeloFono()} disabled={saving}>
                  Usar o modelo de Fonoaudiologia
                </Button>
                <Button size="sm" variant="outline" onClick={() => (setDraft(FONO_STUDY_PROMPT), setNote("Adaptado para Fonoaudiologia"))}>
                  Ver e ajustar antes de salvar
                </Button>
              </div>
            </>
          ) : (
            <p>
              O prompt de estudo ativo fala de Enfermagem.{" "}
              {curso ? `Pelo seu perfil, a IA adapta para ${curso}, mas o ideal é editar o texto abaixo.` : "Preencha o seu curso no Perfil para a IA adaptar, ou edite o texto abaixo."}
            </p>
          )}
        </div>
      )}
      <textarea
        id="studyPrompt"
        value={value}
        onChange={(e) => {
          setDraft(e.target.value);
          setSavedMessage("");
        }}
        rows={16}
        spellCheck
        className={cn(inputClasses, "h-auto min-h-[320px] resize-y py-3 font-reading text-[14px] leading-relaxed")}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="promptNote" className="text-[12.5px] text-muted">
            Nota da versão (opcional)
          </label>
          <input
            id="promptNote"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: acrescentei foco em farmacologia"
            className={inputClasses}
          />
        </div>
        <div className="flex gap-2">
          {dirty && (
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Descartar
            </Button>
          )}
          <Button onClick={save} disabled={!dirty || saving || tooLong}>
            {saving ? "Salvando…" : "Salvar como nova versão"}
          </Button>
        </div>
      </div>
      <div className="flex min-h-5 flex-wrap justify-between gap-2 text-[12.5px]" role="status">
        <span className={error || tooLong ? "text-danger" : "text-salvia"}>
          {tooLong ? `O prompt passa do limite de ${MAX_PROMPT_CHARS.toLocaleString("pt-BR")} caracteres.` : error || savedMessage}
        </span>
        <span className="text-muted">{value.length.toLocaleString("pt-BR")} caracteres</span>
      </div>

      <details className="group rounded-xl border border-border">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13.5px] font-medium text-text">
          <History className="size-4 text-muted" aria-hidden />
          Histórico de versões ({versions.length})
          <ChevronDown className="ml-auto size-4 text-muted transition group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="flex flex-col border-t border-border">
          {[...versions].reverse().map((v) => (
            <li key={v.version} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
              <span className="text-[13.5px] font-medium text-text">Versão {v.version}</span>
              <span className="text-[12.5px] text-muted">
                {dateFormat.format(new Date(v.createdAt))}
                {v.note ? ` · ${v.note}` : ""}
              </span>
              {v.version === active.version ? (
                <Badge tone="salvia" className="ml-auto">
                  Ativa
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto"
                  onClick={() => {
                    void activateStudyPromptVersion(v.version);
                    setDraft(null);
                    setError("");
                    setSavedMessage(`Versão ${v.version} ativada.`);
                  }}
                >
                  Usar esta versão
                </Button>
              )}
            </li>
          ))}
        </ul>
      </details>

      <details className="group rounded-xl border border-border">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13.5px] font-medium text-text">
          <Lock className="size-4 text-muted" aria-hidden />
          Regras fixas da plataforma
          <ChevronDown className="ml-auto size-4 text-muted transition group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-border px-4 py-3">
          <p className="mb-2 text-[12.5px] text-muted">
            Acrescentadas automaticamente a toda geração, depois do seu prompt. Garantem a separação entre material e conteúdo
            complementar, a proibição de referências inventadas e o uso apenas de casos fictícios.
          </p>
          <pre className="font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-text">{PLATFORM_RULES}</pre>
        </div>
      </details>
    </div>
  );
}

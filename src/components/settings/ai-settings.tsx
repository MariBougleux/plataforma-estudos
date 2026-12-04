import { useState, useSyncExternalStore } from "react";
import { CheckCircle2, Loader2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { updatePreferences, usePreferences } from "@/lib/preferences/store";
import { AI_TASKS, AI_TASK_LABELS, MODEL_TIERS, MODEL_TIER_LABELS, type AiTask, type ModelTierPref } from "@/lib/preferences/types";
import { aiAvailability, aiErrorMessage, ask } from "@/platform/ai";
import { formatDateTime } from "@/lib/dates";

export function useAiAvailability() {
  return useSyncExternalStore(aiAvailability.subscribe, aiAvailability.get);
}

/** Autorização (primeira chamada) e nível do modelo por tarefa. */
export function AiSettings() {
  const prefs = usePreferences();
  const avail = useAiAvailability();
  const [test, setTest] = useState<{ state: "idle" | "testando" | "ok" | "erro"; msg?: string }>({ state: "idle" });

  const runTest = async () => {
    setTest({ state: "testando" });
    try {
      const r = await ask("Responda apenas com a palavra: funcionando", { tier: "quick", cache: false });
      setTest({ state: "ok", msg: r.text.trim().slice(0, 60) });
    } catch (e) {
      setTest({ state: "erro", msg: aiErrorMessage(e) });
    }
  };

  return (
    <div className="mt-6 flex flex-col gap-5 border-t border-border pt-5">
      <div>
        <p className="text-[13.5px] font-medium text-text">Claude da sua conta</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
          A IA é o Claude da conta com que você abriu o claude.ai, sem chave de API e sem custo à parte: cada geração usa o limite de uso do seu plano. Na
          primeira chamada de cada visita, o claude.ai pergunta se você permite. A IA não acessa a internet.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={runTest} disabled={test.state === "testando" || avail === "indisponivel"}>
            {test.state === "testando" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {prefs.iaUsadaEm ? "Testar a IA" : "Autorizar e testar a IA"}
          </Button>
          <p className="text-[12.5px] text-muted" role="status">
            {test.state === "ok" ? (
              <span className="inline-flex items-center gap-1 text-text">
                <CheckCircle2 className="size-4 text-salvia" aria-hidden /> Funcionando.
              </span>
            ) : test.state === "erro" ? (
              <span className="inline-flex items-center gap-1 text-text">
                <XCircle className="size-4 text-danger" aria-hidden /> {test.msg}
              </span>
            ) : avail === "indisponivel" ? (
              "A IA só funciona com a plataforma aberta no claude.ai."
            ) : avail === "negada" ? (
              "Uso não autorizado nesta visita. Recarregue a página para ser perguntado de novo."
            ) : prefs.iaUsadaEm ? (
              `Usada pela primeira vez em ${formatDateTime(prefs.iaUsadaEm)}.`
            ) : (
              "Um teste curto, que consome muito pouco do seu limite."
            )}
          </p>
        </div>
      </div>

      <div>
        <p className="text-[13.5px] font-medium text-text">Nível do modelo por tarefa</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
          {MODEL_TIER_LABELS.quick.label}: {MODEL_TIER_LABELS.quick.hint.toLowerCase()} {MODEL_TIER_LABELS.default.label}:{" "}
          {MODEL_TIER_LABELS.default.hint.toLowerCase()} {MODEL_TIER_LABELS.complex.label}: {MODEL_TIER_LABELS.complex.hint.toLowerCase()} Se o seu plano não
          tiver o nível escolhido, o claude.ai usa o mais próximo.
        </p>
        <ul className="mt-3 flex flex-col divide-y divide-border rounded-xl border border-border">
          {AI_TASKS.map((t: AiTask) => (
            <li key={t} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <label htmlFor={`tier-${t}`} className="block text-[13.5px] text-text">
                  {AI_TASK_LABELS[t].label}
                </label>
                <p className="text-[12px] text-muted">{AI_TASK_LABELS[t].hint}</p>
              </div>
              <Select
                id={`tier-${t}`}
                value={prefs.aiTiers[t]}
                onChange={(e) => updatePreferences({ aiTiers: { ...prefs.aiTiers, [t]: e.target.value as ModelTierPref } })}
                className="w-full sm:w-40"
              >
                {MODEL_TIERS.map((m) => (
                  <option key={m} value={m}>
                    {MODEL_TIER_LABELS[m].label}
                  </option>
                ))}
              </Select>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

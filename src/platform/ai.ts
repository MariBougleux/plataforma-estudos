/**
 * IA: o Claude da conta de quem está usando (capacidade "sample" do claude.ai).
 * Sem chave de API. A primeira chamada em cada visita pede autorização.
 * Cada chamada é independente (sem memória): instrução, dados e formato vão juntos.
 */
import { capability } from "./claude";

export type ModelTier = "quick" | "default" | "complex";

export type AiError = { code: string; message: string; text?: string; reason?: string };

type SampleOptions = {
  onText?: (u: { text: string; delta: string }) => void;
  signal?: AbortSignal;
  images?: Blob[];
  modelTier?: ModelTier;
  cache?: boolean | { gcTime?: number; refresh?: boolean };
};
type SampleResult = { text: string; truncated: boolean; modelTierApplied: ModelTier };
type Limits = {
  maxPromptBytes: number;
  images?: { maxCount: number; maxInputBytes: number; mediaTypes: string[] };
  modelTiers?: string[];
};
type SampleFn = ((input: string, options?: SampleOptions) => Promise<SampleResult>) & {
  json<T>(input: string, options?: SampleOptions): Promise<T>;
  limits(): Promise<Limits>;
};

/** Limite do claude.ai para o texto de uma chamada (256 KiB). */
export const MAX_PROMPT_BYTES = 262_144;
const encoder = new TextEncoder();
export const byteLength = (s: string) => encoder.encode(s).length;

export function getSample(): Promise<SampleFn | null> {
  return capability("sample") as Promise<SampleFn | null>;
}

let limitsPromise: Promise<Limits | null> | null = null;
export function aiLimits(): Promise<Limits | null> {
  limitsPromise ??= getSample().then((s) => (s ? s.limits().catch(() => null) : null));
  return limitsPromise;
}

// ---- Estado da IA nesta visita (para esconder ou explicar) ----

export type AiAvailability = "verificando" | "disponivel" | "indisponivel" | "negada";
let availability: AiAvailability = "verificando";
const listeners = new Set<() => void>();
function setAvailability(a: AiAvailability) {
  if (availability === a) return;
  availability = a;
  listeners.forEach((l) => l());
}
getSample().then((s) => setAvailability(s ? "disponivel" : "indisponivel"));
export const aiAvailability = {
  get: () => availability,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Códigos em que a IA fica indisponível pelo resto da visita (não adianta tentar de novo agora). */
const PERMANENT = new Set(["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"]);

export function isAiError(e: unknown): e is AiError {
  return typeof e === "object" && e !== null && typeof (e as AiError).code === "string";
}
export const isPermanentAiError = (e: unknown) => isAiError(e) && PERMANENT.has(e.code);
export const isCancelled = (e: unknown) => isAiError(e) && e.code === "cancelled";

export function aiErrorMessage(e: unknown): string {
  if (!isAiError(e)) return e instanceof Error ? e.message : "Erro inesperado na IA.";
  switch (e.code) {
    case "cancelled":
      return "Interrompido.";
    case "not_granted":
      return "O uso do Claude não foi autorizado nesta visita. Recarregue a página e permita quando o claude.ai perguntar.";
    case "sampling_disabled":
      return "O Claude não está disponível para esta conta ou organização.";
    case "not_declared":
    case "capability_disabled":
    case "capability_removed":
      return "A IA não está disponível nesta visualização da plataforma.";
    case "rate_limited":
      return e.reason === "usage_limit"
        ? "Você atingiu o limite de uso do seu plano do Claude. Continue mais tarde; o que já foi gerado está salvo."
        : "Muitas chamadas seguidas. Espere alguns minutos e continue; o que já foi gerado está salvo.";
    case "session_expired":
      return "Sua sessão no claude.ai expirou. Entre de novo e continue.";
    case "prompt_too_large":
      return "O conteúdo enviado ficou grande demais para uma chamada. Selecione menos materiais.";
    case "refused":
      return "O Claude recusou esta solicitação. Tente com outros materiais ou outra instrução.";
    case "empty_completion":
      return "O Claude não respondeu nada. Tente de novo.";
    case "invalid_json":
      return "A resposta veio num formato inesperado. Tente de novo.";
    case "image_rejected":
      return "Uma das imagens foi recusada (formato ou tamanho).";
    case "images_unavailable":
      return "Esta visualização não pode enviar imagens ao Claude.";
    default:
      return "Falha temporária na comunicação com o Claude. Tente de novo.";
  }
}

let markUsed: (() => void) | null = null;
/** Chamado após a primeira resposta bem-sucedida (marca "IA autorizada" no perfil). */
export function onFirstSuccess(fn: () => void) {
  markUsed = fn;
}

function track<T>(p: Promise<T>): Promise<T> {
  return p.then(
    (v) => {
      setAvailability("disponivel");
      markUsed?.();
      markUsed = null;
      return v;
    },
    (e) => {
      if (isAiError(e) && e.code === "not_granted") setAvailability("negada");
      else if (isPermanentAiError(e)) setAvailability("indisponivel");
      throw e;
    },
  );
}

export type AskOptions = {
  tier?: ModelTier;
  onText?: (text: string) => void;
  signal?: AbortSignal;
  images?: Blob[];
  /** false: sempre pergunta de novo (regenerar). */
  cache?: boolean;
};

function options(o: AskOptions): SampleOptions {
  return {
    modelTier: o.tier ?? "default",
    ...(o.onText ? { onText: ({ text }: { text: string }) => o.onText!(text) } : {}),
    ...(o.signal ? { signal: o.signal } : {}),
    ...(o.images?.length ? { images: o.images } : {}),
    ...(o.cache === false ? { cache: false } : {}),
  };
}

const UNAVAILABLE: AiError = { code: "capability_disabled", message: "sample indisponível" };

export async function ask(prompt: string, o: AskOptions = {}): Promise<SampleResult> {
  const sample = await getSample();
  if (!sample) throw UNAVAILABLE;
  if (byteLength(prompt) > MAX_PROMPT_BYTES) throw { code: "prompt_too_large", message: "" } satisfies AiError;
  return track(sample(prompt, options(o)));
}

export async function askJson<T>(prompt: string, o: AskOptions = {}): Promise<T> {
  const sample = await getSample();
  if (!sample) throw UNAVAILABLE;
  if (byteLength(prompt) > MAX_PROMPT_BYTES) throw { code: "prompt_too_large", message: "" } satisfies AiError;
  return track(sample.json<T>(prompt, options(o)));
}

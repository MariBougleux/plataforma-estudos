import { Check } from "lucide-react";
import { SUBJECT_ICONS, SUBJECT_ICON_KEYS } from "@/lib/academic/icons";
import { SUBJECT_TONES } from "@/lib/academic/types";
import { TONE_CLASSES, type Tone } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONE_LABELS: Record<string, string> = { lilas: "Lilás", rosa: "Rosa", salvia: "Sálvia", azul: "Azul", bege: "Bege" };

export function TonePicker({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
      {SUBJECT_TONES.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          aria-label={TONE_LABELS[t]}
          title={TONE_LABELS[t]}
          onClick={() => onChange(t)}
          className={cn(
            "inline-flex size-10 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition",
            TONE_CLASSES[t],
            value === t ? "ring-2 ring-text/60" : "hover:ring-2 hover:ring-border",
          )}
        >
          {value === t ? <Check className="size-4" aria-hidden /> : <span className="size-3 rounded-full bg-current" />}
        </button>
      ))}
    </div>
  );
}

export function IconPicker({ value, tone, onChange }: { value: string; tone: Tone; onChange: (k: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Ícone">
      {SUBJECT_ICON_KEYS.map((k) => {
        const { icon: Icon, label } = SUBJECT_ICONS[k];
        const active = value === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => onChange(k)}
            className={cn(
              "inline-flex aspect-square items-center justify-center rounded-xl border transition",
              active ? cn("border-transparent", TONE_CLASSES[tone]) : "border-border text-muted hover:bg-surface-2",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function SubjectIcon({ icon, tone, size = "md" }: { icon: string; tone: Tone; size?: "sm" | "md" | "lg" }) {
  const Icon = (SUBJECT_ICONS[icon] ?? SUBJECT_ICONS[SUBJECT_ICON_KEYS[0]]).icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        TONE_CLASSES[tone],
        size === "sm" ? "size-7 rounded-lg" : size === "lg" ? "size-12 rounded-2xl" : "size-9 rounded-xl",
      )}
    >
      <Icon className={size === "sm" ? "size-4" : size === "lg" ? "size-6" : "size-[18px]"} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

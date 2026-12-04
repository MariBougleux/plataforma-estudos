import { FileImage, FileText, FileType2, Link2, NotebookPen, Presentation, ScrollText, Video } from "lucide-react";
import type { MaterialKind } from "@/lib/library/types";
import { TONE_CLASSES, type Tone } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const MAP: Record<MaterialKind, { icon: typeof FileText; tone: Tone }> = {
  pdf: { icon: FileText, tone: "rosa" },
  imagem: { icon: FileImage, tone: "azul" },
  video: { icon: Video, tone: "lilas" },
  texto: { icon: ScrollText, tone: "bege" },
  documento: { icon: FileType2, tone: "azul" },
  slides: { icon: Presentation, tone: "bege" },
  link: { icon: Link2, tone: "salvia" },
  nota: { icon: NotebookPen, tone: "lilas" },
};

export function KindIcon({ kind, size = "md" }: { kind: MaterialKind; size?: "sm" | "md" }) {
  const { icon: Icon, tone } = MAP[kind];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", TONE_CLASSES[tone], size === "sm" ? "size-7 rounded-lg" : "size-9 rounded-xl")}>
      <Icon className={size === "sm" ? "size-4" : "size-[18px]"} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

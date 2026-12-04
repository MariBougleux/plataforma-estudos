/** Uma face do cartão: texto em Markdown (seguro) e a imagem, se houver. */
import { Markdown } from "@/components/apostila/markdown";
import { assetUrl } from "@/platform/assets";
import { cn } from "@/lib/utils";

export function FaceCartao({ texto, imagem, idPrefix, rotuloImagem, className }: { texto: string; imagem: string; idPrefix: string; rotuloImagem: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {texto.trim() && <Markdown source={texto} idPrefix={idPrefix} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />}
      {imagem && <img src={assetUrl(imagem)} alt={rotuloImagem} loading="lazy" className="max-h-[42vh] w-auto max-w-full self-center rounded-xl border border-border object-contain" />}
    </div>
  );
}

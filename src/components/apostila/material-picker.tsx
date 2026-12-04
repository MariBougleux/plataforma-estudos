import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { KindIcon } from "@/components/library/kind-icon";
import { inputClasses } from "@/components/ui/field";
import { materiais } from "@/lib/library/store";
import type { Material } from "@/lib/library/types";
import { precisaLeitura, utilizavel } from "@/lib/apostila/plan";
import { fold, matchesAll, terms } from "@/lib/text";
import { disciplinas } from "@/lib/academic/store";
import { cn } from "@/lib/utils";

/** Situação do material para a IA, em poucas palavras. */
export function situacaoIa(m: Material): { texto: string; ok: boolean } {
  if (m.tipo === "nota") return m.conteudo.trim() ? { texto: "Anotação", ok: true } : { texto: "Anotação vazia", ok: false };
  if (m.tipo === "video") return { texto: "Vídeo: a IA não assiste vídeos", ok: false };
  if (m.tipo === "link") return { texto: "Link: a IA não acessa a internet", ok: false };
  if (m.textoAssetId && m.textoStatus === "ok") return { texto: m.textoOrigem === "arquivo" ? "Texto pronto" : "Texto lido pela IA", ok: true };
  if (precisaLeitura(m))
    return { texto: m.tipo === "imagem" ? "Imagem: a IA lê antes de gerar" : `Escaneado: a IA lê as páginas antes${m.iaPaginas ? ` (${m.iaPaginas} já lidas)` : ""}`, ok: true };
  if (m.tipo === "imagem" && m.contentType === "image/svg+xml") return { texto: "SVG: formato que a IA não lê", ok: false };
  if (m.textoStatus === "pendente") return { texto: "Texto ainda sendo extraído", ok: false };
  if (m.textoStatus === "erro") return { texto: "Texto não extraído (tente de novo na página do material)", ok: false };
  return { texto: "Sem texto", ok: false };
}

/** Lista de materiais com caixas de seleção, filtro por disciplina e busca. */
export function MaterialPicker({
  value,
  onChange,
  disciplinaId,
  excluir = [],
  idPrefix,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  disciplinaId: string;
  excluir?: string[];
  idPrefix: string;
}) {
  const all = materiais.useAll();
  const discs = disciplinas.useAll();
  const [q, setQ] = useState("");
  const [todas, setTodas] = useState(!disciplinaId);
  const lista = useMemo(() => {
    const ts = terms(q);
    return all
      .filter((m) => !excluir.includes(m.id))
      .filter((m) => todas || !disciplinaId || m.disciplinaId === disciplinaId || value.includes(m.id))
      .filter((m) => !ts.length || matchesAll(fold(`${m.titulo} ${m.arquivoNome} ${m.etiquetas.join(" ")}`), ts));
  }, [all, q, todas, disciplinaId, excluir, value]);
  const nomeDisc = (id: string) => discs.find((d) => d.id === id)?.nome;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Buscar materiais</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input className={cn(inputClasses, "pl-9")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo nome ou etiqueta" />
        </label>
        {disciplinaId && (
          <label className="flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} className="accent-[var(--accent)]" />
            Mostrar de todas as disciplinas
          </label>
        )}
      </div>
      <ul className="max-h-[22rem] divide-y divide-border overflow-y-auto rounded-xl border border-border" aria-label="Materiais">
        {lista.length === 0 && <li className="px-3 py-4 text-[13px] text-muted">{all.length ? "Nenhum material encontrado com esse filtro." : "A biblioteca ainda está vazia."}</li>}
        {lista.map((m) => {
          const s = situacaoIa(m);
          const usavel = utilizavel(m);
          const id = `${idPrefix}-${m.id}`;
          return (
            <li key={m.id}>
              <label htmlFor={id} className={cn("flex items-center gap-3 px-3 py-2.5", usavel ? "cursor-pointer hover:bg-surface-2/60" : "opacity-60")}>
                <input
                  id={id}
                  type="checkbox"
                  checked={value.includes(m.id)}
                  disabled={!usavel && !value.includes(m.id)}
                  onChange={() => toggle(m.id)}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                <KindIcon kind={m.tipo} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-text">{m.titulo}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {[nomeDisc(m.disciplinaId), s.texto, m.paginas ? `${m.paginas} ${m.tipo === "slides" ? "slides" : "pág."}` : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

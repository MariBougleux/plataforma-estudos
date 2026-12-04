/** Campos dos flashcards: escolha de baralho (agrupado por disciplina) e assuntos já usados. */
import { useMemo, type SelectHTMLAttributes } from "react";
import { Select } from "@/components/ui/field";
import { disciplinas } from "@/lib/academic/store";
import { baralhos, cartoes } from "@/lib/flashcards/store";
import { sortPt } from "@/lib/text";

export function BaralhoSelect({ vazio, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { vazio?: string }) {
  const lista = baralhos.useAll();
  const discs = disciplinas.useAll();
  const grupos = useMemo(() => {
    const m = new Map<string, typeof lista>();
    for (const b of lista) m.set(b.disciplinaId, [...(m.get(b.disciplinaId) ?? []), b]);
    return [...m.entries()]
      .map(([id, bs]) => ({ id, nome: discs.find((d) => d.id === id)?.nome ?? "Sem disciplina", bs }))
      .sort((a, b) => (a.id ? 0 : 1) - (b.id ? 0 : 1) || sortPt(a.nome, b.nome));
  }, [lista, discs]);
  return (
    <Select {...props}>
      {vazio !== undefined && <option value="">{vazio}</option>}
      {grupos.map((g) => (
        <optgroup key={g.id || "sem"} label={g.nome}>
          {g.bs.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nome}
            </option>
          ))}
        </optgroup>
      ))}
      {children}
    </Select>
  );
}

/** Assuntos já usados nos cartões (de um baralho, ou de todos). */
export function useAssuntosCartoes(baralhoId = ""): string[] {
  const lista = cartoes.useAll();
  return useMemo(() => {
    const s = new Set<string>();
    for (const c of lista) if (c.assunto && (!baralhoId || c.baralhoId === baralhoId)) s.add(c.assunto);
    return [...s].sort(sortPt);
  }, [lista, baralhoId]);
}

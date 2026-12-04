import { Field, Select } from "@/components/ui/field";
import { aulas, disciplinas, periodos, programas } from "@/lib/academic/store";

/** Escolha de disciplina (agrupada por curso e semestre) e, opcionalmente, de aula. */
export function SubjectLessonSelect({
  disciplinaId,
  aulaId,
  onChange,
  idPrefix,
}: {
  disciplinaId: string;
  aulaId: string;
  onChange: (v: { disciplinaId: string; aulaId: string }) => void;
  idPrefix: string;
}) {
  const progs = programas.useAll();
  const pers = periodos.useAll();
  const discs = disciplinas.useAll();
  const lessons = aulas.useAll().filter((a) => a.disciplinaId === disciplinaId);
  const groups = pers
    .map((p) => ({ p, prog: progs.find((g) => g.id === p.programaId), ds: discs.filter((d) => d.periodoId === p.id) }))
    .filter((g) => g.ds.length);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Disciplina" htmlFor={`${idPrefix}-disc`} hint={discs.length ? undefined : "Nenhuma disciplina cadastrada ainda."}>
        <Select id={`${idPrefix}-disc`} value={disciplinaId} onChange={(e) => onChange({ disciplinaId: e.target.value, aulaId: "" })}>
          <option value="">Sem disciplina</option>
          {groups.map(({ p, prog, ds }) => (
            <optgroup key={p.id} label={[prog?.nome, p.nome].filter(Boolean).join(" · ")}>
              {ds.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                  {d.arquivada ? " (arquivada)" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Field>
      <Field label="Aula" htmlFor={`${idPrefix}-aula`} hint="Opcional.">
        <Select id={`${idPrefix}-aula`} value={aulaId} disabled={!disciplinaId} onChange={(e) => onChange({ disciplinaId, aulaId: e.target.value })}>
          <option value="">Nenhuma aula específica</option>
          {lessons.map((a) => (
            <option key={a.id} value={a.id}>
              {a.titulo}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

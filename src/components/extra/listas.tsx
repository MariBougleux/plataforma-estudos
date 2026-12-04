/** Listas de atividades de uma liga ou de um projeto: encontros, etapas, tarefas, leituras e anotações. */
import { useState, type ReactNode } from "react";
import { Check, ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/dates";
import { todayLocal, nowIso } from "@/lib/data/ids";
import { atividades, horasTexto } from "@/lib/extra/store";
import { TIPO_ATIVIDADE_CURTO, TOM_ATIVIDADE, type Atividade } from "@/lib/extra/types";
import { cn } from "@/lib/utils";

const dataTexto = (a: Atividade) => (a.data ? `${formatDate(a.data, "semana")}${a.hora ? ` · ${a.hora}` : ""}` : "");

function Acoes({ a, onEditar }: { a: Atividade; onEditar: (a: Atividade) => void }) {
  const [perguntar, setPerguntar] = useState(false);
  if (perguntar)
    return (
      <span className="flex items-center gap-1" role="group" aria-label={`Excluir ${a.titulo}?`}>
        <button type="button" className="rounded-full bg-danger-soft px-2.5 py-1 text-[12.5px] font-medium text-danger" onClick={() => atividades.remove(a.id)}>
          Excluir
        </button>
        <button type="button" className="rounded-full px-2 py-1 text-[12.5px] text-muted hover:text-text" onClick={() => setPerguntar(false)}>
          Cancelar
        </button>
      </span>
    );
  return (
    <span className="flex items-center">
      <button type="button" onClick={() => onEditar(a)} className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text" aria-label={`Editar ${a.titulo}`}>
        <Pencil className="size-3.5" aria-hidden />
      </button>
      <button type="button" onClick={() => setPerguntar(true)} className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-danger" aria-label={`Excluir ${a.titulo}`}>
        <Trash2 className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

function Detalhes({ a }: { a: Atividade }) {
  const [aberto, setAberto] = useState(false);
  if (!a.descricao.trim()) return null;
  const longo = a.descricao.length > 220 || a.descricao.split("\n").length > 3;
  return (
    <div className="mt-1.5">
      <p className={cn("text-[13.5px] leading-relaxed whitespace-pre-wrap text-text/90", !aberto && longo && "line-clamp-3")}>{a.descricao}</p>
      {longo && (
        <button type="button" onClick={() => setAberto(!aberto)} className="mt-0.5 text-[12.5px] text-accent hover:underline">
          {aberto ? "Mostrar menos" : "Mostrar tudo"}
        </button>
      )}
    </div>
  );
}

function Linha({ a, onEditar, inicio, extra }: { a: Atividade; onEditar: (a: Atividade) => void; inicio?: ReactNode; extra?: ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-border py-3 first:border-t-0" data-atividade={a.id}>
      {inicio}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone={TOM_ATIVIDADE[a.tipo]}>{TIPO_ATIVIDADE_CURTO[a.tipo]}</Badge>
          <span className={cn("text-[14.5px] font-medium text-text", a.concluido && a.tipo === "tarefa" && "text-muted line-through")}>{a.titulo}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-muted">{[dataTexto(a), a.duracao ? `${a.duracao} min` : "", a.local, a.horas ? horasTexto(a.horas) : ""].filter(Boolean).join(" · ")}</p>
        {extra}
        <Detalhes a={a} />
      </div>
      <Acoes a={a} onEditar={onEditar} />
    </li>
  );
}

function Marcar({ a, rotulo }: { a: Atividade; rotulo: string }) {
  return (
    <input
      type="checkbox"
      checked={a.concluido}
      onChange={() => atividades.update(a.id, { concluido: !a.concluido, atualizadoEm: nowIso() })}
      aria-label={`${rotulo}: ${a.titulo}`}
      className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
    />
  );
}

/** Encontros (reuniões, aulas, eventos, ações, coletas, apresentações): próximos e realizados, com presença. */
export function Encontros({ lista, onEditar, vazio }: { lista: Atividade[]; onEditar: (a: Atividade) => void; vazio: string }) {
  const hoje = todayLocal();
  const proximos = lista.filter((a) => a.data >= hoje && !a.concluido);
  const passados = lista.filter((a) => !(a.data >= hoje && !a.concluido)).reverse();
  const [todos, setTodos] = useState(false);
  if (!lista.length) return <EmptyState title="Nada registrado ainda" description={vazio} />;
  const presenca = (a: Atividade) => (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Presença em ${a.titulo}`}>
      {(
        [
          ["presente", "Fui", Check],
          ["ausente", "Não fui", X],
        ] as const
      ).map(([v, rot, Icone]) => (
        <button
          key={v}
          type="button"
          aria-pressed={a.presenca === v}
          onClick={() => atividades.update(a.id, { presenca: a.presenca === v ? "" : v, concluido: a.presenca === v ? a.concluido : true, atualizadoEm: nowIso() })}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12.5px] transition",
            a.presenca === v ? (v === "presente" ? "border-salvia bg-salvia-soft text-salvia" : "border-danger/50 bg-danger-soft text-danger") : "border-border text-muted hover:text-text",
          )}
        >
          <Icone className="size-3" aria-hidden /> {rot}
        </button>
      ))}
    </div>
  );
  const mostrados = todos ? passados : passados.slice(0, 8);
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h3 className="mb-1 text-[13px] font-semibold text-muted">Próximos ({proximos.length})</h3>
        {proximos.length ? (
          <ul data-lista="proximos">
            {proximos.map((a) => (
              <Linha key={a.id} a={a} onEditar={onEditar} />
            ))}
          </ul>
        ) : (
          <p className="py-2 text-[13px] text-muted">Nada marcado daqui para frente.</p>
        )}
      </section>
      {passados.length > 0 && (
        <section>
          <h3 className="mb-1 text-[13px] font-semibold text-muted">Já aconteceram ({passados.length})</h3>
          <ul data-lista="realizados">
            {mostrados.map((a) => (
              <Linha key={a.id} a={a} onEditar={onEditar} extra={presenca(a)} />
            ))}
          </ul>
          {passados.length > mostrados.length && (
            <button type="button" onClick={() => setTodos(true)} className="mt-1 text-[13px] text-accent hover:underline">
              Ver todos ({passados.length})
            </button>
          )}
        </section>
      )}
    </div>
  );
}

/** Etapas e prazos do projeto, em ordem de data, marcando o que foi cumprido. */
export function Etapas({ lista, onEditar }: { lista: Atividade[]; onEditar: (a: Atividade) => void }) {
  const hoje = todayLocal();
  if (!lista.length)
    return <EmptyState title="Nenhuma etapa ainda" description="Ex.: entrega do projeto, submissão ao comitê de ética, revisão de literatura, coleta, relatório parcial, apresentação no salão de iniciação científica." />;
  return (
    <ul data-lista="etapas">
      {lista.map((a) => (
        <Linha
          key={a.id}
          a={a}
          onEditar={onEditar}
          inicio={<Marcar a={a} rotulo="Etapa cumprida" />}
          extra={!a.concluido && a.data && a.data < hoje ? <p className="mt-0.5 text-[12.5px] font-medium text-danger">Data já passou</p> : null}
        />
      ))}
    </ul>
  );
}

/** Tarefas: pendentes (com prazo, as atrasadas em destaque) e feitas. */
export function Tarefas({ lista, onEditar }: { lista: Atividade[]; onEditar: (a: Atividade) => void }) {
  const hoje = todayLocal();
  const pendentes = lista.filter((a) => !a.concluido).sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999"));
  const feitas = lista.filter((a) => a.concluido);
  if (!lista.length) return <EmptyState title="Nenhuma tarefa" description="O que você precisa fazer, com prazo se tiver." />;
  return (
    <div className="flex flex-col gap-3">
      <ul data-lista="tarefas">
        {pendentes.map((a) => (
          <Linha
            key={a.id}
            a={a}
            onEditar={onEditar}
            inicio={<Marcar a={a} rotulo="Feita" />}
            extra={a.data && a.data < hoje ? <p className="mt-0.5 text-[12.5px] font-medium text-danger">Atrasada</p> : null}
          />
        ))}
      </ul>
      {!pendentes.length && <p className="text-[13px] text-muted">Nenhuma tarefa pendente.</p>}
      {feitas.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[13px] text-muted">Feitas ({feitas.length})</summary>
          <ul>
            {feitas.map((a) => (
              <Linha key={a.id} a={a} onEditar={onEditar} inicio={<Marcar a={a} rotulo="Feita" />} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Leituras e referências: lidas ou não, link e fichamento. */
export function Leituras({ lista, onEditar }: { lista: Atividade[]; onEditar: (a: Atividade) => void }) {
  if (!lista.length) return <EmptyState title="Nenhuma leitura ainda" description="Artigos e livros do projeto, com link e fichamento. Os PDFs podem ir para a Biblioteca e ser ligados ao projeto." />;
  const ordenada = [...lista].sort((a, b) => Number(a.concluido) - Number(b.concluido) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  return (
    <ul data-lista="leituras">
      {ordenada.map((a) => (
        <Linha
          key={a.id}
          a={a}
          onEditar={onEditar}
          inicio={<Marcar a={a} rotulo="Lida" />}
          extra={
            a.link ? (
              <a href={a.link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] text-accent hover:underline">
                <ExternalLink className="size-3.5" aria-hidden /> Abrir o link
              </a>
            ) : null
          }
        />
      ))}
    </ul>
  );
}

/** Anotações (diário), da mais recente para a mais antiga. */
export function Anotacoes({ lista, onEditar, vazio }: { lista: Atividade[]; onEditar: (a: Atividade) => void; vazio: string }) {
  if (!lista.length) return <EmptyState title="Nenhuma anotação" description={vazio} />;
  const ordenada = [...lista].sort((a, b) => (b.data || b.criadoEm).localeCompare(a.data || a.criadoEm));
  return (
    <ul data-lista="anotacoes">
      {ordenada.map((a) => (
        <Linha key={a.id} a={a} onEditar={onEditar} />
      ))}
    </ul>
  );
}

/** Detalhes de um item do calendário e o que dá para fazer com ele. */
import { useState } from "react";
import { BookOpen, Check, FlaskConical, Layers, Pencil, Play, Trash2, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { AssessmentDialog } from "@/components/academic/forms";
import { avaliacoes, disciplinas } from "@/lib/academic/store";
import { alternarItem, podeConcluir, rotuloConcluir } from "@/lib/agenda/acoes";
import { diaPorExtenso, duracaoTexto, horaMais } from "@/lib/agenda/datas";
import { cronometroAtivo, eventos, iniciarCronometro, pularOcorrencia, sessoes } from "@/lib/agenda/store";
import { ROTULO_ITEM, TOM_ITEM, type ItemAgenda } from "@/lib/agenda/types";
import { revisar } from "@/lib/flashcards/navegar";
import { href } from "@/lib/router";
import { EventoFormDialog } from "./evento-form";

export function ItemDialog({ item, onClose }: { item: ItemAgenda; onClose: () => void }) {
  const disc = disciplinas.useItem(item.disciplinaId || undefined);
  const ativo = cronometroAtivo(sessoes.useAll());
  const [editando, setEditando] = useState(false);
  const f = item.fonte;
  const ev = f.tipo === "evento" ? f.evento : null;
  const av = avaliacoes.useItem(f.tipo === "avaliacao" ? f.id : undefined);

  if (editando && ev) return <EventoFormDialog evento={ev} onClose={onClose} />;
  if (editando && av) return <AssessmentDialog item={av} disciplinaId={av.disciplinaId} onClose={onClose} />;

  const quando = [diaPorExtenso(item.data), item.hora && (item.duracao ? `${item.hora}–${horaMais(item.hora, item.duracao)}` : item.hora), !item.hora && item.duracao ? duracaoTexto(item.duracao) : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <Dialog
      open
      title={item.titulo}
      description={quando}
      onClose={onClose}
      footer={
        <Button variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-col gap-4" data-item={item.key}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TOM_ITEM[item.tipo]}>{ROTULO_ITEM[item.tipo]}</Badge>
          {disc && (
            <a href={href("disciplina", disc.id)} className="text-[13px] text-accent hover:underline">
              {disc.nome}
            </a>
          )}
          {f.tipo === "extra" && item.contexto && (
            <a href={href(f.origem, f.origemId)} className="text-[13px] text-accent hover:underline">
              {item.contexto}
            </a>
          )}
          {ev?.repetirSemanal && <span className="text-[12.5px] text-muted">Toda semana{ev.repetirAte ? ` até ${ev.repetirAte.split("-").reverse().join("/")}` : ""}</span>}
          {item.concluido && (
            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-salvia">
              <Check className="size-3.5" aria-hidden /> {item.fonte.tipo === "aula" ? "Estudada" : "Concluído"}
            </span>
          )}
        </div>

        {item.descricao && <p className="text-[14px] leading-relaxed whitespace-pre-line text-text">{item.descricao}</p>}
        {ev?.origem === "planejador" && ev.motivo && (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-muted">
            <strong className="font-medium text-text">Por que o planejador marcou:</strong> {ev.motivo}
          </p>
        )}
        {f.tipo === "flashcards" && <p className="text-[13px] text-muted">A quantidade muda conforme você revisa: o FSRS marca a próxima data de cada cartão.</p>}

        <div className="flex flex-wrap gap-2">
          {f.tipo === "flashcards" && (
            <Button onClick={() => (onClose(), revisar({}))}>
              <Layers className="size-4" aria-hidden /> Revisar agora
            </Button>
          )}
          {podeConcluir(item) && (
            <Button variant={item.concluido ? "outline" : "primary"} onClick={() => (alternarItem(item), onClose())}>
              <Check className="size-4" aria-hidden /> {rotuloConcluir(item)}
            </Button>
          )}
          {ev && !item.concluido && !ativo && (
            <Button variant="soft" onClick={() => (iniciarCronometro(ev.disciplinaId, ev.id, ev.titulo), onClose())}>
              <Play className="size-4" aria-hidden /> Começar agora
            </Button>
          )}
          {(ev || av) && (
            <Button variant="outline" onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden /> Editar
            </Button>
          )}
          {f.tipo === "extra" && (
            <ButtonLink variant="ghost" href={href(f.origem, f.origemId)}>
              {f.origem === "liga" ? <UsersRound className="size-4" aria-hidden /> : <FlaskConical className="size-4" aria-hidden />}
              {f.origem === "liga" ? "Abrir a liga" : "Abrir o projeto"}
            </ButtonLink>
          )}
          {(f.tipo === "aula" || f.tipo === "avaliacao") && item.disciplinaId && (
            <ButtonLink variant="ghost" href={href("disciplina", item.disciplinaId)}>
              <BookOpen className="size-4" aria-hidden /> Abrir a disciplina
            </ButtonLink>
          )}
        </div>

        {ev && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {ev.repetirSemanal ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => (pularOcorrencia(ev, item.data), onClose())}>
                  <Trash2 className="size-3.5" aria-hidden /> Tirar só este dia
                </Button>
                <ConfirmButton question="Excluir todas as semanas?" confirmLabel="Excluir a série" onConfirm={() => (eventos.remove(ev.id), onClose())}>
                  <Trash2 className="size-4" aria-hidden /> Excluir a série
                </ConfirmButton>
              </>
            ) : (
              <ConfirmButton question="Excluir este compromisso?" confirmLabel="Excluir" onConfirm={() => (eventos.remove(ev.id), onClose())}>
                <Trash2 className="size-4" aria-hidden /> Excluir
              </ConfirmButton>
            )}
          </div>
        )}
        {f.tipo === "extra" && <p className="text-[12.5px] text-muted">Presença, carga horária, edição e exclusão ficam na página {f.origem === "liga" ? "da liga" : "do projeto"}.</p>}
        {f.tipo === "avaliacao" && <p className="text-[12.5px] text-muted">Nota, peso e exclusão ficam na página da disciplina, aba Avaliações.</p>}
      </div>
    </Dialog>
  );
}

import { useState } from "react";
import { BookOpenText, History, NotebookPen, Pencil, Star, Trash2 } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { QuestaoMeta } from "@/components/pratica/questao-view";
import { Responder } from "@/components/pratica/responder";
import { QuestaoFormDialog } from "@/components/pratica/questao-form";
import { HistoricoLista, TeoriaLinks } from "@/components/pratica/historico";
import { formatDateTime } from "@/lib/dates";
import { erros, excluirQuestao, historicos, questoes } from "@/lib/pratica/store";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { ORIGEM_QUESTAO_LABEL, type Questao } from "@/lib/pratica/types";

export default function QuestaoPage({ id }: { id: string }) {
  const loaded = questoes.useLoaded();
  const q = questoes.useItem(id);
  if (!q) return loaded ? <NotFound what="Questão" backHref={href("questoes")} backLabel="Voltar para o banco de questões" /> : <LoadingBlock />;
  return <Detalhe q={q} />;
}

function Detalhe({ q }: { q: Questao }) {
  const h = historicos.useItem(q.id);
  const erro = erros.useItem(q.id);
  const [editar, setEditar] = useState(false);

  return (
    <>
      <Breadcrumbs items={[{ label: "Banco de questões", href: href("questoes") }, { label: "Questão" }]} />
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <QuestaoMeta q={q} />
          <p className="mt-1.5 text-[12.5px] text-muted">
            {ORIGEM_QUESTAO_LABEL[q.origem]} · {formatDateTime(q.criadoEm)}
            {q.atualizadoEm !== q.criadoEm && ` · editada em ${formatDateTime(q.atualizadoEm)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => questoes.update(q.id, { favorita: !q.favorita })} aria-pressed={q.favorita}>
            <Star className={cn("size-4", q.favorita && "fill-current text-bege")} aria-hidden /> {q.favorita ? "Favorita" : "Favoritar"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditar(true)}>
            <Pencil className="size-4" aria-hidden /> Editar
          </Button>
          <ConfirmButton
            question="Excluir esta questão?"
            confirmLabel="Excluir"
            onConfirm={() => {
              excluirQuestao(q.id);
              navigate(href("questoes"));
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Excluir
          </ConfirmButton>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="min-w-0">
          <Responder q={q} />
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader icon={<History className="size-4" aria-hidden />} title="Histórico de respostas" tone="azul" />
            <HistoricoLista q={q} h={h} />
          </Card>
          <Card>
            <CardHeader icon={<BookOpenText className="size-4" aria-hidden />} title="Teoria relacionada" tone="salvia" />
            <TeoriaLinks q={q} />
          </Card>
          {erro && (
            <Card>
              <CardHeader icon={<NotebookPen className="size-4" aria-hidden />} title="No caderno de erros" tone="rosa" />
              <p className="text-[13.5px] text-text">
                Errada {erro.vezesErrada} {erro.vezesErrada === 1 ? "vez" : "vezes"} · {erro.status === "dominada" ? "dominada" : "pendente"}
              </p>
              <a href={`${href("caderno-de-erros")}`} className="mt-2 inline-block text-[13.5px] font-medium text-accent hover:underline">
                Abrir o caderno de erros
              </a>
            </Card>
          )}
        </div>
      </div>

      {editar && <QuestaoFormDialog questao={q} onClose={() => setEditar(false)} />}
    </>
  );
}

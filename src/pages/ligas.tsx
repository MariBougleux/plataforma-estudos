/**
 * Ligas acadêmicas: cada liga com o cargo, o período, os encontros (com presença
 * e carga horária), as tarefas e as anotações. Os encontros com data aparecem no cronograma.
 */
import { useState } from "react";
import { CalendarDays, Clock, ListChecks, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { LoadingBlock, NotFound } from "@/components/ui/loading";
import { Tabs } from "@/components/ui/tabs";
import { AtividadeDialog } from "@/components/extra/atividade-dialog";
import { Anotacoes, Encontros, Tarefas } from "@/components/extra/listas";
import { formatDate } from "@/lib/dates";
import { nowIso, todayLocal } from "@/lib/data/ids";
import { atividades, atividadesDe, excluirOrigem, horasRegistradas, horasTexto, ligas } from "@/lib/extra/store";
import { PAPEIS_LIGA, PAPEL_LIGA_LABEL, TIPOS_COM_DATA, type Atividade, type Liga, type PapelLiga, type TipoAtividade } from "@/lib/extra/types";
import { href, navigate } from "@/lib/router";

export const papelTexto = (l: Liga) => (l.papel === "outro" ? l.papelOutro || "Outro cargo" : PAPEL_LIGA_LABEL[l.papel]);
const periodoTexto = (inicio: string, fim: string) =>
  inicio || fim ? [inicio ? `desde ${formatDate(inicio, "curta")}/${inicio.slice(0, 4)}` : "", fim ? `até ${formatDate(fim, "curta")}/${fim.slice(0, 4)}` : ""].filter(Boolean).join(" ") : "";

export function LigasPage() {
  const loaded = ligas.useLoaded();
  const lista = ligas.useAll();
  const ats = atividades.useAll();
  const [nova, setNova] = useState(false);
  const hoje = todayLocal();
  const total = horasRegistradas(ats.filter((a) => a.origem === "liga"));

  return (
    <>
      <PageHeader
        title="Ligas acadêmicas"
        description="As ligas de que você participa: cargo, encontros, presença, carga horária, tarefas e anotações. Os encontros aparecem no cronograma."
        actions={
          <Button onClick={() => setNova(true)}>
            <Plus className="size-4" aria-hidden /> Nova liga
          </Button>
        }
      />
      {!loaded ? (
        <LoadingBlock />
      ) : !lista.length ? (
        <EmptyState
          title="Nenhuma liga cadastrada"
          description="Cadastre cada liga com o seu cargo e o período. Depois, registre os encontros e marque a presença: a carga horária soma sozinha."
          action={<Button onClick={() => setNova(true)}>Cadastrar a primeira liga</Button>}
        />
      ) : (
        <>
          {total > 0 && (
            <p className="mb-4 text-[13.5px] text-muted" data-total-horas>
              Carga horária registrada em todas as ligas: <strong className="font-medium text-text">{horasTexto(total)}</strong>
            </p>
          )}
          <ul className="grid gap-4 md:grid-cols-2" data-ligas>
            {lista.map((l) => {
              const doLiga = atividadesDe(ats, "liga", l.id);
              const proximo = doLiga.find((a) => TIPOS_COM_DATA.includes(a.tipo) && a.data >= hoje && !a.concluido);
              const pendentes = doLiga.filter((a) => a.tipo === "tarefa" && !a.concluido).length;
              const h = horasRegistradas(doLiga);
              return (
                <li key={l.id}>
                  <a href={href("liga", l.id)} className="block h-full rounded-[var(--radius-card)] border border-border bg-surface p-5 transition hover:border-accent/50">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-salvia-soft text-salvia">
                        <UsersRound className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] leading-snug font-medium text-text">{l.nome}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                          <Badge tone={l.papel === "membro" || l.papel === "ouvinte" ? "azul" : "lilas"}>{papelTexto(l)}</Badge>
                          {l.situacao === "encerrada" && <Badge tone="bege">Encerrada</Badge>}
                          {l.sigla && <span>{l.sigla}</span>}
                          {periodoTexto(l.ingresso, l.termino) && <span>{periodoTexto(l.ingresso, l.termino)}</span>}
                        </div>
                      </div>
                    </div>
                    <ul className="mt-4 flex flex-col gap-1.5 text-[13px] text-muted">
                      <li className="flex items-center gap-2">
                        <CalendarDays className="size-3.5 shrink-0" aria-hidden />
                        {proximo ? `Próximo: ${proximo.titulo}, ${formatDate(proximo.data, "curta")}${proximo.hora ? ` às ${proximo.hora}` : ""}` : "Nenhum encontro marcado"}
                      </li>
                      <li className="flex items-center gap-2">
                        <ListChecks className="size-3.5 shrink-0" aria-hidden />
                        {pendentes ? `${pendentes} ${pendentes === 1 ? "tarefa pendente" : "tarefas pendentes"}` : "Nenhuma tarefa pendente"}
                      </li>
                      <li className="flex items-center gap-2">
                        <Clock className="size-3.5 shrink-0" aria-hidden />
                        {h ? `${horasTexto(h)} registradas` : "Nenhuma carga horária registrada"}
                      </li>
                    </ul>
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {nova && <LigaDialog onClose={() => setNova(false)} onCriada={(id) => navigate(href("liga", id))} />}
    </>
  );
}

type Aba = "encontros" | "tarefas" | "anotacoes";

export function LigaPage({ id }: { id: string }) {
  const loaded = ligas.useLoaded();
  const l = ligas.useItem(id);
  const ats = atividades.useAll();
  const [aba, setAba] = useState<Aba>("encontros");
  const [editando, setEditando] = useState(false);
  const [nova, setNova] = useState<TipoAtividade | null>(null);
  const [editarAt, setEditarAt] = useState<Atividade | null>(null);

  if (!l) return loaded ? <NotFound what="Liga" backHref={href("ligas")} backLabel="Voltar para as ligas" /> : <LoadingBlock />;
  const doLiga = atividadesDe(ats, "liga", l.id);
  const encontros = doLiga.filter((a) => TIPOS_COM_DATA.includes(a.tipo));
  const tarefas = doLiga.filter((a) => a.tipo === "tarefa");
  const notas = doLiga.filter((a) => a.tipo === "anotacao");
  const realizados = encontros.filter((a) => a.data <= todayLocal() || a.concluido);
  const presentes = realizados.filter((a) => a.presenca === "presente").length;
  const marcados = realizados.filter((a) => a.presenca).length;
  const h = horasRegistradas(doLiga);
  const novoTipo: TipoAtividade = aba === "tarefas" ? "tarefa" : aba === "anotacoes" ? "anotacao" : "reuniao";

  return (
    <>
      <Breadcrumbs items={[{ label: "Ligas acadêmicas", href: href("ligas") }, { label: l.nome }]} />
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={l.papel === "membro" || l.papel === "ouvinte" ? "azul" : "lilas"}>{papelTexto(l)}</Badge>
            {l.situacao === "encerrada" && <Badge tone="bege">Encerrada</Badge>}
            {periodoTexto(l.ingresso, l.termino)}
          </span>
        }
        title={l.sigla ? `${l.nome} (${l.sigla})` : l.nome}
        description={l.descricao || undefined}
        actions={
          <>
            <Button onClick={() => setNova(novoTipo)}>
              <Plus className="size-4" aria-hidden /> {aba === "tarefas" ? "Nova tarefa" : aba === "anotacoes" ? "Nova anotação" : "Novo encontro"}
            </Button>
            <Button variant="outline" onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden /> Editar
            </Button>
            <ConfirmButton question="Excluir a liga e tudo o que foi registrado nela?" confirmLabel="Excluir" onConfirm={() => void excluirOrigem("liga", l.id).then(() => navigate(href("ligas")))}>
              <Trash2 className="size-4" aria-hidden />
              <span className="sr-only">Excluir a liga</span>
            </ConfirmButton>
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3" data-resumo-liga>
        <Resumo rotulo="Carga horária registrada" valor={h ? horasTexto(h) : "—"} detalhe="Encontros com presença e ações com carga horária" />
        <Resumo rotulo="Presença" valor={marcados ? `${presentes} de ${marcados}` : "—"} detalhe={marcados ? "Encontros com presença marcada" : "Marque a presença nos encontros que já aconteceram"} />
        <Resumo rotulo="Tarefas pendentes" valor={String(tarefas.filter((a) => !a.concluido).length)} detalhe={`${tarefas.filter((a) => a.concluido).length} feitas`} />
      </div>
      <Tabs
        label="Seções da liga"
        value={aba}
        onChange={setAba}
        tabs={[
          { id: "encontros", label: "Encontros e eventos", count: encontros.length },
          { id: "tarefas", label: "Tarefas", count: tarefas.filter((a) => !a.concluido).length },
          { id: "anotacoes", label: "Anotações", count: notas.length },
        ]}
      />
      <Card>
        {aba === "encontros" && (
          <Encontros lista={encontros} onEditar={setEditarAt} vazio="Registre reuniões, aulas, eventos e ações da liga. Encontros semanais podem ser criados de uma vez, com “Repetir toda semana”." />
        )}
        {aba === "tarefas" && <Tarefas lista={tarefas} onEditar={setEditarAt} />}
        {aba === "anotacoes" && <Anotacoes lista={notas} onEditar={setEditarAt} vazio="Atas, ideias, contatos de palestrantes, combinados da diretoria." />}
      </Card>
      {editando && <LigaDialog liga={l} onClose={() => setEditando(false)} />}
      {nova && <AtividadeDialog origem="liga" origemId={l.id} tipoInicial={nova} onClose={() => setNova(null)} />}
      {editarAt && <AtividadeDialog origem="liga" origemId={l.id} atividade={editarAt} onClose={() => setEditarAt(null)} />}
    </>
  );
}

export function Resumo({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <Card className="p-4" data-tile={rotulo}>
      <p className="font-display text-[22px] leading-none text-text tabular-nums">{valor}</p>
      <p className="mt-1.5 text-[13px] font-medium text-text">{rotulo}</p>
      <p className="text-[12px] text-muted">{detalhe}</p>
    </Card>
  );
}

function LigaDialog({ liga, onClose, onCriada }: { liga?: Liga; onClose: () => void; onCriada?: (id: string) => void }) {
  const [nome, setNome] = useState(liga?.nome ?? "");
  const [sigla, setSigla] = useState(liga?.sigla ?? "");
  const [papel, setPapel] = useState<PapelLiga>(liga?.papel ?? "membro");
  const [papelOutro, setPapelOutro] = useState(liga?.papelOutro ?? "");
  const [ingresso, setIngresso] = useState(liga?.ingresso ?? "");
  const [termino, setTermino] = useState(liga?.termino ?? "");
  const [situacao, setSituacao] = useState<Liga["situacao"]>(liga?.situacao ?? "ativa");
  const [descricao, setDescricao] = useState(liga?.descricao ?? "");
  const erro = ingresso && termino && termino < ingresso ? "O término precisa ser depois do ingresso." : "";
  const valido = !!nome.trim() && !erro;
  const salvar = () => {
    if (!valido) return;
    const dados = { nome: nome.trim(), sigla: sigla.trim(), papel, papelOutro: papel === "outro" ? papelOutro.trim() : "", ingresso, termino, situacao, descricao, atualizadoEm: nowIso() };
    if (liga) ligas.update(liga.id, dados);
    else onCriada?.(ligas.add({ ...dados, criadoEm: nowIso() }));
    onClose();
  };
  return (
    <Dialog open title={liga ? "Editar a liga" : "Nova liga acadêmica"} onClose={onClose} onSubmit={salvar} footer={<DialogActions onCancel={onClose} submitLabel="Salvar" disabled={!valido} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nome da liga" htmlFor="lg-nome">
            <TextInput id="lg-nome" value={nome} maxLength={160} required onChange={(e) => setNome(e.target.value)} />
          </Field>
        </div>
        <Field label="Sigla (opcional)" htmlFor="lg-sigla">
          <TextInput id="lg-sigla" value={sigla} maxLength={30} onChange={(e) => setSigla(e.target.value)} />
        </Field>
        <Field label="Seu cargo" htmlFor="lg-papel">
          <Select id="lg-papel" value={papel} onChange={(e) => setPapel(e.target.value as PapelLiga)}>
            {PAPEIS_LIGA.map((p) => (
              <option key={p} value={p}>
                {PAPEL_LIGA_LABEL[p]}
              </option>
            ))}
          </Select>
        </Field>
        {papel === "outro" && (
          <Field label="Nome do cargo" htmlFor="lg-papel-outro">
            <TextInput id="lg-papel-outro" value={papelOutro} maxLength={80} onChange={(e) => setPapelOutro(e.target.value)} />
          </Field>
        )}
        <Field label="Ingresso (opcional)" htmlFor="lg-ingresso">
          <TextInput id="lg-ingresso" type="date" value={ingresso} onChange={(e) => setIngresso(e.target.value)} />
        </Field>
        <Field label="Término previsto (opcional)" htmlFor="lg-termino" hint="Ex.: o fim da graduação.">
          <TextInput id="lg-termino" type="date" value={termino} onChange={(e) => setTermino(e.target.value)} />
        </Field>
        <Field label="Situação" htmlFor="lg-situacao">
          <Select id="lg-situacao" value={situacao} onChange={(e) => setSituacao(e.target.value as Liga["situacao"])}>
            <option value="ativa">Participando</option>
            <option value="encerrada">Encerrada</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Sobre a liga (opcional)" htmlFor="lg-desc" hint="Área, coordenação docente, dia e horário das reuniões…">
            <TextArea id="lg-desc" value={descricao} maxLength={4000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
          </Field>
        </div>
        {erro && (
          <p role="alert" className="text-[13px] text-danger sm:col-span-2">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

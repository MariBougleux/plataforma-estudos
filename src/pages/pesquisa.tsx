/**
 * Iniciação científica: projetos com orientação, modalidade, período e comitê de ética;
 * etapas e prazos, reuniões com a orientação, tarefas, leituras, diário de pesquisa
 * e materiais da Biblioteca (que o tutor pode usar). Etapas e reuniões aparecem no cronograma.
 */
import { useState } from "react";
import { BookOpen, FlaskConical, MessagesSquare, Pencil, Plus, Trash2 } from "lucide-react";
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
import { MaterialPicker } from "@/components/apostila/material-picker";
import { ConversaDialog } from "@/components/tutor/config-dialog";
import { AtividadeDialog } from "@/components/extra/atividade-dialog";
import { Anotacoes, Encontros, Etapas, Leituras, Tarefas } from "@/components/extra/listas";
import { useAiAvailability } from "@/components/settings/ai-settings";
import { formatDate } from "@/lib/dates";
import { nowIso, todayLocal } from "@/lib/data/ids";
import { atividades, atividadesDe, excluirOrigem, projetos } from "@/lib/extra/store";
import { SITUACOES_ETICA, SITUACOES_PROJETO, SITUACAO_ETICA_LABEL, SITUACAO_PROJETO_LABEL, type Atividade, type Projeto, type SituacaoEtica, type SituacaoProjeto, type TipoAtividade } from "@/lib/extra/types";
import { materiais } from "@/lib/library/store";
import { href, navigate } from "@/lib/router";
import { abrirConversa } from "@/lib/tutor/navegar";
import { Resumo } from "./ligas";

const TOM_SITUACAO: Record<SituacaoProjeto, "bege" | "salvia" | "azul" | "lilas"> = { planejado: "bege", "em-andamento": "salvia", pausado: "azul", concluido: "lilas" };
const mesAno = (d: string) => (d ? `${formatDate(d, "curta")}/${d.slice(0, 4)}` : "");
const periodo = (p: Projeto) => [p.inicio ? `início ${mesAno(p.inicio)}` : "", p.termino ? `término ${mesAno(p.termino)}` : ""].filter(Boolean).join(" · ");
const ETAPAS: TipoAtividade[] = ["etapa", "coleta", "apresentacao"];

export function PesquisaPage() {
  const loaded = projetos.useLoaded();
  const lista = projetos.useAll();
  const ats = atividades.useAll();
  const [novo, setNovo] = useState(false);
  const hoje = todayLocal();
  return (
    <>
      <PageHeader
        title="Iniciação científica"
        description="Seus projetos de pesquisa: orientação, etapas e prazos, reuniões, leituras, diário de pesquisa e materiais. Etapas e reuniões aparecem no cronograma."
        actions={
          <Button onClick={() => setNovo(true)}>
            <Plus className="size-4" aria-hidden /> Novo projeto
          </Button>
        }
      />
      {!loaded ? (
        <LoadingBlock />
      ) : !lista.length ? (
        <EmptyState
          title="Nenhum projeto cadastrado"
          description="Cadastre o projeto mesmo antes de começar (situação “Planejado”): dá para ir juntando leituras e marcando as primeiras etapas."
          action={<Button onClick={() => setNovo(true)}>Cadastrar o projeto</Button>}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" data-projetos>
          {lista.map((p) => {
            const doProj = atividadesDe(ats, "projeto", p.id);
            const proxima = doProj.find((a) => [...ETAPAS, "reuniao"].includes(a.tipo) && a.data >= hoje && !a.concluido);
            const leituras = doProj.filter((a) => a.tipo === "leitura");
            return (
              <li key={p.id}>
                <a href={href("projeto", p.id)} className="block h-full rounded-[var(--radius-card)] border border-border bg-surface p-5 transition hover:border-accent/50">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lilas-soft text-lilas">
                      <FlaskConical className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] leading-snug font-medium text-text">{p.titulo}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                        <Badge tone={TOM_SITUACAO[p.situacao]}>{SITUACAO_PROJETO_LABEL[p.situacao]}</Badge>
                        {p.orientador && <span>Orientação: {p.orientador}</span>}
                      </div>
                    </div>
                  </div>
                  <ul className="mt-4 flex flex-col gap-1 text-[13px] text-muted">
                    {periodo(p) && <li>{periodo(p)}</li>}
                    <li>{proxima ? `Próximo: ${proxima.titulo}, ${formatDate(proxima.data, "curta")}` : "Nenhuma etapa ou reunião marcada"}</li>
                    <li>{leituras.length ? `${leituras.filter((a) => a.concluido).length} de ${leituras.length} leituras feitas` : "Nenhuma leitura registrada"}</li>
                  </ul>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {novo && <ProjetoDialog onClose={() => setNovo(false)} onCriado={(id) => navigate(href("projeto", id))} />}
    </>
  );
}

type Aba = "etapas" | "reunioes" | "tarefas" | "leituras" | "diario" | "materiais";
const NOVO: Record<Aba, { tipo: TipoAtividade; rotulo: string }> = {
  etapas: { tipo: "etapa", rotulo: "Nova etapa" },
  reunioes: { tipo: "reuniao", rotulo: "Nova reunião" },
  tarefas: { tipo: "tarefa", rotulo: "Nova tarefa" },
  leituras: { tipo: "leitura", rotulo: "Nova leitura" },
  diario: { tipo: "anotacao", rotulo: "Nova anotação" },
  materiais: { tipo: "leitura", rotulo: "Nova leitura" },
};

export function ProjetoPage({ id }: { id: string }) {
  const loaded = projetos.useLoaded();
  const p = projetos.useItem(id);
  const ats = atividades.useAll();
  const mats = materiais.useAll();
  const avail = useAiAvailability();
  const [aba, setAba] = useState<Aba>("etapas");
  const [editando, setEditando] = useState(false);
  const [nova, setNova] = useState<TipoAtividade | null>(null);
  const [editarAt, setEditarAt] = useState<Atividade | null>(null);
  const [escolher, setEscolher] = useState(false);
  const [tutor, setTutor] = useState(false);

  if (!p) return loaded ? <NotFound what="Projeto" backHref={href("pesquisa")} backLabel="Voltar para a iniciação científica" /> : <LoadingBlock />;
  const doProj = atividadesDe(ats, "projeto", p.id);
  const etapas = doProj.filter((a) => ETAPAS.includes(a.tipo));
  const reunioes = doProj.filter((a) => a.tipo === "reuniao");
  const tarefas = doProj.filter((a) => a.tipo === "tarefa");
  const leituras = doProj.filter((a) => a.tipo === "leitura");
  const diario = doProj.filter((a) => a.tipo === "anotacao");
  const ligados = p.materialIds.map((m) => mats.find((x) => x.id === m)).filter((m) => !!m);

  return (
    <>
      <Breadcrumbs items={[{ label: "Iniciação científica", href: href("pesquisa") }, { label: p.titulo }]} />
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={TOM_SITUACAO[p.situacao]}>{SITUACAO_PROJETO_LABEL[p.situacao]}</Badge>
            {periodo(p)}
          </span>
        }
        title={p.titulo}
        actions={
          <>
            <Button onClick={() => setNova(NOVO[aba].tipo)}>
              <Plus className="size-4" aria-hidden /> {NOVO[aba].rotulo}
            </Button>
            <Button variant="outline" onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden /> Editar
            </Button>
            <ConfirmButton question="Excluir o projeto e tudo o que foi registrado nele?" confirmLabel="Excluir" onConfirm={() => void excluirOrigem("projeto", p.id).then(() => navigate(href("pesquisa")))}>
              <Trash2 className="size-4" aria-hidden />
              <span className="sr-only">Excluir o projeto</span>
            </ConfirmButton>
          </>
        }
      />

      <Card className="mb-6" data-ficha-projeto>
        <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ["Tema", p.tema],
              ["Orientação", p.orientador],
              ["Coorientação", p.coorientador],
              ["Modalidade", p.modalidade],
              ["Comitê de ética", p.etica ? SITUACAO_ETICA_LABEL[p.etica] : ""],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-muted">{k}</dt>
                <dd className="text-text">{v}</dd>
              </div>
            ))}
        </dl>
        {p.objetivo && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-[12px] text-muted">Objetivo</p>
            <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-text">{p.objetivo}</p>
          </div>
        )}
        {p.descricao && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[13px] text-muted">Mais sobre o projeto</summary>
            <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap text-text">{p.descricao}</p>
          </details>
        )}
        {!p.tema && !p.orientador && !p.objetivo && <p className="text-[13px] text-muted">Use “Editar” para preencher tema, orientação, modalidade e objetivo.</p>}
      </Card>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Resumo rotulo="Etapas cumpridas" valor={etapas.length ? `${etapas.filter((a) => a.concluido).length} de ${etapas.length}` : "—"} detalhe="Prazos e marcos do projeto" />
        <Resumo rotulo="Leituras feitas" valor={leituras.length ? `${leituras.filter((a) => a.concluido).length} de ${leituras.length}` : "—"} detalhe="Referências registradas" />
        <Resumo rotulo="Reuniões" valor={String(reunioes.filter((a) => a.data <= todayLocal() || a.concluido).length)} detalhe={`${reunioes.filter((a) => a.data > todayLocal() && !a.concluido).length} marcadas daqui para frente`} />
      </div>

      <Tabs
        label="Seções do projeto"
        value={aba}
        onChange={setAba}
        tabs={[
          { id: "etapas", label: "Etapas e prazos", count: etapas.length },
          { id: "reunioes", label: "Reuniões", count: reunioes.length },
          { id: "tarefas", label: "Tarefas", count: tarefas.filter((a) => !a.concluido).length },
          { id: "leituras", label: "Leituras", count: leituras.length },
          { id: "diario", label: "Diário de pesquisa", count: diario.length },
          { id: "materiais", label: "Materiais", count: ligados.length },
        ]}
      />
      <Card>
        {aba === "etapas" && <Etapas lista={etapas} onEditar={setEditarAt} />}
        {aba === "reunioes" && <Encontros lista={reunioes} onEditar={setEditarAt} vazio="Reuniões com a orientação: pauta antes, decisões e próximos passos depois." />}
        {aba === "tarefas" && <Tarefas lista={tarefas} onEditar={setEditarAt} />}
        {aba === "leituras" && <Leituras lista={leituras} onEditar={setEditarAt} />}
        {aba === "diario" && <Anotacoes lista={diario} onEditar={setEditarAt} vazio="O que foi feito, dúvidas, ideias e resultados, com data: ajuda muito na hora do relatório." />}
        {aba === "materiais" && (
          <div className="flex flex-col gap-4">
            <p className="text-[13.5px] text-muted">Artigos, o projeto escrito, normas e modelos que estão na Biblioteca. O tutor pode conversar com você usando esses arquivos.</p>
            {ligados.length ? (
              <ul className="flex flex-col gap-1" data-materiais-projeto>
                {ligados.map((m) => (
                  <li key={m.id}>
                    <a href={href("material", m.id)} className="inline-flex items-center gap-2 text-[14px] text-accent hover:underline">
                      <BookOpen className="size-4" aria-hidden /> {m.titulo}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nenhum material ligado" description="Envie os arquivos pela Biblioteca e escolha aqui os que são do projeto." />
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setEscolher(true)}>
                Escolher materiais
              </Button>
              {avail !== "indisponivel" && (
                <Button variant="soft" onClick={() => setTutor(true)} disabled={!ligados.length}>
                  <MessagesSquare className="size-4" aria-hidden /> Conversar com o tutor sobre estes materiais
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {editando && <ProjetoDialog projeto={p} onClose={() => setEditando(false)} />}
      {nova && <AtividadeDialog origem="projeto" origemId={p.id} tipoInicial={nova} onClose={() => setNova(null)} />}
      {editarAt && <AtividadeDialog origem="projeto" origemId={p.id} atividade={editarAt} onClose={() => setEditarAt(null)} />}
      {escolher && <EscolherMateriais projeto={p} onClose={() => setEscolher(false)} />}
      {tutor && (
        <ConversaDialog
          inicial={{ titulo: `IC: ${p.titulo}`.slice(0, 120), materialIds: ligados.map((m) => m.id) }}
          onClose={() => setTutor(false)}
          onCriada={(cid) => {
            setTutor(false);
            abrirConversa(cid);
          }}
        />
      )}
    </>
  );
}

function EscolherMateriais({ projeto, onClose }: { projeto: Projeto; onClose: () => void }) {
  const [ids, setIds] = useState(() => projeto.materialIds.filter((m) => materiais.get(m)));
  return (
    <Dialog
      open
      size="lg"
      title="Materiais do projeto"
      description="Escolha na Biblioteca os arquivos que são deste projeto."
      onClose={onClose}
      onSubmit={() => (projetos.update(projeto.id, { materialIds: ids, atualizadoEm: nowIso() }), onClose())}
      footer={<DialogActions onCancel={onClose} submitLabel="Salvar" />}
    >
      <MaterialPicker value={ids} onChange={setIds} disciplinaId="" idPrefix="pj-mat" />
    </Dialog>
  );
}

function ProjetoDialog({ projeto, onClose, onCriado }: { projeto?: Projeto; onClose: () => void; onCriado?: (id: string) => void }) {
  const [titulo, setTitulo] = useState(projeto?.titulo ?? "");
  const [tema, setTema] = useState(projeto?.tema ?? "");
  const [orientador, setOrientador] = useState(projeto?.orientador ?? "");
  const [coorientador, setCoorientador] = useState(projeto?.coorientador ?? "");
  const [modalidade, setModalidade] = useState(projeto?.modalidade ?? "");
  const [inicio, setInicio] = useState(projeto?.inicio ?? "");
  const [termino, setTermino] = useState(projeto?.termino ?? "");
  const [situacao, setSituacao] = useState<SituacaoProjeto>(projeto?.situacao ?? "planejado");
  const [etica, setEtica] = useState<SituacaoEtica>(projeto?.etica ?? "");
  const [objetivo, setObjetivo] = useState(projeto?.objetivo ?? "");
  const [descricao, setDescricao] = useState(projeto?.descricao ?? "");
  const erro = inicio && termino && termino < inicio ? "O término precisa ser depois do início." : "";
  const valido = !!titulo.trim() && !erro;
  const salvar = () => {
    if (!valido) return;
    const dados = { titulo: titulo.trim(), tema, orientador, coorientador, modalidade, inicio, termino, situacao, etica, objetivo, descricao, atualizadoEm: nowIso() };
    if (projeto) projetos.update(projeto.id, dados);
    else onCriado?.(projetos.add({ ...dados, materialIds: [], criadoEm: nowIso() }));
    onClose();
  };
  return (
    <Dialog open size="lg" title={projeto ? "Editar o projeto" : "Novo projeto de iniciação científica"} onClose={onClose} onSubmit={salvar} footer={<DialogActions onCancel={onClose} submitLabel="Salvar" disabled={!valido} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Título do projeto" htmlFor="pj-titulo" hint="Pode ser provisório; dá para mudar depois.">
            <TextInput id="pj-titulo" value={titulo} maxLength={300} required onChange={(e) => setTitulo(e.target.value)} />
          </Field>
        </div>
        <Field label="Tema (opcional)" htmlFor="pj-tema">
          <TextInput id="pj-tema" value={tema} maxLength={300} onChange={(e) => setTema(e.target.value)} />
        </Field>
        <Field label="Orientação (opcional)" htmlFor="pj-orient">
          <TextInput id="pj-orient" value={orientador} maxLength={160} onChange={(e) => setOrientador(e.target.value)} />
        </Field>
        <Field label="Coorientação (opcional)" htmlFor="pj-coorient">
          <TextInput id="pj-coorient" value={coorientador} maxLength={160} onChange={(e) => setCoorientador(e.target.value)} />
        </Field>
        <Field label="Modalidade (opcional)" htmlFor="pj-mod" hint="Ex.: voluntária, PIBIC/CNPq, bolsa da instituição.">
          <TextInput id="pj-mod" value={modalidade} maxLength={120} onChange={(e) => setModalidade(e.target.value)} />
        </Field>
        <Field label="Início (opcional)" htmlFor="pj-inicio">
          <TextInput id="pj-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </Field>
        <Field label="Término previsto (opcional)" htmlFor="pj-termino">
          <TextInput id="pj-termino" type="date" value={termino} onChange={(e) => setTermino(e.target.value)} />
        </Field>
        <Field label="Situação" htmlFor="pj-sit">
          <Select id="pj-sit" value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoProjeto)}>
            {SITUACOES_PROJETO.map((s) => (
              <option key={s} value={s}>
                {SITUACAO_PROJETO_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Comitê de ética" htmlFor="pj-etica">
          <Select id="pj-etica" value={etica} onChange={(e) => setEtica(e.target.value as SituacaoEtica)}>
            {SITUACOES_ETICA.map((s) => (
              <option key={s} value={s}>
                {SITUACAO_ETICA_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Objetivo (opcional)" htmlFor="pj-obj">
            <TextArea id="pj-obj" value={objetivo} maxLength={4000} rows={3} onChange={(e) => setObjetivo(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Mais detalhes (opcional)" htmlFor="pj-desc" hint="Método, população, local de coleta, edital…">
            <TextArea id="pj-desc" value={descricao} maxLength={8000} rows={4} onChange={(e) => setDescricao(e.target.value)} />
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

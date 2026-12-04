import { useMemo, useState } from "react";
import { CheckCircle2, Circle, Download, Plus, Search, Sparkles, Star, Timer, XCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Select, inputClasses } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { LoadingBlock } from "@/components/ui/loading";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { QuestaoMeta } from "@/components/pratica/questao-view";
import { QuestaoFormDialog } from "@/components/pratica/questao-form";
import { GerarIaDialog } from "@/components/pratica/gerar-ia-dialog";
import { ImportarDialog } from "@/components/pratica/importar-dialog";
import { historicos, questoes } from "@/lib/pratica/store";
import { situacao, type Situacao } from "@/lib/pratica/registro";
import { resumoTexto, takeFiltroQuestoes } from "@/lib/pratica/navegar";
import { CONFIG_PADRAO, criarComQuestoes } from "@/lib/pratica/simulado";
import { DIFICULDADES, DIFICULDADE_LABEL, MAX_QUESTOES_SIMULADO, TIPOS_QUESTAO, TIPO_QUESTAO_LABEL, type Questao } from "@/lib/pratica/types";
import { formatDate, localDateOf } from "@/lib/dates";
import { fold, matchesAll, sortPt, terms } from "@/lib/text";
import { href, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";

type FiltroSituacao = "todas" | "ineditas" | "respondidas" | "acertadas" | "erradas" | "favoritas";
const SITUACOES: { id: FiltroSituacao; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "ineditas", label: "Inéditas" },
  { id: "respondidas", label: "Respondidas" },
  { id: "acertadas", label: "Acertadas" },
  { id: "erradas", label: "Erradas" },
  { id: "favoritas", label: "Favoritas" },
];

const ICONE_SITUACAO: Record<Situacao, { Icone: typeof Circle; cor: string; texto: string }> = {
  inedita: { Icone: Circle, cor: "text-muted/60", texto: "Inédita" },
  acertada: { Icone: CheckCircle2, cor: "text-salvia", texto: "Acertada na última vez" },
  errada: { Icone: XCircle, cor: "text-danger", texto: "Errada na última vez" },
};

const POR_PAGINA = 30;
const plural = (n: number, palavra: string) => `${n} ${palavra}${n === 1 ? "" : "s"}`;

type Dlg = "nova" | "gerar" | "importar" | null;

export default function QuestoesPage() {
  const lista = questoes.useAll();
  const loaded = questoes.useLoaded();
  const hist = historicos.useAll();
  const [inicial] = useState(() => takeFiltroQuestoes());
  const [q, setQ] = useState("");
  const [disc, setDisc] = useState(inicial?.disciplinaId ?? "");
  const [assunto, setAssunto] = useState(inicial?.assunto ?? "");
  const [sub, setSub] = useState("");
  const [tipo, setTipo] = useState("");
  const [dif, setDif] = useState("");
  const [sit, setSit] = useState<FiltroSituacao>("todas");
  const [ordem, setOrdem] = useState<"recentes" | "antigas">("recentes");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [aviso, setAviso] = useState("");

  const sitDe = useMemo(() => {
    const m = new Map(hist.map((h) => [h.id, situacao(h)]));
    return (id: string): Situacao => m.get(id) ?? "inedita";
  }, [hist]);

  const assuntos = useMemo(() => [...new Set(lista.filter((x) => !disc || x.disciplinaId === disc).map((x) => x.assunto).filter(Boolean))].sort(sortPt), [lista, disc]);
  const subassuntos = useMemo(
    () => (assunto ? [...new Set(lista.filter((x) => x.assunto === assunto && (!disc || x.disciplinaId === disc)).map((x) => x.subassunto).filter(Boolean))].sort(sortPt) : []),
    [lista, assunto, disc],
  );

  const contagem = useMemo(() => {
    const c = { inedita: 0, acertada: 0, errada: 0, favoritas: 0 };
    for (const x of lista) {
      c[sitDe(x.id)]++;
      if (x.favorita) c.favoritas++;
    }
    return c;
  }, [lista, sitDe]);

  const visiveis = useMemo(() => {
    const ts = terms(q);
    const r = lista.filter((x) => {
      if (disc && x.disciplinaId !== disc) return false;
      if (assunto && x.assunto !== assunto) return false;
      if (sub && x.subassunto !== sub) return false;
      if (tipo && x.tipo !== tipo) return false;
      if (dif && x.dificuldade !== dif) return false;
      const s = sitDe(x.id);
      if (sit === "favoritas" && !x.favorita) return false;
      if (sit === "ineditas" && s !== "inedita") return false;
      if (sit === "respondidas" && s === "inedita") return false;
      if (sit === "acertadas" && s !== "acertada") return false;
      if (sit === "erradas" && s !== "errada") return false;
      return !ts.length || matchesAll(fold(`${x.enunciado} ${x.assunto} ${x.subassunto} ${x.alternativas.join(" ")}`), ts);
    });
    return ordem === "antigas" ? [...r].reverse() : r;
  }, [lista, q, disc, assunto, sub, tipo, dif, sit, ordem, sitDe]);

  const filtrando = !!(q || disc || assunto || sub || tipo || dif || sit !== "todas");
  const limpar = () => (setQ(""), setDisc(""), setAssunto(""), setSub(""), setTipo(""), setDif(""), setSit("todas"));

  const simuladoComEstas = () => {
    const lista = visiveis.slice(0, MAX_QUESTOES_SIMULADO);
    const id = criarComQuestoes({ ...CONFIG_PADRAO, quantidade: lista.length, tipos: [], disciplinaIds: disc ? [disc] : [], assuntos: assunto ? [assunto] : [] }, lista);
    navigate(href("simulado", id));
  };

  const acoes = (
    <>
      <Button onClick={() => setDlg("nova")}>
        <Plus className="size-4" aria-hidden /> Nova questão
      </Button>
      <Button variant="soft" onClick={() => setDlg("gerar")}>
        <Sparkles className="size-4" aria-hidden /> Gerar com a IA
      </Button>
      <Button variant="outline" onClick={() => setDlg("importar")}>
        <Download className="size-4" aria-hidden /> Importar das apostilas
      </Button>
    </>
  );

  return (
    <>
      <PageHeader title="Banco de questões" description="Objetivas, discursivas e casos clínicos: cadastradas por você, geradas pela IA ou trazidas das apostilas. Cada resposta fica no histórico." actions={acoes} />
      {aviso && (
        <p className="mb-4 rounded-xl bg-salvia-soft px-3 py-2 text-[13.5px] text-text" role="status">
          {aviso}
        </p>
      )}
      {!loaded ? (
        <LoadingBlock />
      ) : lista.length === 0 ? (
        <EmptyState
          title="O banco ainda está vazio"
          description="Cadastre uma questão, peça para a IA gerar a partir dos seus materiais ou importe as questões das apostilas."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2 text-[12.5px] text-muted">
            <span className="rounded-full bg-surface-2 px-2.5 py-1">
              {lista.length} {lista.length === 1 ? "questão" : "questões"}
            </span>
            <span className="rounded-full bg-surface-2 px-2.5 py-1">{plural(contagem.inedita, "inédita")}</span>
            <span className="rounded-full bg-salvia-soft px-2.5 py-1 text-salvia">{plural(contagem.acertada, "acertada")}</span>
            <span className="rounded-full bg-danger-soft px-2.5 py-1 text-danger">{plural(contagem.errada, "errada")}</span>
            <span className="rounded-full bg-bege-soft px-2.5 py-1 text-bege">{plural(contagem.favoritas, "favorita")}</span>
          </div>

          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Buscar questões</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input className={cn(inputClasses, "pl-9")} value={q} onChange={(e) => (setQ(e.target.value), setLimite(POR_PAGINA))} placeholder="Buscar no enunciado, assunto ou alternativas" />
            </label>
            <DisciplinaSelect aria-label="Disciplina" vazio="Todas as disciplinas" value={disc} onChange={(e) => (setDisc(e.target.value), setAssunto(""), setSub(""), setLimite(POR_PAGINA))} className="sm:w-56" />
          </div>
          <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-3">
            <Select aria-label="Assunto" value={assunto} onChange={(e) => (setAssunto(e.target.value), setSub(""), setLimite(POR_PAGINA))}>
              <option value="">Todos os assuntos</option>
              {assuntos.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select aria-label="Subassunto" value={sub} disabled={!subassuntos.length} onChange={(e) => (setSub(e.target.value), setLimite(POR_PAGINA))}>
              <option value="">Todos os subassuntos</option>
              {subassuntos.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select aria-label="Tipo" value={tipo} onChange={(e) => (setTipo(e.target.value), setLimite(POR_PAGINA))}>
              <option value="">Todos os tipos</option>
              {TIPOS_QUESTAO.map((t) => (
                <option key={t} value={t}>
                  {TIPO_QUESTAO_LABEL[t]}
                </option>
              ))}
            </Select>
            <Select aria-label="Dificuldade" value={dif} onChange={(e) => (setDif(e.target.value), setLimite(POR_PAGINA))}>
              <option value="">Qualquer dificuldade</option>
              {DIFICULDADES.map((d) => (
                <option key={d} value={d}>
                  {DIFICULDADE_LABEL[d]}
                </option>
              ))}
            </Select>
            <Select aria-label="Situação" value={sit} onChange={(e) => (setSit(e.target.value as FiltroSituacao), setLimite(POR_PAGINA))}>
              {SITUACOES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select aria-label="Ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}>
              <option value="recentes">Mais recentes</option>
              <option value="antigas">Mais antigas</option>
            </Select>
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-muted" role="status">
              {visiveis.length === lista.length ? `Mostrando todas as ${lista.length}` : `${visiveis.length} de ${lista.length}`}
              {filtrando && (
                <button type="button" onClick={limpar} className="ml-2 text-accent hover:underline">
                  Limpar filtros
                </button>
              )}
            </p>
            {visiveis.length > 0 && (
              <Button size="sm" variant="outline" onClick={simuladoComEstas}>
                <Timer className="size-4" aria-hidden /> Simulado com {visiveis.length > MAX_QUESTOES_SIMULADO ? `as ${MAX_QUESTOES_SIMULADO} primeiras` : visiveis.length === 1 ? "esta" : `estas ${visiveis.length}`}
              </Button>
            )}
          </div>

          {visiveis.length === 0 ? (
            <EmptyState title="Nenhuma questão com esses filtros." />
          ) : (
            <ul className="flex flex-col gap-2.5" aria-label="Questões">
              {visiveis.slice(0, limite).map((x) => (
                <ItemQuestao key={x.id} q={x} s={sitDe(x.id)} />
              ))}
            </ul>
          )}
          {visiveis.length > limite && (
            <div className="mt-4">
              <Button variant="ghost" onClick={() => setLimite((l) => l + POR_PAGINA)}>
                Mostrar mais ({visiveis.length - limite})
              </Button>
            </div>
          )}
        </>
      )}

      {dlg === "nova" && <QuestaoFormDialog disciplinaId={disc} onClose={() => setDlg(null)} onSaved={(id) => navigate(href("questao", id))} />}
      {dlg === "gerar" && (
        <GerarIaDialog
          inicial={{ disciplinaId: disc, assunto }}
          onClose={() => setDlg(null)}
          onDone={(ids) => {
            setDlg(null);
            limpar();
            setOrdem("recentes");
            setAviso(`${ids.length} ${ids.length === 1 ? "questão gerada" : "questões geradas"} pela IA: estão no topo da lista. Confira o gabarito antes de confiar nelas.`);
          }}
        />
      )}
      {dlg === "importar" && <ImportarDialog onClose={() => setDlg(null)} />}
    </>
  );
}

function ItemQuestao({ q, s }: { q: Questao; s: Situacao }) {
  const { Icone, cor, texto } = ICONE_SITUACAO[s];
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3 transition hover:border-accent/40">
      <Icone className={cn("mt-1 size-4 shrink-0", cor)} aria-label={texto} />
      <a href={href("questao", q.id)} className="min-w-0 flex-1">
        <span className="block text-[14.5px] leading-snug text-text">{resumoTexto(q.enunciado)}</span>
        <QuestaoMeta q={q} className="mt-1.5" />
        <span className="mt-1 block text-[12px] text-muted">Criada em {formatDate(localDateOf(q.criadoEm), "curta")}</span>
      </a>
      <IconButton label={q.favorita ? "Tirar dos favoritos" : "Favoritar"} onClick={() => questoes.update(q.id, { favorita: !q.favorita })} aria-pressed={q.favorita}>
        <Star className={cn("size-4", q.favorita && "fill-current text-bege")} aria-hidden />
      </IconButton>
    </li>
  );
}

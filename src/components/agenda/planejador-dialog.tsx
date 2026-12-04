/** Planejador: mostra a prévia (com o motivo de cada bloco) e só grava quando a pessoa aplica. */
import { useMemo, useState } from "react";
import { AlertTriangle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Select, TextInput } from "@/components/ui/field";
import { aulas, avaliacoes, disciplinas } from "@/lib/academic/store";
import { apostilas } from "@/lib/apostila/store";
import { todayLocal } from "@/lib/data/ids";
import { previsaoPorDia, novosRestantesHoje, contar } from "@/lib/flashcards/fila";
import { cartoes, dias as diasFlash, useDiaDeHoje } from "@/lib/flashcards/store";
import { erros, historicos, questoes } from "@/lib/pratica/store";
import { updatePreferences, usePreferences } from "@/lib/preferences/store";
import { DIAS_SEMANA } from "@/lib/preferences/types";
import { diaCurto, diaDaSemana, duracaoTexto, listaDeDias, somarDias } from "@/lib/agenda/datas";
import { segundosPorCartao } from "@/lib/agenda/ocorrencias";
import { HORIZONTES, blocosSubstituiveis, planejar, type Bloco } from "@/lib/agenda/planejador";
import { criarEvento, eventos, sessoes } from "@/lib/agenda/store";
import { TIPO_EVENTO_LABEL, TOM_ITEM } from "@/lib/agenda/types";
import { minutosNoDia } from "./cronometro";

export function PlanejadorDialog({ onClose, onAplicado }: { onClose: () => void; onAplicado: (n: number) => void }) {
  const prefs = usePreferences();
  const [horizonte, setHorizonte] = useState<number>(14);
  const evs = eventos.useAll();
  const avs = avaliacoes.useAll();
  const lessons = aulas.useAll();
  const discs = disciplinas.useAll();
  const aps = apostilas.useAll();
  const errs = erros.useAll();
  const hist = historicos.useAll();
  const qs = questoes.useAll();
  const cards = cartoes.useAll();
  const dFlash = diasFlash.useAll();
  const diaHoje = useDiaDeHoje();
  const sess = sessoes.useAll();
  const hoje = todayLocal();

  const plano = useMemo(() => {
    const periodo = listaDeDias(hoje, somarDias(hoje, horizonte - 1));
    const seg = segundosPorCartao(dFlash);
    const prev = previsaoPorDia(cards, periodo);
    const c = contar(cards, novosRestantesHoje(prefs.flashNovosPorDia, diaHoje), hoje);
    prev[0] = c.paraHoje + c.novosHoje;
    return planejar({
      hoje,
      dias: horizonte,
      disponibilidade: prefs.disponibilidade,
      bloco: prefs.focusBlockMinutes,
      disciplinas: discs,
      eventos: evs,
      avaliacoes: avs,
      aulas: lessons,
      apostilas: aps,
      erros: errs,
      historicos: hist,
      questoes: qs,
      flashcardsPorDia: prev.map((n) => (n ? Math.max(5, Math.round((n * seg) / 60)) : 0)),
      estudadoHoje: minutosNoDia(sess, hoje),
    });
  }, [hoje, horizonte, prefs.disponibilidade, prefs.focusBlockMinutes, prefs.flashNovosPorDia, discs, evs, avs, lessons, aps, errs, hist, qs, cards, dFlash, diaHoje, sess]);

  const antigos = blocosSubstituiveis(evs, hoje);
  const total = plano.blocos.reduce((n, b) => n + b.minutos, 0);
  const porDia = new Map<string, Bloco[]>();
  for (const b of plano.blocos) porDia.set(b.data, [...(porDia.get(b.data) ?? []), b]);

  const aplicar = () => {
    for (const e of antigos) eventos.remove(e.id);
    for (const b of plano.blocos)
      criarEvento({
        tipo: b.tipo,
        titulo: b.titulo,
        data: b.data,
        hora: "",
        duracao: b.minutos,
        disciplinaId: b.disciplinaId,
        descricao: b.descricao,
        repetirSemanal: false,
        repetirAte: "",
        origem: "planejador",
        motivo: b.motivo,
      });
    onAplicado(plano.blocos.length);
    onClose();
  };

  const mudarDisp = (i: number, v: string) => {
    const n = Math.max(0, Math.min(960, Math.round(Number(v) || 0)));
    updatePreferences({ disponibilidade: prefs.disponibilidade.map((x, j) => (j === i ? n : x)) });
  };

  return (
    <Dialog
      open
      size="lg"
      title="Planejar os estudos"
      description="O plano é montado com regras fixas a partir das suas datas, do tempo livre e do que está pendente. Confira a prévia; nada é gravado antes de aplicar."
      onClose={onClose}
      footer={
        <>
          {antigos.length > 0 && (
            <Button variant="ghost" className="mr-auto" onClick={() => (antigos.forEach((e) => eventos.remove(e.id)), onAplicado(0), onClose())}>
              Remover o plano atual ({antigos.length})
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={aplicar} disabled={!plano.blocos.length && !antigos.length}>
            <Sparkles className="size-4" aria-hidden />
            {antigos.length ? `Refazer o plano (${plano.blocos.length})` : `Aplicar ao cronograma (${plano.blocos.length})`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5" data-planejador>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Planejar" htmlFor="pl-horizonte">
            <Select id="pl-horizonte" value={horizonte} onChange={(e) => setHorizonte(Number(e.target.value))}>
              {HORIZONTES.map((h) => (
                <option key={h} value={h}>
                  os próximos {h} dias
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Bloco de estudo (min)" htmlFor="pl-bloco">
            <TextInput
              id="pl-bloco"
              type="number"
              min={15}
              max={240}
              step={5}
              value={prefs.focusBlockMinutes}
              onChange={(e) => updatePreferences({ focusBlockMinutes: Math.max(15, Math.min(240, Math.round(Number(e.target.value) || 0))) })}
            />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-text">Tempo disponível para estudar (minutos por dia)</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DIAS_SEMANA.map((nome, i) => (
              <label key={nome} className="flex flex-col gap-1 text-[12px] text-muted">
                {nome.slice(0, 3)}
                <TextInput type="number" min={0} max={960} step={15} inputMode="numeric" value={prefs.disponibilidade[i]} onChange={(e) => mudarDisp(i, e.target.value)} aria-label={`Minutos disponíveis: ${nome}`} className="px-2" />
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-muted">Do tempo de cada dia saem o estudo que você já marcou e a estimativa das revisões de flashcards.</p>
        </fieldset>

        {antigos.length > 0 && (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-text">
            Já existe um plano com {antigos.length} {antigos.length === 1 ? "bloco ainda não feito" : "blocos ainda não feitos"}. Ao refazer, eles são trocados pelos da prévia (os já concluídos ficam).
          </p>
        )}

        {plano.avisos.length > 0 && (
          <div role="status" className="flex flex-col gap-1.5 rounded-xl border border-bege/40 bg-bege-soft px-3 py-2.5" data-avisos>
            {plano.avisos.map((a) => (
              <p key={a} className="flex gap-2 text-[13px] leading-relaxed text-text">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bege" aria-hidden />
                {a}
              </p>
            ))}
          </div>
        )}

        {plano.blocos.length === 0 ? (
          <EmptyState
            title="Nada para planejar neste período"
            description="O planejador usa provas e entregas com data, aulas a estudar, seções de apostila não estudadas, o caderno de erros e os assuntos com menos de 60% de acerto. Cadastre algum deles, ou aumente o tempo disponível."
          />
        ) : (
          <div className="flex flex-col gap-3" data-previa>
            <p className="text-[13.5px] text-text">
              <strong className="font-medium">{plano.blocos.length} blocos</strong>, {duracaoTexto(total)} no total.
            </p>
            {[...porDia].map(([data, lista]) => (
              <section key={data} aria-label={diaCurto(data)}>
                <h3 className="mb-1 text-[12.5px] font-medium text-muted">
                  {DIAS_SEMANA[diaDaSemana(data)]}, {diaCurto(data)} · livre: {duracaoTexto(plano.livre[data]) || "0 min"}
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {lista.map((b, i) => (
                    <li key={i} className="rounded-xl border border-border px-3 py-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge tone={TOM_ITEM[b.tipo]}>{TIPO_EVENTO_LABEL[b.tipo]}</Badge>
                        <span className="text-[14px] font-medium text-text">{b.titulo}</span>
                        <span className="text-[12.5px] text-muted">{duracaoTexto(b.minutos)}</span>
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted">{b.motivo}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}

/**
 * Cronômetro de estudo e registro manual de tempo. O cronômetro fica salvo
 * (sessão sem fim), então continua contando se a página for fechada.
 */
import { useEffect, useState } from "react";
import { Play, Square, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, TextInput } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { DisciplinaSelect } from "@/components/pratica/campos";
import { disciplinas } from "@/lib/academic/store";
import { todayLocal } from "@/lib/data/ids";
import { localDateOf } from "@/lib/dates";
import { duracaoTexto } from "@/lib/agenda/datas";
import { cronometroAtivo, encerrarCronometro, iniciarCronometro, minutosDesde, registrarTempo, sessoes } from "@/lib/agenda/store";
import type { SessaoEstudo } from "@/lib/agenda/types";
import { usePreferences } from "@/lib/preferences/store";

const p2 = (n: number) => String(n).padStart(2, "0");
function relogio(segundos: number) {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  return `${h ? `${h}:` : ""}${p2(m)}:${p2(segundos % 60)}`;
}

function useSegundos(inicio: string | undefined) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!inicio) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inicio]);
  return inicio ? Math.max(0, Math.floor((agora - new Date(inicio).getTime()) / 1000)) : 0;
}

/** Minutos estudados num dia (sessões encerradas que começaram nele). */
export function minutosNoDia(lista: SessaoEstudo[], data: string): number {
  return lista.filter((s) => s.fim && localDateOf(s.inicio) === data).reduce((n, s) => n + s.minutos, 0);
}

export function CronometroCard() {
  const lista = sessoes.useAll();
  const prefs = usePreferences();
  const ativo = cronometroAtivo(lista);
  const segundos = useSegundos(ativo?.inicio);
  const [disc, setDisc] = useState("");
  const [oque, setOque] = useState("");
  const [encerrando, setEncerrando] = useState<SessaoEstudo | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const hoje = todayLocal();
  const feitos = minutosNoDia(lista, hoje) + (ativo && localDateOf(ativo.inicio) === hoje ? Math.floor(segundos / 60) : 0);
  const meta = prefs.dailyGoalMinutes;
  const discAtiva = disciplinas.useItem(ativo?.disciplinaId || undefined);

  return (
    <Card data-cronometro>
      <CardHeader
        icon={<Timer className="size-4" />}
        tone="salvia"
        title="Tempo de estudo"
        action={
          <Button size="sm" variant="ghost" onClick={() => setRegistrando(true)}>
            Registrar tempo
          </Button>
        }
      />
      {ativo ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="font-display text-[32px] leading-none text-text tabular-nums" aria-live="off" data-relogio>
              {relogio(segundos)}
            </p>
            <p className="mt-1.5 truncate text-[13px] text-muted">{[discAtiva?.nome, ativo.descricao].filter(Boolean).join(" · ") || "Estudando"}</p>
          </div>
          <Button onClick={() => setEncerrando(ativo)}>
            <Square className="size-4" aria-hidden /> Parar
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            iniciarCronometro(disc, "", oque.trim());
            setOque("");
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="cr-disc" className="sr-only">
              Disciplina
            </label>
            <DisciplinaSelect id="cr-disc" value={disc} onChange={(e) => setDisc(e.target.value)} vazio="Sem disciplina" />
          </div>
          <div className="min-w-0 flex-1">
            <label htmlFor="cr-oque" className="sr-only">
              O que vai estudar
            </label>
            <TextInput id="cr-oque" value={oque} maxLength={200} placeholder="O que vai estudar (opcional)" onChange={(e) => setOque(e.target.value)} />
          </div>
          <Button type="submit">
            <Play className="size-4" aria-hidden /> Começar
          </Button>
        </form>
      )}
      <div className="mt-4 flex items-center gap-3 text-[12.5px] text-muted">
        <span className="shrink-0" data-meta>
          Hoje: <strong className="font-medium text-text">{duracaoTexto(feitos) || "0 min"}</strong> de {duracaoTexto(meta)}
        </span>
        <ProgressBar value={meta ? Math.min(1, feitos / meta) : null} label="Meta de estudo de hoje" className="flex-1" />
      </div>
      {encerrando && <EncerrarDialog sessao={encerrando} onClose={() => setEncerrando(null)} />}
      {registrando && <RegistrarTempoDialog onClose={() => setRegistrando(false)} />}
    </Card>
  );
}

export function EncerrarDialog({ sessao, onClose }: { sessao: SessaoEstudo; onClose: () => void }) {
  const [minutos, setMinutos] = useState(() => String(Math.min(24 * 60, minutosDesde(sessao.inicio))));
  const [disc, setDisc] = useState(sessao.disciplinaId);
  const [desc, setDesc] = useState(sessao.descricao);
  const n = Math.round(Number(minutos));
  const valido = Number.isFinite(n) && n >= 0 && n <= 1440;
  return (
    <Dialog
      open
      title="Encerrar o estudo"
      description="Confira o tempo antes de salvar (pausas longas podem ser descontadas)."
      onClose={onClose}
      onSubmit={() => {
        if (!valido) return;
        if (n === 0) sessoes.remove(sessao.id);
        else encerrarCronometro(sessao, n, desc, disc);
        onClose();
      }}
      footer={
        <>
          <Button variant="ghost" onClick={() => (sessoes.remove(sessao.id), onClose())}>
            Descartar
          </Button>
          <Button type="submit" disabled={!valido}>
            Salvar {valido && n ? duracaoTexto(n) : ""}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Minutos estudados" htmlFor="enc-min" hint="0 descarta.">
          <TextInput id="enc-min" type="number" min={0} max={1440} inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        </Field>
        <Field label="Disciplina" htmlFor="enc-disc">
          <DisciplinaSelect id="enc-disc" value={disc} onChange={(e) => setDisc(e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="O que estudou" htmlFor="enc-desc" hint="Opcional.">
            <TextInput id="enc-desc" value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

export function RegistrarTempoDialog({ onClose, inicial }: { onClose: () => void; inicial?: { data?: string; disciplinaId?: string; descricao?: string; minutos?: number; eventoId?: string } }) {
  const [data, setData] = useState(inicial?.data ?? todayLocal());
  const [hora, setHora] = useState("");
  const [minutos, setMinutos] = useState(inicial?.minutos ? String(inicial.minutos) : "");
  const [disc, setDisc] = useState(inicial?.disciplinaId ?? "");
  const [desc, setDesc] = useState(inicial?.descricao ?? "");
  const n = Math.round(Number(minutos));
  const valido = !!data && data <= todayLocal() && Number.isFinite(n) && n >= 1 && n <= 1440;
  return (
    <Dialog
      open
      title="Registrar tempo de estudo"
      description="Para o que você estudou sem o cronômetro. Entra na meta do dia e no desempenho."
      onClose={onClose}
      onSubmit={() => {
        if (!valido) return;
        registrarTempo({ data, hora, minutos: n, disciplinaId: disc, descricao: desc, eventoId: inicial?.eventoId });
        onClose();
      }}
      footer={<DialogActions onCancel={onClose} submitLabel="Registrar" disabled={!valido} />}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Data" htmlFor="rt-data">
          <TextInput id="rt-data" type="date" value={data} max={todayLocal()} onChange={(e) => setData(e.target.value)} />
        </Field>
        <Field label="Início" htmlFor="rt-hora" hint="Opcional.">
          <TextInput id="rt-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </Field>
        <Field label="Minutos" htmlFor="rt-min">
          <TextInput id="rt-min" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        </Field>
        <div className="sm:col-span-3">
          <Field label="Disciplina" htmlFor="rt-disc">
            <DisciplinaSelect id="rt-disc" value={disc} onChange={(e) => setDisc(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field label="O que estudou" htmlFor="rt-desc" hint="Opcional.">
            <TextInput id="rt-desc" value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

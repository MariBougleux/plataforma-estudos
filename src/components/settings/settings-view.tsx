import { useState, type ReactNode } from "react";
import { Check, Download, Monitor, Moon, Sun, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { resetPreferences, updatePreferences, usePreferences } from "@/lib/preferences/store";
import { ACCENTS, ACCENT_LABELS, DIAS_SEMANA, type StudyPeriod, type ThemePref } from "@/lib/preferences/types";
import { useStudyPrompt } from "@/lib/ai/study-prompt-store";
import { saveFile } from "@/platform/files";
import { buildExport } from "@/lib/export";
import { lerBackup, MAX_BACKUP_BYTES, type PlanoImportacao } from "@/lib/importar";
import { ImportarDialog } from "./importar-dialog";
import { cn } from "@/lib/utils";
import { Field, Select, TextInput } from "@/components/ui/field";
import { StudyPromptEditor } from "./study-prompt-editor";
import { AiSettings } from "./ai-settings";

const SECTIONS = [
  { id: "perfil", label: "Perfil" },
  { id: "aparencia", label: "Aparência" },
  { id: "estudo", label: "Preferências de estudo" },
  { id: "ia", label: "Inteligência artificial" },
  { id: "dados", label: "Dados e privacidade" },
];

// A âncora da página (#configuracoes) é usada pela navegação; as seções
// rolam a tela em vez de mudar o endereço.
function goToSection(id: string) {
  document.getElementById(`secao-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function SettingsView() {
  return (
    <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Seções" className="hidden lg:block">
        <ul className="sticky top-24 flex flex-col gap-0.5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => goToSection(s.id)}
                className="block w-full rounded-lg px-3 py-1.5 text-left text-[13.5px] text-muted hover:bg-surface-2 hover:text-text"
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex max-w-3xl min-w-0 flex-col gap-6">
        <p className="rounded-xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          As alterações são salvas automaticamente <strong className="font-medium text-text">na sua conta do claude.ai</strong>, num
          espaço privado: só você vê e altera, em qualquer dispositivo em que abrir a plataforma.
        </p>
        <ProfileSection />
        <AppearanceSection />
        <StudySection />
        <Section id="ia" title="Inteligência artificial" description="A instrução pedagógica usada em toda geração de estudos, a autorização e o nível do modelo.">
          <StudyPromptEditor />
          <AiSettings />
        </Section>
        <DataSection />
      </div>
    </div>
  );
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <Card id={`secao-${id}`} className="scroll-mt-24 p-6">
      <h2 className="text-[20px] font-medium text-text">{title}</h2>
      {description && <p className="mt-1 mb-5 text-[13.5px] text-muted">{description}</p>}
      {!description && <div className="mb-5" />}
      {children}
    </Card>
  );
}

function ProfileSection() {
  const prefs = usePreferences();
  return (
    <Section id="perfil" title="Perfil">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Seu nome" htmlFor="userName">
          <TextInput
            id="userName"
            value={prefs.userName}
            maxLength={80}
            placeholder="Como quer ser chamada(o)"
            onChange={(e) => updatePreferences({ userName: e.target.value })}
          />
        </Field>
        <Field label="Curso" htmlFor="course">
          <TextInput
            id="course"
            value={prefs.course}
            maxLength={80}
            placeholder="Ex.: Fonoaudiologia"
            onChange={(e) => updatePreferences({ course: e.target.value })}
          />
        </Field>
        <Field label="Instituição" htmlFor="institution" hint="Opcional.">
          <TextInput
            id="institution"
            value={prefs.institution}
            maxLength={120}
            onChange={(e) => updatePreferences({ institution: e.target.value })}
          />
        </Field>
        <Field label="Semestre atual" htmlFor="semester" hint="Opcional. Ex.: 6º">
          <TextInput id="semester" value={prefs.semester} maxLength={20} onChange={(e) => updatePreferences({ semester: e.target.value })} />
        </Field>
        <Field label="Previsão de formatura (ano)" htmlFor="graduationYear" hint="Opcional.">
          <TextInput
            id="graduationYear"
            inputMode="numeric"
            value={prefs.graduationYear}
            placeholder="AAAA"
            onChange={(e) => updatePreferences({ graduationYear: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
        </Field>
        <p className="text-[12.5px] text-muted sm:col-span-2">O curso, a instituição e o semestre vão junto em cada pedido à IA, para ela usar a linguagem, as condutas e os exemplos da sua área.</p>
      </div>
    </Section>
  );
}

const THEME_OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "claro", label: "Claro", icon: Sun },
  { value: "escuro", label: "Escuro", icon: Moon },
  { value: "auto", label: "Automático", icon: Monitor },
];

function AppearanceSection() {
  const prefs = usePreferences();
  return (
    <Section id="aparencia" title="Aparência">
      <div className="flex flex-col gap-6">
        <Field label="Nome da plataforma" htmlFor="platformName" hint="Aparece no menu lateral. Vazio volta para “Meus Estudos”.">
          <TextInput
            id="platformName"
            value={prefs.platformName}
            maxLength={40}
            onChange={(e) => updatePreferences({ platformName: e.target.value })}
          />
        </Field>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-text">Tema</legend>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map((t) => {
              const Icon = t.icon;
              const active = prefs.theme === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updatePreferences({ theme: t.value })}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[13.5px] transition",
                    active ? "border-accent bg-accent-soft text-text" : "border-border text-muted hover:bg-surface-2",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {t.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] text-muted">Automático acompanha o tema do claude.ai.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-text">Cor de destaque</legend>
          <div className="flex flex-wrap gap-3">
            {ACCENTS.map((a) => {
              const active = prefs.accent === a;
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updatePreferences({ accent: a })}
                  className="group flex flex-col items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "relative inline-flex size-11 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition",
                      active ? "ring-2 ring-text/60" : "group-hover:ring-2 group-hover:ring-border",
                    )}
                    style={{ background: `var(--${a}-soft)`, color: `var(--${a})` }}
                  >
                    <span className="size-4 rounded-full" style={{ background: `var(--${a})` }} />
                    {active && <Check className="absolute size-4 text-surface" aria-hidden />}
                  </span>
                  <span className={cn("text-[12px]", active ? "font-medium text-text" : "text-muted")}>{ACCENT_LABELS[a]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
    </Section>
  );
}

function StudySection() {
  const prefs = usePreferences();
  return (
    <Section id="estudo" title="Preferências de estudo" description="Usadas pelo cronograma (meta do dia) e pelo planejador de estudos.">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Meta diária (minutos)" htmlFor="dailyGoal">
          <TextInput
            id="dailyGoal"
            type="number"
            min={10}
            max={900}
            step={10}
            value={prefs.dailyGoalMinutes}
            onChange={(e) => updatePreferences({ dailyGoalMinutes: Number(e.target.value) || 0 })}
          />
        </Field>
        <Field label="Bloco de foco (minutos)" htmlFor="focusBlock">
          <TextInput
            id="focusBlock"
            type="number"
            min={5}
            max={180}
            step={5}
            value={prefs.focusBlockMinutes}
            onChange={(e) => updatePreferences({ focusBlockMinutes: Number(e.target.value) || 0 })}
          />
        </Field>
        <Field label="Período preferido" htmlFor="period">
          <Select id="period" value={prefs.studyPeriod} onChange={(e) => updatePreferences({ studyPeriod: e.target.value as StudyPeriod })}>
            <option value="manha">Manhã</option>
            <option value="tarde">Tarde</option>
            <option value="noite">Noite</option>
            <option value="variado">Variado</option>
          </Select>
        </Field>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-[13px] font-medium text-text">Tempo disponível para estudar (minutos por dia)</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {DIAS_SEMANA.map((nome, i) => (
            <label key={nome} className="flex flex-col gap-1 text-[12px] text-muted">
              {nome.slice(0, 3)}
              <TextInput
                type="number"
                min={0}
                max={960}
                step={15}
                inputMode="numeric"
                className="px-2"
                aria-label={`Minutos disponíveis: ${nome}`}
                value={prefs.disponibilidade[i]}
                onChange={(e) => updatePreferences({ disponibilidade: prefs.disponibilidade.map((x, j) => (j === i ? Math.max(0, Math.min(960, Math.round(Number(e.target.value) || 0))) : x)) })}
              />
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[12px] text-muted">O planejador distribui os blocos de estudo dentro desse tempo.</p>
      </fieldset>
    </Section>
  );
}

function localDateStamp() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function DataSection() {
  const prefs = usePreferences();
  const prompt = useStudyPrompt();
  const [exportMsg, setExportMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [plano, setPlano] = useState<{ plano: PlanoImportacao; nome: string } | null>(null);

  async function escolherBackup(file: File | undefined) {
    setImportMsg("");
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) return setImportMsg("Arquivo grande demais para ser um backup desta plataforma.");
    try {
      setPlano({ plano: lerBackup(await file.text()), nome: file.name });
    } catch (e) {
      setImportMsg(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    }
  }

  async function exportData() {
    setBusy(true);
    setExportMsg("");
    let result: { ok: true } | { ok: false; message: string };
    try {
      const data = await buildExport(prefs, { active: prompt.active.version, versions: prompt.versions });
      result = await saveFile(`meus-estudos-backup-${localDateStamp()}.json`, JSON.stringify(data, null, 2));
    } catch (e) {
      result = { ok: false, message: e instanceof Error ? e.message : "Não foi possível exportar." };
    }
    setBusy(false);
    setExportMsg(result.ok ? "Arquivo exportado." : result.message);
  }

  return (
    <Section id="dados" title="Dados e privacidade">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-text">Exportar dados</p>
            <p className="text-[12.5px] text-muted">
              Cursos, disciplinas, aulas, avaliações, materiais (com anotações e links), apostilas, questões, simulados, caderno de erros,
              flashcards, cronograma, tempo de estudo, conversas do tutor, ligas acadêmicas, iniciação científica, preferências e todas as versões do prompt. Os arquivos enviados não
              entram: baixe cada um pela Biblioteca.
            </p>
            {exportMsg && (
              <p className="mt-1 text-[12.5px] text-text" role="status">
                {exportMsg}
              </p>
            )}
          </div>
          <Button variant="outline" onClick={exportData} disabled={busy}>
            <Download className="size-4" aria-hidden />
            Exportar (JSON)
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-text">Importar backup</p>
            <p className="text-[12.5px] text-muted">Traz de volta os dados de um arquivo exportado acima. Mostra o que tem no arquivo antes de importar e não apaga nada.</p>
            {importMsg && (
              <p className="mt-1 text-[12.5px] text-danger" role="alert">
                {importMsg}
              </p>
            )}
          </div>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-text transition hover:bg-surface-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/40">
            <Upload className="size-4" aria-hidden />
            Importar (JSON)
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              data-importar
              onChange={(e) => {
                void escolherBackup(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {plano && <ImportarDialog plano={plano.plano} arquivo={plano.nome} onClose={() => setPlano(null)} />}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-text">Restaurar aparência e preferências</p>
            <p className="text-[12.5px] text-muted">Volta nome, cores e preferências ao padrão. O prompt de estudo não é alterado.</p>
          </div>
          <ConfirmButton question="Restaurar tudo ao padrão?" confirmLabel="Restaurar" onConfirm={resetPreferences}>
            Restaurar padrão
          </ConfirmButton>
        </div>
        <div className="border-t border-border pt-4 text-[12.5px] leading-relaxed text-muted">
          <p>
            Onde ficam seus dados: no banco de dados desta página no claude.ai, numa área ligada à sua conta. Quem receber o link da
            plataforma vê a própria área vazia, nunca a sua.
          </p>
          <p className="mt-2">
            Nunca envie dados reais identificáveis de pacientes (nome, prontuário, documentos, fotos) em materiais ou anotações.
          </p>
        </div>
      </div>
    </Section>
  );
}

/** Importar um backup (arquivo JSON exportado pela plataforma): prévia, opções e resultado. */
import { useState } from "react";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { importarBackup, type OpcoesImportacao, type PlanoImportacao, type ResultadoImportacao } from "@/lib/importar";

export function ImportarDialog({ plano, arquivo, onClose }: { plano: PlanoImportacao; arquivo: string; onClose: () => void }) {
  const [iguais, setIguais] = useState<OpcoesImportacao["iguais"]>("manter");
  const [prefs, setPrefs] = useState(false);
  const [prompt, setPrompt] = useState(plano.prompts.length > 0);
  const [progresso, setProgresso] = useState("");
  const [erro, setErro] = useState("");
  const [res, setRes] = useState<ResultadoImportacao | null>(null);
  const rodando = !!progresso && !res && !erro;
  const partes = plano.partes.filter((p) => p.itens.length);

  async function importar() {
    setErro("");
    setProgresso("Começando…");
    try {
      setRes(await importarBackup(plano, { iguais, preferencias: prefs, prompt }, setProgresso));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível importar.");
      setProgresso("");
    }
  }

  if (res) {
    const soma = (k: "novos" | "substituidos" | "mantidos" | "invalidos") => res.linhas.reduce((n, l) => n + l[k], 0);
    return (
      <Dialog open title="Importação concluída" onClose={onClose} footer={<Button onClick={onClose}>Fechar</Button>}>
        <div className="flex flex-col gap-4 text-[13.5px]" data-importacao="resultado">
          <p className="text-text" role="status">
            {pl(soma("novos"), "item novo", "itens novos")}, {pl(soma("substituidos"), "substituído", "substituídos")}, {pl(soma("mantidos"), "mantido", "mantidos")} como estava
            {soma("invalidos") ? `, ${pl(soma("invalidos"), "ignorado", "ignorados")} por estar incompleto ou corrompido` : ""}.
          </p>
          <TabelaResultado res={res} />
          {res.promptsNovos > 0 && <p className="text-muted">{res.promptsNovos} versão(ões) do prompt de estudo adicionadas ao histórico do prompt.</p>}
          {res.preferencias && <p className="text-muted">Preferências e aparência atualizadas.</p>}
          {(res.arquivosAusentes > 0 || res.imagensAusentes > 0) && (
            <p className="rounded-xl bg-bege-soft px-3 py-2 text-text">
              {res.arquivosAusentes > 0 && `${res.arquivosAusentes} material(is) da biblioteca sem o arquivo nesta plataforma: o cadastro voltou, mas o arquivo precisa ser enviado de novo. `}
              {res.imagensAusentes > 0 && `${res.imagensAusentes} imagem(ns) de flashcards não estão mais guardadas e não vão aparecer.`}
            </p>
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      size="lg"
      title="Importar backup"
      description={`Arquivo ${arquivo} · formato v${plano.versao}${plano.exportadoEm ? ` · exportado em ${formatDateTime(plano.exportadoEm)}` : ""}`}
      onClose={() => !rodando && onClose()}
      onSubmit={() => void importar()}
      footer={<DialogActions onCancel={onClose} submitLabel={rodando ? "Importando…" : "Importar"} disabled={rodando || plano.total === 0} />}
    >
      <div className="flex flex-col gap-5 text-[13.5px]">
        {plano.total === 0 ? (
          <p className="text-text">Este backup não tem nenhum item para importar.</p>
        ) : (
          <div>
            <p className="mb-2 font-medium text-text">O que tem no arquivo</p>
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2" data-importacao="previa">
              {partes.map((p) => (
                <li key={p.chave} className="flex justify-between gap-3 border-b border-border/60 py-1">
                  <span className="text-muted">{p.rotulo}</span>
                  <span className="tabular-nums text-text">{p.itens.length}</span>
                </li>
              ))}
              {plano.apostilas.length > 0 && (
                <li className="flex justify-between gap-3 border-b border-border/60 py-1">
                  <span className="text-muted">Apostilas (com seções, notas e versões)</span>
                  <span className="tabular-nums text-text">{plano.apostilas.length}</span>
                </li>
              )}
            </ul>
          </div>
        )}

        <fieldset>
          <legend className="mb-2 font-medium text-text">Quando um item já existir aqui</legend>
          <div className="flex flex-col gap-2">
            {(
              [
                ["manter", "Manter o que está na plataforma", "Recomendado. Só entra o que não existe; nada do que você fez depois do backup é perdido."],
                ["substituir", "Usar a versão do backup", "Volta esses itens ao estado do backup (o que mudou depois dele se perde)."],
              ] as const
            ).map(([v, rot, desc]) => (
              <label key={v} className="flex cursor-pointer gap-2.5 rounded-xl border border-border px-3 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-accent-soft/40">
                <input type="radio" name="imp-iguais" value={v} checked={iguais === v} onChange={() => setIguais(v)} className="mt-1 accent-[var(--accent)]" />
                <span>
                  <span className="block font-medium text-text">{rot}</span>
                  <span className="block text-[12.5px] text-muted">{desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          {plano.preferencias && (
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={prefs} onChange={(e) => setPrefs(e.target.checked)} className="mt-1 accent-[var(--accent)]" />
              <span>
                <span className="text-text">Também as preferências</span>
                <span className="block text-[12.5px] text-muted">Nome, cores, metas, disponibilidade e níveis da IA do backup.</span>
              </span>
            </label>
          )}
          {plano.prompts.length > 0 && (
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={prompt} onChange={(e) => setPrompt(e.target.checked)} className="mt-1 accent-[var(--accent)]" />
              <span>
                <span className="text-text">Também o prompt de estudo ({plano.prompts.length} versão(ões) suas)</span>
                <span className="block text-[12.5px] text-muted">Entram como versões novas no histórico; as que já existem iguais são puladas.</span>
              </span>
            </label>
          )}
        </div>

        <p className="text-[12.5px] leading-relaxed text-muted">
          Nada é apagado. Os arquivos enviados (PDF, imagens) não estão no backup: se um material foi excluído daqui, o cadastro volta, mas o arquivo
          precisa ser enviado de novo.
        </p>
        {progresso && !erro && (
          <p role="status" className="text-text">
            {progresso}
          </p>
        )}
        {erro && (
          <p role="alert" className="text-danger">
            {erro}
          </p>
        )}
      </div>
    </Dialog>
  );
}

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function TabelaResultado({ res }: { res: ResultadoImportacao }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="text-left text-[12px] text-muted">
          <tr>
            <th className="pb-1.5 font-medium">Parte</th>
            <th className="pb-1.5 pl-2 text-right font-medium">Novos</th>
            <th className="pb-1.5 pl-2 text-right font-medium">Substituídos</th>
            <th className="pb-1.5 pl-2 text-right font-medium">Mantidos</th>
            <th className="pb-1.5 pl-2 text-right font-medium">Ignorados</th>
          </tr>
        </thead>
        <tbody>
          {res.linhas.map((l) => (
            <tr key={l.rotulo} className="border-t border-border">
              <td className="py-1.5 pr-2 text-text">{l.rotulo}</td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{l.novos}</td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{l.substituidos}</td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{l.mantidos}</td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{l.invalidos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

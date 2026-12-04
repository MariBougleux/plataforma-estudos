/** Leva os flashcards das apostilas para baralhos com repetição espaçada (sem duplicar). */
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { apostilas, loadSecoes } from "@/lib/apostila/store";
import type { Apostila, Secao } from "@/lib/apostila/types";
import { faltamCartoes, importarCartoes, totalCartoesDaSecao } from "@/lib/flashcards/importar";
import { cartoes } from "@/lib/flashcards/store";

type Linha = { ap: Apostila; secoes: Secao[]; total: number; faltam: number };

export function ImportarCartoesDialog({ onClose }: { onClose: () => void }) {
  const lista = apostilas.useAll();
  const todos = cartoes.useAll();
  const [carregadas, setCarregadas] = useState<Map<string, Secao[]> | null>(null);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const m = new Map<string, Secao[]>();
      try {
        for (const a of lista) m.set(a.id, (await loadSecoes(a.id)).filter((s) => s.dados?.tipo === "flashcards"));
        if (vivo) setCarregadas(m);
      } catch (e) {
        if (vivo) setErro(e instanceof Error ? e.message : "Não foi possível ler as apostilas.");
      }
    })();
    return () => {
      vivo = false;
    };
    // Lê uma vez ao abrir; a contagem é refeita com os cartões existentes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  void todos; // recalcula as contagens quando os cartões mudam
  const linhas: Linha[] = carregadas
    ? lista
        .map((ap) => {
          const secoes = carregadas.get(ap.id) ?? [];
          return { ap, secoes, total: secoes.reduce((n, s) => n + totalCartoesDaSecao(ap, s), 0), faltam: secoes.reduce((n, s) => n + faltamCartoes(ap, s), 0) };
        })
        .filter((l) => l.total > 0)
    : [];
  const faltamTodas = linhas.reduce((n, l) => n + l.faltam, 0);

  const importar = (ls: Linha[]) => {
    let n = 0;
    for (const l of ls) for (const s of l.secoes) n += importarCartoes(l.ap, s);
    setMsg(n ? `${n} ${n === 1 ? "cartão entrou" : "cartões entraram"} nos baralhos.` : "Nada novo para importar.");
  };

  return (
    <Dialog
      open
      title="Importar das apostilas"
      description="Os flashcards gerados nas apostilas entram num baralho com o nome da apostila, como cartões novos. Importar de novo não duplica."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={() => importar(linhas)} disabled={!faltamTodas}>
            Importar todos ({faltamTodas})
          </Button>
        </>
      }
    >
      {erro ? (
        <p className="text-[13px] text-danger">{erro}</p>
      ) : !carregadas ? (
        <p className="flex items-center gap-2 text-[14px] text-muted" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Lendo as apostilas…
        </p>
      ) : linhas.length === 0 ? (
        <EmptyState title="Nenhuma apostila com flashcards" description='Gere uma apostila com "Flashcards" marcado em Estudos com IA.' />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {linhas.map((l) => (
            <li key={l.ap.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] text-text">{l.ap.titulo}</p>
                <p className="text-[12px] text-muted">
                  {l.total} {l.total === 1 ? "cartão" : "cartões"} · {l.faltam ? `${l.faltam} ainda fora dos baralhos` : "todos já nos baralhos"}
                </p>
              </div>
              <Button size="sm" variant="outline" disabled={!l.faltam} onClick={() => importar([l])}>
                Importar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {msg && (
        <p className="mt-3 text-[13px] text-salvia" role="status">
          {msg}
        </p>
      )}
    </Dialog>
  );
}

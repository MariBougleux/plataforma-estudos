import { useEffect, useRef, useState } from "react";
import { aiErrorMessage, isCancelled } from "@/platform/ai";

/** Uma chamada à IA por vez, com cancelamento e contagem do texto recebido. */
export function useIa() {
  const [rodando, setRodando] = useState(false);
  const [erro, setErro] = useState("");
  const [recebido, setRecebido] = useState(0);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);

  async function run<T>(fn: (o: { signal: AbortSignal; onText: (t: string) => void }) => Promise<T>): Promise<T | undefined> {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setRodando(true);
    setErro("");
    setRecebido(0);
    try {
      return await fn({ signal: c.signal, onText: (t) => setRecebido(t.length) });
    } catch (e) {
      if (!isCancelled(e) && !c.signal.aborted) setErro(aiErrorMessage(e));
      return undefined;
    } finally {
      if (ctrl.current === c) {
        ctrl.current = null;
        setRodando(false);
      }
    }
  }

  return { rodando, erro, recebido, run, cancelar: () => ctrl.current?.abort(), limparErro: () => setErro("") };
}

/**
 * Se uma página quebrar, mostra um aviso em vez de deixar a tela em branco.
 * Os dados já salvos não são afetados; trocar de página tenta de novo.
 */
import { Component, type ReactNode } from "react";
import { Card } from "@/components/ui/card";

type Estado = { erro: Error | null };

export class ErroPagina extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { erro: null };

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro };
  }

  componentDidCatch(erro: Error) {
    console.warn("Erro ao mostrar a página:", erro);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <Card className="mx-auto mt-10 max-w-xl" data-erro-pagina>
        <h1 className="font-serif text-[22px] text-text">Algo deu errado nesta página</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Seus dados salvos não foram afetados. Tente recarregar; se continuar, exporte seus dados nas Configurações e volte a esta página
          mais tarde.
        </p>
        <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 font-mono text-[12px] break-words text-muted">{this.state.erro.message.slice(0, 300)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => location.reload()} className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-surface hover:opacity-90 dark:text-bg">
            Recarregar
          </button>
          <a href="#inicio" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium text-text hover:bg-surface-2">
            Ir para o início
          </a>
        </div>
      </Card>
    );
  }
}

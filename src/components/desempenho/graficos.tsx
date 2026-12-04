/**
 * Gráficos do desempenho, em SVG desenhado aqui (uma série por gráfico, na cor
 * de destaque). Marcas finas, grade discreta, dica ao passar o mouse ou tocar
 * e, em todos, a opção de ver os números em tabela.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PontoSerie } from "@/lib/desempenho/calculo";
import { cn } from "@/lib/utils";

function useLargura<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    setW(Math.floor(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const ALTURA = 200;
const M = { top: 12, right: 12, bottom: 26, left: 52 };

/** No máximo ~8 rótulos no eixo x, sempre incluindo o último. */
function mostrarRotulo(i: number, n: number, largura: number) {
  const max = Math.max(2, Math.min(8, Math.floor(largura / 72)));
  const passo = Math.ceil(n / max);
  return i === n - 1 || (i % passo === 0 && n - 1 - i >= passo / 2);
}

type Base = {
  titulo: string;
  pontos: PontoSerie[];
  formatar: (v: number) => string;
  /** Texto da dica, além do valor. */
  detalhe: (p: PontoSerie) => string;
  vazio: ReactNode;
  colunaValor: string;
};

function Moldura({ titulo, tabela, setTabela, children, pontos, formatar, detalhe, colunaValor }: Base & { tabela: boolean; setTabela: (v: boolean) => void; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-2" data-grafico={titulo}>
      <figcaption className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-text">{titulo}</span>
        <button type="button" onClick={() => setTabela(!tabela)} className="text-[12.5px] text-accent hover:underline" aria-pressed={tabela}>
          {tabela ? "Ver gráfico" : "Ver tabela"}
        </button>
      </figcaption>
      {tabela ? (
        <div className="max-h-64 overflow-auto rounded-xl border border-border">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-surface-2 text-left text-muted">
              <tr>
                <th className="px-3 py-1.5 font-medium">Período</th>
                <th className="px-3 py-1.5 text-right font-medium">{colunaValor}</th>
                <th className="px-3 py-1.5 font-medium">Detalhe</th>
              </tr>
            </thead>
            <tbody>
              {pontos.map((p) => (
                <tr key={p.chave} className="border-t border-border">
                  <td className="px-3 py-1.5 tabular-nums">{p.rotulo}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{p.valor === null ? "—" : formatar(p.valor)}</td>
                  <td className="px-3 py-1.5 text-muted">{detalhe(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  );
}

function Dica({ x, largura, p, formatar, detalhe }: { x: number; largura: number; p: PontoSerie; formatar: (v: number) => string; detalhe: (p: PontoSerie) => string }) {
  const esquerda = Math.max(4, Math.min(largura - 164, x - 80));
  return (
    <div role="status" className="pointer-events-none absolute top-1 z-10 w-40 rounded-xl border border-border bg-surface px-3 py-2 text-[12.5px] shadow-lg" style={{ left: esquerda }}>
      <p className="text-muted tabular-nums">{p.rotulo}</p>
      <p className="font-semibold text-text tabular-nums">{p.valor === null ? "sem dados" : formatar(p.valor)}</p>
      <p className="text-muted">{detalhe(p)}</p>
    </div>
  );
}

/** Linha de 0 a 100% (valores de 0 a 1); períodos sem dados ficam como falha na linha. */
export function GraficoLinha(props: Base) {
  const { pontos, formatar, detalhe, vazio } = props;
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const temDados = pontos.some((p) => p.valor !== null);
  const w = Math.max(0, largura - M.left - M.right);
  const h = ALTURA - M.top - M.bottom;
  const banda = pontos.length ? w / pontos.length : 0;
  const x = (i: number) => M.left + banda * (i + 0.5);
  const y = (v: number) => M.top + (1 - v) * h;
  const trechos: string[] = [];
  let atual = "";
  pontos.forEach((p, i) => {
    if (p.valor === null) {
      if (atual) trechos.push(atual);
      atual = "";
    } else atual += `${atual ? "L" : "M"}${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`;
  });
  if (atual) trechos.push(atual);

  return (
    <Moldura {...props} tabela={tabela} setTabela={setTabela}>
      {!temDados ? (
        vazio
      ) : (
        <div ref={ref} className="relative" onMouseLeave={() => setAtivo(null)}>
          {largura > 0 && (
            <svg width={largura} height={ALTURA} role="img" aria-label={`${props.titulo}: ${pontos.filter((p) => p.valor !== null).map((p) => `${p.rotulo} ${formatar(p.valor!)}`).join("; ")}`}>
              {[0, 0.5, 1].map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={M.left + w} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
                  <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                    {Math.round(t * 100)}%
                  </text>
                </g>
              ))}
              {pontos.map((p, i) =>
                mostrarRotulo(i, pontos.length, w) ? (
                  <text key={p.chave} x={x(i)} y={ALTURA - 8} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
                    {p.rotulo.split("–")[0]}
                  </text>
                ) : null,
              )}
              {ativo !== null && <line x1={x(ativo)} x2={x(ativo)} y1={M.top} y2={M.top + h} stroke="var(--text-muted)" strokeWidth={1} opacity={0.5} />}
              {trechos.map((d) => (
                <path key={d} d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {pontos.map((p, i) =>
                p.valor === null ? null : (
                  <circle key={p.chave} cx={x(i)} cy={y(p.valor)} r={ativo === i ? 5 : 4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                ),
              )}
              {pontos.map((p, i) => (
                <rect key={p.chave} x={M.left + banda * i} y={0} width={banda} height={ALTURA} fill="transparent" onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />
              ))}
            </svg>
          )}
          {ativo !== null && pontos[ativo] && <Dica x={x(ativo)} largura={largura} p={pontos[ativo]} formatar={formatar} detalhe={detalhe} />}
        </div>
      )}
    </Moldura>
  );
}

function tetoBonito(max: number): number {
  for (const t of [30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 900, 1200, 1800, 2400, 3600, 4800, 6000, 9000, 12000]) if (max <= t) return t;
  return Math.ceil(max / 6000) * 6000;
}

/** Colunas a partir de zero (minutos). */
export function GraficoColunas(props: Base) {
  const { pontos, formatar, detalhe, vazio } = props;
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const max = Math.max(0, ...pontos.map((p) => p.valor ?? 0));
  const w = Math.max(0, largura - M.left - M.right);
  const h = ALTURA - M.top - M.bottom;
  const banda = pontos.length ? w / pontos.length : 0;
  const larg = Math.max(2, Math.min(24, banda - 2));
  const teto = tetoBonito(max || 1);
  const y = (v: number) => M.top + (1 - v / teto) * h;
  const base = M.top + h;

  return (
    <Moldura {...props} tabela={tabela} setTabela={setTabela}>
      {!max ? (
        vazio
      ) : (
        <div ref={ref} className="relative" onMouseLeave={() => setAtivo(null)}>
          {largura > 0 && (
            <svg width={largura} height={ALTURA} role="img" aria-label={`${props.titulo}: ${pontos.filter((p) => p.valor).map((p) => `${p.rotulo} ${formatar(p.valor!)}`).join("; ")}`}>
              {[0, 0.5, 1].map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={M.left + w} y1={y(teto * t)} y2={y(teto * t)} stroke="var(--border)" strokeWidth={1} />
                  <text x={M.left - 8} y={y(teto * t) + 4} textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                    {formatar(teto * t)}
                  </text>
                </g>
              ))}
              {pontos.map((p, i) =>
                mostrarRotulo(i, pontos.length, w) ? (
                  <text key={p.chave} x={M.left + banda * (i + 0.5)} y={ALTURA - 8} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
                    {p.rotulo.split("–")[0]}
                  </text>
                ) : null,
              )}
              {pontos.map((p, i) => {
                const v = p.valor ?? 0;
                if (!v) return null;
                const x0 = M.left + banda * (i + 0.5) - larg / 2;
                const topo = y(v);
                const r = Math.min(4, larg / 2, base - topo);
                const d = `M${x0},${base}V${topo + r}Q${x0},${topo} ${x0 + r},${topo}H${x0 + larg - r}Q${x0 + larg},${topo} ${x0 + larg},${topo + r}V${base}Z`;
                return <path key={p.chave} d={d} fill="var(--accent)" opacity={ativo === null || ativo === i ? 1 : 0.55} />;
              })}
              {pontos.map((p, i) => (
                <rect key={p.chave} x={M.left + banda * i} y={0} width={banda} height={ALTURA} fill="transparent" onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />
              ))}
            </svg>
          )}
          {ativo !== null && pontos[ativo] && <Dica x={M.left + banda * (ativo + 0.5)} largura={largura} p={pontos[ativo]} formatar={formatar} detalhe={detalhe} />}
        </div>
      )}
    </Moldura>
  );
}

/** Barra horizontal simples (0 a 1) para listas: a cor marca, o texto fica na cor do texto. */
export function Medidor({ valor, rotulo, className }: { valor: number | null; rotulo: string; className?: string }) {
  const p = valor === null ? 0 : Math.round(valor * 100);
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="meter" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor === null ? undefined : p}>
        <span className="block h-full rounded-full bg-accent" style={{ width: `${p}%` }} />
      </span>
      <span className="w-10 shrink-0 text-right text-[12.5px] text-text tabular-nums">{valor === null ? "—" : `${p}%`}</span>
    </span>
  );
}

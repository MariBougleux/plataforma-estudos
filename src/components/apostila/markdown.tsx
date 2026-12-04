/**
 * Exibe o Markdown gerado pela IA como componentes React (nunca como HTML):
 * tags HTML vindas do texto são ignoradas, links só https, sem imagens remotas.
 */
import { Fragment, memo, useMemo, type ReactNode } from "react";
import { Lexer, type Token, type Tokens } from "marked";
import { AlertTriangle, BookMarked, Lightbulb, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { MermaidBlock } from "./mermaid-block";

export const CALLOUTS = {
  IMPORTANTE: { label: "Importante", cls: "border-rosa bg-rosa-soft", icon: Star },
  ATENCAO: { label: "Atenção", cls: "border-bege bg-bege-soft", icon: AlertTriangle },
  DICA: { label: "Dica", cls: "border-salvia bg-salvia-soft", icon: Lightbulb },
  COMPLEMENTAR: { label: "Complementar — não está nos seus materiais", cls: "border-azul bg-azul-soft", icon: BookMarked },
} as const;
type CalloutKind = keyof typeof CALLOUTS;
const CALLOUT_RE = /^\s*\[!(IMPORTANTE|ATEN[CÇ][AÃ]O|DICA|COMPLEMENTAR|NOTA)\]\s*/i;

function calloutKind(raw: string): CalloutKind | null {
  const m = CALLOUT_RE.exec(raw);
  if (!m) return null;
  const k = m[1].normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  return k === "NOTA" ? "DICA" : (k as CalloutKind);
}

export function lex(source: string): Token[] {
  return Lexer.lex(source, { gfm: true });
}

/** Títulos (## e ###) de um texto, para o sumário. */
export function headingsOf(source: string): { depth: number; text: string }[] {
  return lex(source)
    .filter((t): t is Tokens.Heading => t.type === "heading" && t.depth <= 3)
    .map((t) => ({ depth: t.depth, text: plain(t.tokens) }));
}

/** Texto puro de tokens inline (para títulos). */
function plain(tokens: Token[] | undefined): string {
  return (tokens ?? [])
    .map((t) => ("tokens" in t && t.tokens ? plain(t.tokens) : t.type === "html" ? "" : "text" in t ? String(t.text) : ""))
    .join("");
}

type Ctx = { idPrefix: string; heading: number };

const CITE_RE = /\[(fonte:[^\]\n]{1,200})\]/gi;

function textWithCitations(text: string, key: string | number): ReactNode {
  if (!text.includes("[")) return text;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(CITE_RE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(
      <span key={`${key}-c${m.index}`} className="mx-0.5 inline-block rounded-md bg-surface-2 px-1.5 py-px align-baseline text-[0.78em] text-muted" data-fonte>
        {m[1]}
      </span>,
    );
    last = m.index! + m[0].length;
  }
  if (!out.length) return text;
  if (last < text.length) out.push(text.slice(last));
  return <Fragment key={key}>{out}</Fragment>;
}

function inline(tokens: Token[] | undefined, ctx: Ctx): ReactNode[] {
  return (tokens ?? []).map((t, i) => {
    switch (t.type) {
      case "text":
      case "escape": {
        const tt = t as Tokens.Text;
        return tt.tokens?.length ? <Fragment key={i}>{inline(tt.tokens, ctx)}</Fragment> : textWithCitations(tt.text, i);
      }
      case "strong":
        return <strong key={i}>{inline((t as Tokens.Strong).tokens, ctx)}</strong>;
      case "em":
        return <em key={i}>{inline((t as Tokens.Em).tokens, ctx)}</em>;
      case "del":
        return <del key={i}>{inline((t as Tokens.Del).tokens, ctx)}</del>;
      case "codespan":
        return (
          <code key={i} className="rounded bg-surface-2 px-1 py-0.5 text-[0.9em]">
            {(t as Tokens.Codespan).text}
          </code>
        );
      case "br":
        return <br key={i} />;
      case "link": {
        const l = t as Tokens.Link;
        return /^https:\/\//i.test(l.href) ? (
          <a key={i} href={l.href} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
            {inline(l.tokens, ctx)}
          </a>
        ) : (
          <Fragment key={i}>{inline(l.tokens, ctx)}</Fragment>
        );
      }
      case "image":
        return <Fragment key={i}>{(t as Tokens.Image).text}</Fragment>;
      case "html":
        return /^<br\s*\/?>$/i.test((t as Tokens.HTML).text.trim()) ? <br key={i} /> : null;
      case "checkbox":
        return (
          <input key={i} type="checkbox" disabled checked={(t as Tokens.Checkbox).checked} className="mr-1.5 align-middle accent-[var(--accent)]" readOnly />
        );
      default:
        return "text" in t ? <Fragment key={i}>{String(t.text)}</Fragment> : null;
    }
  });
}

function blocks(tokens: Token[], ctx: Ctx): ReactNode[] {
  return tokens.map((t, i) => {
    switch (t.type) {
      case "space":
      case "def":
        return null;
      case "heading": {
        const h = t as Tokens.Heading;
        const id = `${ctx.idPrefix}-t${ctx.heading++}`;
        // Dentro de uma seção, ## vira subtítulo (h3) e ### vira h4.
        return h.depth <= 2 ? (
          <h3 key={i} id={id} className="mt-7 mb-2.5 scroll-mt-28 text-[19px] leading-snug font-semibold text-text">
            {inline(h.tokens, ctx)}
          </h3>
        ) : (
          <h4 key={i} id={id} className="mt-5 mb-2 scroll-mt-28 text-[16px] leading-snug font-semibold text-text">
            {inline(h.tokens, ctx)}
          </h4>
        );
      }
      case "paragraph":
        return (
          <p key={i} className="my-3">
            {inline((t as Tokens.Paragraph).tokens, ctx)}
          </p>
        );
      case "list": {
        const l = t as Tokens.List;
        const Tag = l.ordered ? "ol" : "ul";
        return (
          <Tag
            key={i}
            start={l.ordered && typeof l.start === "number" && l.start !== 1 ? l.start : undefined}
            className={cn("my-3 flex flex-col gap-1 pl-6", l.ordered ? "list-decimal" : "list-disc", l.items.some((it) => it.task) && "list-none pl-1")}
          >
            {l.items.map((it, j) => (
              <li key={j} className="pl-1 marker:text-muted">
                {it.loose ? blocks(it.tokens, ctx) : inlineOrBlocks(it.tokens, ctx)}
              </li>
            ))}
          </Tag>
        );
      }
      case "blockquote": {
        const b = t as Tokens.Blockquote;
        const kind = calloutKind(b.text);
        if (!kind)
          return (
            <blockquote key={i} className="my-3 border-l-4 border-border pl-4 text-text/90">
              {blocks(b.tokens, ctx)}
            </blockquote>
          );
        const c = CALLOUTS[kind];
        const Icon = c.icon;
        return (
          <aside key={i} className={cn("my-4 rounded-xl border-l-4 px-4 py-3", c.cls)} data-quadro={kind.toLowerCase()}>
            <p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-text uppercase">
              <Icon className="size-3.5" aria-hidden />
              {c.label}
            </p>
            <div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{blocks(lex(b.text.replace(CALLOUT_RE, "")), ctx)}</div>
          </aside>
        );
      }
      case "table": {
        const tb = t as Tokens.Table;
        const align = (a: Tokens.TableCell["align"]) => (a === "center" ? "text-center" : a === "right" ? "text-right" : "text-left");
        return (
          <div key={i} className="my-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full border-collapse text-[14px]">
              <thead className="bg-surface-2">
                <tr>
                  {tb.header.map((c, j) => (
                    <th key={j} className={cn("border-b border-border px-3 py-2 align-bottom font-semibold", align(c.align))}>
                      {inline(c.tokens, ctx)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tb.rows.map((row, r) => (
                  <tr key={r} className="border-b border-border last:border-0">
                    {row.map((c, j) => (
                      <td key={j} className={cn("px-3 py-2 align-top", align(c.align))}>
                        {inline(c.tokens, ctx)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case "code": {
        const c = t as Tokens.Code;
        if ((c.lang ?? "").trim().toLowerCase() === "mermaid") return <MermaidBlock key={i} code={c.text} />;
        return (
          <pre key={i} className="my-3 overflow-x-auto rounded-xl bg-surface-2 p-3 text-[13px] whitespace-pre-wrap">
            {c.text}
          </pre>
        );
      }
      case "hr":
        return <hr key={i} className="my-6 border-border" />;
      case "html":
        // HTML vindo do texto não é interpretado: mostra só o texto, sem as tags.
        return (t as Tokens.HTML).text.replace(/<[^>]*>/g, "").trim() ? (
          <p key={i} className="my-3">
            {(t as Tokens.HTML).text.replace(/<[^>]*>/g, "")}
          </p>
        ) : null;
      case "text": {
        const tt = t as Tokens.Text;
        return <p key={i} className="my-3">{tt.tokens ? inline(tt.tokens, ctx) : textWithCitations(tt.text, i)}</p>;
      }
      default:
        return null;
    }
  });
}

/** Item de lista "apertado": texto direto, sem parágrafo; sublistas como blocos. */
function inlineOrBlocks(tokens: Token[], ctx: Ctx): ReactNode[] {
  return tokens.map((t, i) =>
    t.type === "text" ? (
      <Fragment key={i}>{(t as Tokens.Text).tokens ? inline((t as Tokens.Text).tokens, ctx) : textWithCitations((t as Tokens.Text).text, i)}</Fragment>
    ) : t.type === "checkbox" ? (
      <Fragment key={i}>{inline([t], ctx)}</Fragment>
    ) : (
      <Fragment key={i}>{blocks([t], ctx)}</Fragment>
    ),
  );
}

/** Conteúdo em Markdown. `idPrefix` identifica os subtítulos para o sumário. */
export const Markdown = memo(function Markdown({ source, idPrefix, className }: { source: string; idPrefix: string; className?: string }) {
  const nodes = useMemo(() => blocks(lex(source), { idPrefix, heading: 0 }), [source, idPrefix]);
  return <div className={cn("apostila-texto font-reading text-[16px] leading-[1.7] text-text", className)}>{nodes}</div>;
});

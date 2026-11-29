import type { ReactNode } from "react";
import { parseMarkdown, type Inline } from "../markdown";

function render(list: Inline[]): ReactNode[] {
  return list.map((n, i) =>
    n.t === "text" ? n.v
      : n.t === "code" ? <code key={i} className="rounded bg-sunken px-1 text-[.9em]">{n.v}</code>
      : n.t === "bold" ? <strong key={i}>{render(n.v)}</strong>
      : n.t === "italic" ? <em key={i}>{render(n.v)}</em>
      : <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand underline">{n.v}</a>);
}

/** Note text as elements only: no HTML is ever injected. */
export function Markdown({ source, className = "" }: { source: string; className?: string }) {
  return (
    <div dir="auto" className={`space-y-2 break-words text-sm ${className}`}>
      {parseMarkdown(source).map((b, i) => {
        if (b.t === "h") return <p key={i} className={`display font-extrabold ${b.level === 1 ? "text-lg" : b.level === 2 ? "text-base" : "text-sm"}`}>{render(b.v)}</p>;
        if (b.t === "p") return <p key={i}>{b.v.map((l, k) => <span key={k} className="block" dir="auto">{render(l)}</span>)}</p>;
        if (b.t === "quote") return <blockquote key={i} className="border-s-4 border-line ps-3 text-muted">{b.v.map((l, k) => <span key={k} className="block">{render(l)}</span>)}</blockquote>;
        const List = b.ordered ? "ol" : "ul";
        return (
          <List key={i} className={`space-y-0.5 ps-5 ${b.ordered ? "list-decimal" : "list-disc"}`}>
            {b.items.map((it, k) => <li key={k} dir="auto" className={it.checked === null ? "" : "list-none -ms-5"}>{it.checked !== null && <input type="checkbox" checked={it.checked} readOnly disabled className="me-2 align-middle" aria-label={it.checked ? "Done" : "To do"} />}{render(it.v)}</li>)}
          </List>
        );
      })}
    </div>
  );
}

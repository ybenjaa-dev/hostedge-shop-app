/**
 * A small markdown subset for lab notes, parsed into a tree that React renders as text and elements.
 * There is no HTML output anywhere, so raw HTML in a note stays visible text. Pure.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "bold"; v: Inline[] }
  | { t: "italic"; v: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; v: string };
export type Block =
  | { t: "h"; level: 1 | 2 | 3; v: Inline[] }
  | { t: "p"; v: Inline[][] }
  | { t: "quote"; v: Inline[][] }
  | { t: "list"; ordered: boolean; items: { checked: boolean | null; v: Inline[] }[] };

const TOKEN = /`([^`\n]+)`|\*\*([^\n]+?)\*\*|\*([^*\n]+)\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+)/;

export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  let rest = s;
  while (rest) {
    const m = TOKEN.exec(rest);
    if (!m) { out.push({ t: "text", v: rest }); break; }
    if (m.index) out.push({ t: "text", v: rest.slice(0, m.index) });
    if (m[1] !== undefined) out.push({ t: "code", v: m[1] });
    else if (m[2] !== undefined) out.push({ t: "bold", v: inline(m[2]) });
    else if (m[3] !== undefined) out.push({ t: "italic", v: inline(m[3]) });
    else if (m[4] !== undefined) out.push({ t: "link", href: m[5]!, v: m[4] });
    else out.push({ t: "link", href: m[6]!, v: m[6]! });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

export function parseMarkdown(src: string): Block[] {
  const out: Block[] = [];
  let last: Block | undefined;
  for (const line of src.replace(/\r\n?/g, "\n").split("\n")) {
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    const li = /^\s*(?:([-*+])|\d{1,3}[.)])\s+(.*)$/.exec(line);
    const q = /^>\s?(.*)$/.exec(line);
    if (!line.trim()) { last = undefined; continue; }
    if (h) { out.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, v: inline(h[2]!) }); last = undefined; }
    else if (li) {
      const ordered = !li[1];
      const box = /^\[( |x|X)\]\s+(.*)$/.exec(li[2]!);
      const item = { checked: box ? box[1] !== " " : null, v: inline(box ? box[2]! : li[2]!) };
      if (last?.t === "list" && last.ordered === ordered) last.items.push(item);
      else { last = { t: "list", ordered, items: [item] }; out.push(last); }
    } else {
      const type = q ? "quote" : "p";
      const v = inline(q ? q[1]! : line);
      if (last && (last.t === "p" || last.t === "quote") && last.t === type) last.v.push(v);
      else {
        const block: Block = { t: type, v: [v] };
        last = block;
        out.push(block);
      }
    }
  }
  return out;
}

/** First words of a note without the markdown signs, for cards and lists. */
export const plain = (src: string, max = 160) => {
  const s = src.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^[#>\s-]+|\*\*|`/gm, "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

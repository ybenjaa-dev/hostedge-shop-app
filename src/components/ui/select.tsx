"use client";
import { Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { emitValue, useFloating } from "./floating";

/**
 * The app's only select (native `<select>` is banned by lint). It takes the same `<option>`/`<optgroup>` children,
 * submits `name` with the surrounding form and reports changes as `e.target.value`, so it drops into server-action
 * and GET forms alike. `data-color` on an option gives it a coloured dot and tints the trigger.
 */
export type SelectEvent = { target: HTMLInputElement; currentTarget: HTMLInputElement };

type Opt = { value: string; label: ReactNode; text: string; disabled: boolean; color?: string; group?: string };
type OptProps = { value?: string | number; disabled?: boolean; children?: ReactNode; label?: string; "data-color"?: string };

const textOf = (n: ReactNode): string =>
  typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(textOf).join("") : isValidElement<{ children?: ReactNode }>(n) ? textOf(n.props.children) : "";

function collect(children: ReactNode, group?: string, out: Opt[] = []): Opt[] {
  Children.forEach(children, (c) => {
    if (!isValidElement<OptProps>(c)) return;
    if (c.type === Fragment) collect(c.props.children, group, out);
    else if (c.type === "optgroup") collect(c.props.children, c.props.label, out);
    else {
      const text = textOf(c.props.children);
      out.push({ value: String(c.props.value ?? text), label: c.props.children, text, disabled: !!c.props.disabled, color: c.props["data-color"], group });
    }
  });
  return out;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Classes that position the control in its parent go on the wrapper; looks (size, padding, colour) stay on the button. */
const LAYOUT = /^(?:[a-z0-9-]+:)*!?-?(?:w-|min-w-|max-w-|basis-|flex-(?:1|auto|none)$|grow|shrink|order-|col-|row-|m[trblxyse]?-|justify-self-|self-|hidden$|block$|inline-block$)/;

const tint = (color: string): CSSProperties => ({ backgroundColor: `color-mix(in srgb, ${color} 14%, var(--surface))`, borderColor: `color-mix(in srgb, ${color} 55%, var(--line))` });
const Dot = ({ color }: { color: string }) => <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;

type Props = {
  children?: ReactNode; value?: string | number; defaultValue?: string | number; onChange?: (e: SelectEvent) => void;
  name?: string; id?: string; form?: string; disabled?: boolean; required?: boolean; className?: string; title?: string; autoFocus?: boolean;
  dir?: string; lang?: string; searchable?: boolean;
  "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; "data-autofocus"?: boolean;
};

export function Select({ children, value, defaultValue, onChange, name, id, form, disabled, required, className = "field", title, autoFocus, dir, lang, searchable, ...aria }: Props) {
  const options = collect(children);
  const fallback = options.find((o) => !o.disabled)?.value ?? "";
  const known = (v: string) => options.some((o) => o.value === v);
  const initial = defaultValue !== undefined && known(String(defaultValue)) ? String(defaultValue) : fallback;
  const [inner, setInner] = useState(initial);
  const controlled = value !== undefined;
  // a saved form comes back with a new default: show it (the form reset alone still holds the old one)
  const [seen, setSeen] = useState(defaultValue);
  if (seen !== defaultValue) { setSeen(defaultValue); setInner(initial); }
  const current = controlled ? String(value) : known(inner) ? inner : fallback;
  const selected = options.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const uid = useId();
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const close = (refocus = true) => { setOpen(false); setQuery(""); if (refocus) button.current?.focus(); };
  const { root, pop } = useFloating(open, button, () => close(false));
  const withSearch = searchable ?? options.length > 10;
  const shown = query ? options.filter((o) => fold(o.text).includes(fold(query))) : options;

  // the form reads this input: keep it equal to what is shown, and follow form.reset()
  useEffect(() => { if (input.current && input.current.value !== current) input.current.value = current; }, [current]);
  const latest = useRef({ controlled, current });
  useLayoutEffect(() => { latest.current = { controlled, current }; });
  // React resets forms after a server action. Read the DOM's default once that is done: it is the newest one the server rendered.
  useEffect(() => {
    const el = input.current, f = el?.form;
    if (!el || !f) return;
    const reset = () => setTimeout(() => {
      if (latest.current.controlled) { el.value = latest.current.current; return; }
      el.value = el.defaultValue;
      setInner(el.defaultValue);
    }, 0);
    f.addEventListener("reset", reset);
    return () => f.removeEventListener("reset", reset);
  }, []);
  useEffect(() => { if (open) pop.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [open, active, pop]);

  const openList = () => {
    if (disabled) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setQuery("");
    setOpen(true);
  };
  const pick = (o: Opt | undefined) => {
    if (!o || o.disabled) return;
    close();
    if (o.value === current || !input.current) return;
    if (!controlled) setInner(o.value);
    const el = input.current;
    emitValue(el, o.value);
    onChange?.({ target: el, currentTarget: el });
  };
  const step = (from: number, d: 1 | -1) => {
    for (let i = from + d; i >= 0 && i < shown.length; i += d) if (!shown[i]!.disabled) return i;
    return from;
  };
  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openList(); }
      else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        openList();
        const i = options.findIndex((o) => fold(o.text).startsWith(fold(e.key)));
        if (i >= 0) setActive(i);
        typed.current = { text: e.key, at: Date.now() };
      }
      return;
    }
    const searching = withSearch && (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "Tab") close(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => step(i, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => step(i, -1)); }
    else if (e.key === "Home" && !searching) { e.preventDefault(); setActive(step(-1, 1)); }
    else if (e.key === "End" && !searching) { e.preventDefault(); setActive(step(shown.length, -1)); }
    else if (e.key === "Enter" || (e.key === " " && !searching)) { e.preventDefault(); pick(shown[active]); }
    else if (!searching && e.key.length === 1) {
      const now = Date.now();
      const text = now - typed.current.at > 700 ? e.key : typed.current.text + e.key;
      typed.current = { text, at: now };
      const i = shown.findIndex((o) => !o.disabled && fold(o.text).startsWith(fold(text)));
      if (i >= 0) setActive(i);
    }
  };

  const tokens = className.split(/\s+/).filter(Boolean);
  const outer = tokens.filter((t) => LAYOUT.test(t));
  const looks = tokens.filter((t) => !LAYOUT.test(t));
  if (!outer.some((t) => /(^|:)!?(w-|flex-|basis-)/.test(t))) outer.push("w-full");
  const listId = `${uid}-list`;

  // an auto-width control must not be squeezed below its label (table cells, toolbars)
  return (
    <span ref={root} className={`relative block text-start ${outer.some((t) => t.endsWith("w-auto")) ? "min-w-max max-w-full" : "min-w-0"} ${outer.join(" ")}`}>
      <input ref={input} type="text" tabIndex={-1} aria-hidden="true" name={name} form={form} required={required} disabled={disabled} defaultValue={initial}
        onFocus={() => button.current?.focus()} className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-px opacity-0" />
      <button ref={button} type="button" id={id} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !withSearch ? `${uid}-o${active}` : undefined} aria-required={required} disabled={disabled} title={title} autoFocus={autoFocus} dir={dir} lang={lang} {...aria}
        onClick={() => (open ? close() : openList())} onKeyDown={onKey}
        className={`${looks.join(" ")} !flex !w-full cursor-pointer items-center gap-2 text-start disabled:cursor-not-allowed`} style={selected?.color ? tint(selected.color) : undefined}>
        {selected?.color && <Dot color={selected.color} />}
        <span className={`min-w-0 flex-1 truncate ${current === "" ? "text-muted" : ""}`}>{selected?.label ?? " "}</span>
        <ChevronDown aria-hidden className={`size-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div ref={pop} popover="manual" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
          className="fixed inset-auto m-0 flex-col overflow-hidden whitespace-normal rounded-2xl border border-line bg-surface p-1 text-start text-sm font-medium normal-case tracking-normal text-ink shadow-2xl [&:popover-open]:flex">
          {withSearch && (
            <div className="flex items-center gap-2 border-b-2 border-line px-2 pb-1 focus-within:border-brand">
              <Search aria-hidden className="size-4 shrink-0 text-muted" />
              <input type="search" style={{ outline: "none", boxShadow: "none" }} autoFocus value={query} onChange={(e) => { e.stopPropagation(); setQuery(e.target.value); setActive(0); }} onInput={(e) => e.stopPropagation()} onKeyDown={onKey}
                aria-label="Search options" aria-controls={listId} aria-activedescendant={`${uid}-o${active}`} placeholder="Search…" className="min-h-9 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm" />
            </div>
          )}
          <ul id={listId} role="listbox" tabIndex={-1} aria-label={aria["aria-label"] ?? title ?? "Options"} onKeyDown={onKey} ref={(el) => { if (el && !withSearch && !el.contains(document.activeElement)) requestAnimationFrame(() => el.focus({ preventScroll: true })); }}
            style={{ outline: "none" }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {shown.map((o, i) => (
              <Fragment key={`${o.group ?? ""}:${o.value}`}>
                {o.group && o.group !== shown[i - 1]?.group && <li role="presentation" className="px-2.5 pb-1 pt-2 text-xs font-extrabold uppercase tracking-wide text-muted">{o.group}</li>}
                <li id={`${uid}-o${i}`} data-i={i} role="option" aria-selected={o.value === current} aria-disabled={o.disabled || undefined}
                  onPointerMove={() => { if (!o.disabled && active !== i) setActive(i); }} onClick={() => pick(o)}
                  className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 ${i === active ? "bg-sunken" : ""} ${o.value === current ? "font-bold" : ""} ${o.disabled ? "cursor-not-allowed opacity-40" : ""}`}>
                  {o.color && <Dot color={o.color} />}
                  <span className="min-w-0 flex-1 break-words">{o.label}</span>
                  {o.value === current && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                </li>
              </Fragment>
            ))}
            {!shown.length && <li role="presentation" className="px-2.5 py-3 text-muted">No match</li>}
          </ul>
        </div>
      )}
    </span>
  );
}

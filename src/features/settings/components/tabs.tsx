import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Server-rendered tab links — one look for every tab row in the admin (no inner scrollbars; scrolls sideways quietly on phones). */
export function Tabs({ base, param = "tab", current, items, label = "Sections" }: { base: string; param?: string; current: string; items: { id: string; label: ReactNode; href?: string }[]; label?: string }) {
  return (
    <nav className="tabnav no-scrollbar" aria-label={label}>
      {items.map((t) => (
        <Link key={t.id} href={t.href ?? `${base}?${param}=${t.id}`} scroll={false} aria-current={current === t.id ? "page" : undefined}>{t.label}</Link>
      ))}
    </nav>
  );
}

export type SettingsTabItem = { id: string; label: string; short?: string; icon: LucideIcon };
/** Settings navigation: an icon grid that wraps onto rows (3 → 5 → 9 columns) instead of scrolling sideways. */
export function SettingsNav({ current, items }: { current: string; items: SettingsTabItem[] }) {
  return (
    <nav aria-label="Settings sections" className="mb-6 grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-sunken p-1.5 sm:grid-cols-5 lg:grid-cols-9">
      {items.map(({ id, label, short, icon: Icon }) => (
        <Link key={id} href={`/admin/settings?tab=${id}`} scroll={false} aria-current={current === id ? "page" : undefined} title={label}
          className={`flex min-h-[3.75rem] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-bold leading-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${current === id ? "bg-surface text-brand shadow-sm ring-1 ring-line" : "text-muted hover:bg-surface/70 hover:text-ink"}`}>
          <Icon className="size-[18px]" aria-hidden /><span>{short ?? label}</span>
        </Link>
      ))}
    </nav>
  );
}

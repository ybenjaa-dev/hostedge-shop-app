"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as Icons from "lucide-react";
import { NAV, type NavItem } from "../nav";
import { can, ROLE_INFO, type Role } from "@/lib/permissions";
import { ThemeToggle } from "@/components/theme-toggle";
import { OrderNotifier } from "./order-notifier";
import { Avatar } from "@/components/avatar";
import { CommandPalette } from "./command-palette";
import { Breadcrumbs, QuickCreate } from "./topbar";
import "./admin.css";

const BELL_PERMS = ["orders.view", "abandoned.view", "products.view", "reviews.moderate"] as const;
type Ic = React.ComponentType<{ className?: string }>;
const icon = (n: string) => ((Icons as unknown as Record<string, Ic>)[n] ?? Icons.Circle);

/** Whether this viewer keeps the sidebar as icons only. A per-browser convenience, so storage failures just mean "expanded". */
const SIDEBAR_KEY = "admin-sidebar";
const listeners = new Set<() => void>();
let memory: boolean | null = null;
const readCollapsed = () => { if (memory === null) { try { memory = localStorage.getItem(SIDEBAR_KEY) === "mini"; } catch { memory = false; } } return memory; };
const setCollapsed = (v: boolean) => { memory = v; try { localStorage.setItem(SIDEBAR_KEY, v ? "mini" : "full"); } catch { /* private window */ } listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function AdminChrome({ role, userName, email, avatar, storeName, logout, children }: { role: Role; userName: string; email: string; avatar: string | null; storeName: string; logout: () => Promise<void>; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [pending, setPending] = useState(0);
  const mini = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", key); };
  }, [open]);
  const items = NAV.filter((n) => (n.owner ? role === "owner" : can(role, n.perm)));
  const groups = [...new Set(items.map((i) => i.group))];
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCmd(true); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const active = (n: NavItem) => (n.href === "/admin" ? path === "/admin" : path.startsWith(n.href));

  const nav = (icons: boolean) => (
    <nav className={`flex-1 overflow-y-auto overflow-x-hidden py-3 ${icons ? "space-y-2 px-2" : "space-y-4 px-3 lg:space-y-3 lg:py-2"}`} aria-label="Admin">
      {groups.map((g, gi) => (
        <div key={g}>
          {icons ? gi > 0 && <div className="mx-2 mb-2 border-t border-line" /> : <p className="mb-0.5 px-2.5 text-[10px] font-extrabold uppercase tracking-widest text-muted">{g}</p>}
          <div className="space-y-0.5 lg:space-y-0">
            {items.filter((i) => i.group === g).map((n) => {
              const I = icon(n.icon);
              const badge = n.href === "/admin/orders" && pending > 0;
              return (
                <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} title={icons ? n.label : undefined} aria-label={icons ? n.label : undefined}
                  className={`relative flex min-h-10 items-center gap-2.5 rounded-lg text-sm font-semibold transition lg:min-h-7 ${icons ? "justify-center px-0" : "px-2.5 py-2 lg:py-0.5"} ${active(n) ? "bg-brand text-brand-ink shadow-sm" : "text-ink/80 hover:bg-sunken hover:text-ink"}`}>
                  <I className="size-[1.15rem] shrink-0" />
                  {!icons && <span className="truncate">{n.label}</span>}
                  {badge && <span className={`num rounded-full text-[11px] font-extrabold leading-none ${icons ? "absolute end-1 top-1 px-1 py-0.5" : "ms-auto px-1.5 py-0.5"} ${active(n) ? "bg-brand-ink/20" : "bg-brand text-brand-ink"}`}>{pending}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className={`min-h-dvh bg-sunken/50 lg:grid ${mini ? "lg:grid-cols-[3.5rem_minmax(0,1fr)]" : "lg:grid-cols-[14.5rem_minmax(0,1fr)]"}`}>
      <aside className="sticky top-0 hidden h-dvh min-w-0 flex-col border-e border-line bg-surface lg:flex">
        <Link href="/admin" title={storeName} className={`display flex h-12 shrink-0 items-center border-b border-line text-base font-extrabold ${mini ? "justify-center" : "px-4"}`}>
          {mini ? <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-brand text-brand-ink">{storeName.trim().charAt(0).toUpperCase()}</span> : <span className="truncate">{storeName}</span>}
          {mini && <span className="sr-only">{storeName}</span>}
        </Link>
        {nav(mini)}
        <button type="button" onClick={() => setCollapsed(!mini)} aria-pressed={mini} title={mini ? "Expand menu" : "Collapse menu"}
          className={`flex min-h-11 shrink-0 items-center gap-3 border-t border-line text-sm font-semibold text-muted transition hover:bg-sunken hover:text-ink ${mini ? "justify-center" : "px-6"}`}>
          {mini ? <Icons.PanelLeftOpen className="size-[1.15rem] rtl:rotate-180" aria-hidden /> : <Icons.PanelLeftClose className="size-[1.15rem] rtl:rotate-180" aria-hidden />}
          <span className={mini ? "sr-only" : ""}>{mini ? "Expand menu" : "Collapse menu"}</span>
        </button>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-[min(18rem,85vw)] animate-fade flex-col bg-surface shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-5"><span className="display truncate text-lg font-extrabold">{storeName}</span><button ref={closeRef} className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Close menu"><Icons.X className="size-5" /></button></div>
            {nav(false)}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line px-3 py-2"><Link href="/" target="_blank" className="flex min-h-10 items-center gap-3 px-3 text-sm font-semibold"><Icons.ExternalLink className="size-4" />View store</Link><ThemeToggle admin /></div>
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/90 px-3 backdrop-blur lg:h-12 sm:px-4">
          <button className="btn btn-ghost btn-sm lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Icons.Menu className="size-5" /></button>
          <Breadcrumbs items={items} />
          <div className="ms-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button onClick={() => setCmd(true)} aria-label="Search" className="btn btn-outline btn-sm gap-2 font-normal text-muted xl:w-72 xl:justify-start"><Icons.Search className="size-4" /><span className="hidden xl:inline">Search…</span><kbd className="ms-auto hidden rounded border border-line px-1.5 text-[11px] xl:block">Ctrl K</kbd></button>
            <QuickCreate role={role} />
            <Link href="/" target="_blank" className="btn btn-ghost btn-sm hidden xl:inline-flex"><Icons.ExternalLink className="size-4" />View store</Link>
            {BELL_PERMS.some((p) => can(role, p)) && <OrderNotifier onPending={setPending} userKey={email} canOrders={can(role, "orders.view")} />}
            <span className="hidden sm:inline-flex"><ThemeToggle admin /></span>
            <ProfileMenu userName={userName} email={email} avatar={avatar} role={role} logout={logout} />
          </div>
        </header>
        <main data-admin className="w-full min-w-0 p-3 sm:p-4">{children}</main>
      </div>
      {cmd && <CommandPalette items={items} role={role} onClose={() => setCmd(false)} />}
    </div>
  );
}

function ProfileMenu({ userName, email, avatar, role, logout }: { userName: string; email: string; avatar: string | null; role: Role; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    // any press, tap or focus outside the menu closes it (capture phase, so nothing on the page can swallow the event)
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const evs = ["pointerdown", "mousedown", "touchstart", "focusin"] as const;
    evs.forEach((n) => document.addEventListener(n, away, true));
    document.addEventListener("keydown", key);
    window.addEventListener("blur", () => setOpen(false), { once: true });
    return () => { evs.forEach((n) => document.removeEventListener(n, away, true)); document.removeEventListener("keydown", key); };
  }, [open]);
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sunken";
  return (
    <div ref={ref} className="relative">
      <button type="button" className="btn btn-ghost btn-sm gap-2" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Avatar name={userName} src={avatar} size="sm" /><span className="hidden max-w-32 truncate 2xl:inline">{userName}</span>
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-50 mt-1 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <Avatar name={userName} src={avatar} size="md" />
            <div className="min-w-0"><p className="truncate text-sm font-bold">{userName}</p><p className="truncate text-xs text-muted" dir="ltr">{email}</p><p className="text-xs font-semibold" style={{ color: ROLE_INFO[role]?.color }}>{ROLE_INFO[role]?.label ?? role}</p></div>
          </div>
          <div className="my-1 border-t border-line" />
          <Link role="menuitem" href="/admin/team/account" onClick={() => setOpen(false)} className={item}><Icons.UserRound className="size-4" aria-hidden />My profile</Link>
          <Link role="menuitem" href="/admin/team/account?tab=password" onClick={() => setOpen(false)} className={item}><Icons.KeyRound className="size-4" aria-hidden />Change password</Link>
          <form action={logout}><button role="menuitem" className={item}><Icons.LogOut className="size-4" aria-hidden />Sign out</button></form>
        </div>
      )}
    </div>
  );
}

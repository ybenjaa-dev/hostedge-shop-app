"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, FileText, FlaskConical, Package, Plus, Upload } from "lucide-react";
import type { NavItem } from "../nav";
import { can, type Perm, type Role } from "@/lib/permissions";

const LEAF: Record<string, string> = { new: "New", import: "Import", convert: "Convert to order", account: "My profile" };

/** Where you are: the section from the menu, then the page inside it. Phones show only the section name. */
export function Breadcrumbs({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const section = [...items].sort((a, b) => b.href.length - a.href.length).find((n) => (n.href === "/admin" ? path === "/admin" : path === n.href || path.startsWith(`${n.href}/`)));
  if (!section) return <span className="w-0 min-w-0 flex-1 truncate text-sm font-bold">{path.startsWith("/admin/team/account") ? "My profile" : "Admin"}</span>;
  const rest = path.slice(section.href.length).split("/").filter(Boolean);
  const leaf = rest.length ? LEAF[rest[rest.length - 1]!] ?? "Details" : "";
  return (
    <nav aria-label="Breadcrumb" className="w-0 min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        <li className="hidden shrink-0 text-muted xl:block">{section.group}</li>
        <li aria-hidden className="hidden text-muted xl:block"><ChevronRight className="size-3.5 rtl:rotate-180" /></li>
        <li className="min-w-0 truncate font-bold">{leaf ? <Link href={section.href} className="hover:underline">{section.label}</Link> : <span aria-current="page">{section.label}</span>}</li>
        {leaf && <><li aria-hidden className="hidden text-muted sm:block"><ChevronRight className="size-3.5 rtl:rotate-180" /></li><li aria-current="page" className="hidden shrink-0 text-muted sm:block">{leaf}</li></>}
      </ol>
    </nav>
  );
}

const CREATE: { href: string; label: string; perm: Perm; icon: typeof Plus }[] = [
  { href: "/admin/products/new", label: "Product", perm: "products.edit", icon: Package },
  { href: "/admin/products/import", label: "Import products (CSV)", perm: "products.edit", icon: Upload },
  { href: "/admin/lab?new=1", label: "Product Lab idea", perm: "lab.edit", icon: FlaskConical },
  { href: "/admin/pages/new", label: "Page", perm: "pages.edit", icon: FileText },
];

export function QuickCreate({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = CREATE.filter((c) => can(role, c.perm));
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!list.length) return null;
  return (
    <div ref={box} className="relative">
      <button type="button" className="btn btn-primary btn-sm" aria-haspopup="menu" aria-expanded={open} aria-label="Create" onClick={() => setOpen((o) => !o)}><Plus className="size-4" aria-hidden /><span className="hidden md:inline">Create</span></button>
      {open && (
        <div role="menu" className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-line bg-surface p-1.5 shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-1 sm:w-60">
          {list.map(({ href, label, icon: I }) => <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold hover:bg-sunken"><I className="size-4" aria-hidden />{label}</Link>)}
        </div>
      )}
    </div>
  );
}

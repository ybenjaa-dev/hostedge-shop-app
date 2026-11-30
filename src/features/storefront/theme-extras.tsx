import Link from "next/link";
import { tr, type Lang } from "@/lib/i18n-core";
import type { Settings } from "@/lib/settings";
import { footerCss, headerCss } from "./owner-settings";

export function HeaderToggles({ header, footer }: { header: Settings["header"]; footer: Settings["footer"] }) {
  const css = headerCss(header) + footerCss(footer);
  return css ? <style>{css}</style> : null;
}

/** The owner's extra footer links and copyright line, under a theme's own footer. Renders nothing when unused. */
export function FooterExtras({ s, lang }: { s: Settings; lang: Lang }) {
  const links = s.footer.links.filter((l) => l.href && tr(l.label, lang));
  const copyright = tr(s.footer.copyright, lang);
  if (!links.length && !copyright) return null;
  return (
    <div className="border-t border-line bg-bg px-4 py-4 text-center text-sm text-muted">
      {links.length > 0 && (
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          {links.map((l, i) => <li key={i}><Link href={l.href} className="inline-block py-2 font-semibold hover:underline">{tr(l.label, lang)}</Link></li>)}
        </ul>
      )}
      {copyright && <p className="mt-1">{copyright}</p>}
    </div>
  );
}

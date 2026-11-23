import Link from "next/link";
import { Instagram, Facebook, Youtube, XIcon as Twitter } from "./social-icons";
import { MessageCircle, Phone, Mail, MapPin, Clock, Music2, Ghost, ArrowUp } from "lucide-react";
import type { Settings } from "@/lib/settings";
import { tr, type Lang } from "@/lib/i18n-core";
import type { TFn } from "@/lib/dict";
import { whatsappLink, formatPhoneIntl } from "@/lib/phone";
import { fileUrl } from "@/lib/storage";

export function SiteFooter({ s, lang, t, pages, categories }: { s: Settings; lang: Lang; t: TFn; pages: { slug: string; title: string }[]; categories?: { slug: string; name: string }[] }) {
  const so = s.social;
  const socials = [
    [so.instagram, Instagram, "Instagram"], [so.facebook, Facebook, "Facebook"], [so.tiktok, Music2, "TikTok"], [so.snapchat, Ghost, "Snapchat"],
    [so.youtube, Youtube, "YouTube"], [so.x, Twitter, "X"], [so.whatsappChannel, MessageCircle, "WhatsApp channel"],
  ] as const;
  const logo = fileUrl(s.branding.logo);
  const a = "text-white/75 hover:text-white hover:underline";
  const f = s.footer;
  const links = f.links.filter((l) => l.href && tr(l.label, lang));
  const cols = [f.showCategories, f.showPages, f.showContact].filter(Boolean).length;
  const h = "mb-3 text-sm font-extrabold uppercase tracking-wider text-white";
  return (
    <footer className="mt-10 bg-secondary text-white">
      {f.showBackToTop && <a href="#main" className="block bg-white/10 py-2.5 text-center text-sm font-bold hover:bg-white/20"><ArrowUp className="me-1.5 inline size-4" aria-hidden />{t("common.skip")}</a>}
      <div className={`mx-auto grid max-w-[84rem] gap-8 px-4 py-10 sm:grid-cols-2 ${cols >= 3 ? "lg:grid-cols-4" : cols === 2 ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        <div>
          <p className="text-2xl font-extrabold">{logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt={s.store.name} className="brand-logo h-9 w-auto brightness-0 invert" /> : s.store.name}</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">{tr(s.footer.text, lang) || tr(s.store.tagline, lang)}</p>
          {f.showSocial && <div className="mt-4 flex flex-wrap gap-2">
            {socials.filter(([u]) => u).map(([u, Icon, label]) => (
              <a key={label} href={u} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid size-9 place-items-center border border-white/30 hover:bg-white hover:text-secondary"><Icon className="size-4" /></a>
            ))}
          </div>}
        </div>
        {f.showCategories && <div>
          <h2 className={h}>{tr(f.categoriesTitle, lang) || t("shop.category")}</h2>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop" className={a}>{t("nav.shop")}</Link></li>
            {(categories ?? []).map((c) => <li key={c.slug}><Link href={`/category/${c.slug}`} className={a}>{tr(c.name, lang)}</Link></li>)}
          </ul>
        </div>}
        {f.showPages && <div>
          <h2 className={h}>{tr(f.pagesTitle, lang) || t("footer.pages")}</h2>
          <ul className="space-y-2 text-sm">
            {pages.map((p) => (<li key={p.slug}><Link href={`/page/${p.slug}`} className={a}>{tr(p.title, lang)}</Link></li>))}
            {links.map((l, i) => <li key={i}><Link href={l.href} className={a}>{tr(l.label, lang)}</Link></li>)}
            <li><Link href="/track" className={a}>{t("nav.track")}</Link></li>
          </ul>
        </div>}
        {f.showContact && <div>
          <h2 className={h}>{tr(f.contactTitle, lang) || t("footer.contact")}</h2>
          <ul className="space-y-2.5 text-sm text-white/80">
            {s.store.phones.filter(Boolean).map((p) => (<li key={p} className="flex items-center gap-2"><Phone className="size-4 shrink-0" /><a href={`tel:+${p.replace(/\D/g, "")}`} dir="ltr" className={a}>{formatPhoneIntl(p.replace(/\D/g, ""))}</a></li>))}
            {s.store.whatsapp && (<li className="flex items-center gap-2"><MessageCircle className="size-4 shrink-0" /><a href={whatsappLink(s.store.whatsapp)} target="_blank" rel="noopener noreferrer" className={a}>{t("common.whatsapp")}</a></li>)}
            {s.store.email && (<li className="flex items-center gap-2"><Mail className="size-4 shrink-0" /><a href={`mailto:${s.store.email}`} className={a}>{s.store.email}</a></li>)}
            {tr(s.store.address, lang) && (<li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0" />{tr(s.store.address, lang)}</li>)}
            {tr(s.store.hours, lang) && (<li className="flex items-start gap-2"><Clock className="mt-0.5 size-4 shrink-0" />{tr(s.store.hours, lang)}</li>)}
          </ul>
        </div>}
      </div>
      <div className="border-t border-white/15 py-4 pb-24 text-center text-xs text-white/60 md:pb-4">{tr(f.copyright, lang) || `© ${new Date().getFullYear()} ${s.store.name}. ${t("footer.rights")}`}</div>
    </footer>
  );
}

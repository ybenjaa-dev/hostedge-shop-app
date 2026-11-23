import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSessionUser, hasAnyUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fileUrl } from "@/lib/storage";
import { LoginForm } from "./login-form";

export const metadata = { title: "Admin sign in", robots: { index: false } };

export default async function LoginPage() {
  if (!(await hasAnyUser())) redirect("/setup");
  if (await getSessionUser()) redirect("/admin");
  const s = await getSettings();
  const logo = fileUrl(s.branding.logo);
  return (
    <main className="grid min-h-dvh place-items-center bg-sunken px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          {logo /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={logo} alt={s.store.name} className="brand-logo h-12 w-auto max-w-56 object-contain" /> : <span className="display text-3xl font-extrabold text-brand">{s.store.name}</span>}
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Admin</p>
        </div>
        <div className="card p-7 shadow-xl">
          <h1 className="display text-2xl font-extrabold">Welcome back</h1>
          <p className="mb-6 mt-1 text-sm text-muted">Sign in to manage {s.store.name}.</p>
          <LoginForm />
        </div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-3.5" aria-hidden />Forgot your password? Ask the store owner to reset it from Team.</p>
      </div>
    </main>
  );
}

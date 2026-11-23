"use client";
import { useActionState, useState } from "react";
import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { loginAction } from "@/features/admin/auth-actions";
import type { ActionState } from "@/features/admin/run";
import { SubmitButton } from "@/components/ui/submit";

export function LoginForm() {
  const [state, action] = useActionState<ActionState, FormData>(loginAction, undefined);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const err = state?.error;
  return (
    <form action={action} className="space-y-4" noValidate={false}>
      {err && <p id="login-err" role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{err}</p>}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="email" name="email" type="email" required autoFocus autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} aria-invalid={!!err} aria-describedby={err ? "login-err" : undefined} className="field !ps-10" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" aria-invalid={!!err} aria-describedby={err ? "login-err" : undefined} className="field !ps-10 !pe-11"
            onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))} onBlur={() => setCaps(false)} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
            {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
        {caps && <p className="mt-1.5 text-xs font-semibold text-amber-600" role="status">Caps Lock is on</p>}
      </div>
      <SubmitButton className="btn btn-primary w-full" pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

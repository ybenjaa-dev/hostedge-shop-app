"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Badge, Empty, Panel } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { CopyButton } from "@/features/admin/components/copy-button";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import { createTokenAction, revokeTokenAction } from "../actions";
import { SCOPES, SCOPE_INFO } from "../scopes";
import type { ApiTokenInfo } from "../tokens";
import { Select } from "@/components/ui/select";

const day = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "—");

function Snippet({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex items-start gap-2 rounded-xl border border-line bg-sunken p-2.5">
        <pre dir="ltr" className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all text-xs">{text}</pre>
        <CopyButton value={text} label={`Copy ${label}`} />
      </div>
    </div>
  );
}

export function TokenManager({ url, tokens, now }: { url: string; tokens: ApiTokenInfo[]; now: number }) {
  const [secret, setSecret] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const shown = secret || "YOUR_TOKEN";
  return (
    <>
      <Panel title="New access token">
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget, f = new FormData(form);
          start(async () => {
            const days = String(f.get("days"));
            const r = await createTokenAction({ name: String(f.get("name") ?? ""), scopes: f.getAll("scopes").map(String), days: days ? Number(days) : null });
            if (!r?.fields?.token) { toast("error", r?.error ?? "Could not create the token"); return; }
            setSecret(r.fields.token);
            form.reset();
            router.refresh();
          });
        }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="t-name">Name</label><input id="t-name" name="name" required minLength={2} maxLength={60} className="field" placeholder="Claude on my laptop" /></div>
            <div><label className="label" htmlFor="t-days">Expires</label><Select id="t-days" name="days" className="field" defaultValue="90"><option value="7">In 7 days</option><option value="30">In 30 days</option><option value="90">In 90 days</option><option value="365">In 1 year</option><option value="">Never</option></Select></div>
          </div>
          <fieldset className="grid gap-2 md:grid-cols-3">
            <legend className="label">What it may do</legend>
            {SCOPES.map((s) => (
              <label key={s} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
                <input type="checkbox" name="scopes" value={s} defaultChecked={s === "read"} className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
                <span><b className="block capitalize">{s}</b><span className="text-xs text-muted">{SCOPE_INFO[s]}</span></span>
              </label>
            ))}
          </fieldset>
          <button className="btn btn-primary" disabled={pending}><KeyRound className="size-4" aria-hidden />{pending ? "Creating…" : "Create token"}</button>
        </form>
        {secret && (
          <div role="status" className="mt-4 rounded-2xl border border-ok bg-ok/10 p-4">
            <p className="font-extrabold">Copy this token now. It will not be shown again.</p>
            <div className="mt-2 flex items-center gap-2"><code dir="ltr" className="min-w-0 flex-1 break-all text-sm">{secret}</code><CopyButton value={secret} label="Copy token" /></div>
            <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setSecret("")}>I saved it, hide</button>
          </div>
        )}
      </Panel>
      <Panel title="Connect">
        <div className="space-y-3">
          <Snippet label="Server address" text={url} />
          <Snippet label="Claude Code" text={`claude mcp add --transport http store ${url} --header "Authorization: Bearer ${shown}"`} />
          <Snippet label="Other MCP clients (JSON)" text={JSON.stringify({ mcpServers: { store: { type: "http", url, headers: { Authorization: `Bearer ${shown}` } } } }, null, 2)} />
        </div>
      </Panel>
      {!tokens.length ? <Empty title="No tokens yet" hint="Create one to connect an agent." /> : (
        <DataTable minWidth="44rem" caption="Access tokens" head={["Name", "Scopes", "Created", "Last used", "Expires", "State", ""]}>
          {tokens.map((t) => {
            const state = t.revokedAt ? "Revoked" : t.expiresAt && t.expiresAt <= now ? "Expired" : "Active";
            return (
              <tr key={t.id}>
                <td><b>{t.name}</b><span className="num block text-xs text-muted">…{t.hint}</span></td>
                <td className="text-sm">{t.scopes.split(",").join(", ")}</td>
                <td className="num">{day(t.createdAt)}</td><td className="num">{day(t.lastUsedAt)}</td><td className="num">{t.expiresAt ? day(t.expiresAt) : "Never"}</td>
                <td><Badge color={state === "Active" ? "#16a34a" : "#64748b"}>{state}</Badge></td>
                <td>{state === "Active" && <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={pending} onClick={async () => {
                  if (!(await confirm({ message: `Revoke “${t.name}”? Agents using it stop working immediately.`, confirmLabel: "Revoke", danger: true }))) return;
                  start(async () => { const r = await revokeTokenAction(t.id); toast(r?.error ? "error" : "success", r?.error ?? "Token revoked"); router.refresh(); });
                }}>Revoke</button>}</td>
              </tr>
            );
          })}
        </DataTable>
      )}
    </>
  );
}

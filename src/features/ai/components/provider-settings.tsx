"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Badge, Panel } from "@/features/admin/components/ui";
import { Select } from "@/components/ui/select";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/features/admin/run";
import { aiModelsAction, removeAiKeyAction, saveAiKeyAction, setAiModelAction, testAiKeyAction } from "../actions";
import type { AiStatus } from "../config";
import { PROVIDER_META, PROVIDERS, type Model, type ProviderId } from "../providers";

function useAct() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const act = (fn: () => Promise<ActionState>, ok?: () => void) => start(async () => {
    const r = await fn();
    if (!r || r.error) { toast("error", r?.error ?? "Something went wrong"); return; }
    toast("success", r.message ?? "Saved");
    ok?.();
    router.refresh();
  });
  return { pending, act };
}

function KeyCard({ id, connected, last4 }: { id: ProviderId; connected: boolean; last4: string }) {
  const [key, setKey] = useState("");
  const { pending, act } = useAct();
  const confirm = useConfirm();
  const meta = PROVIDER_META[id];
  return (
    <Panel title={meta.label} actions={connected ? <Badge color="#16a34a">Connected ····{last4}</Badge> : <Badge>Not connected</Badge>}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => saveAiKeyAction({ provider: id, key }), () => setKey("")); }}>
        <div>
          <label className="label" htmlFor={`key-${id}`}>{connected ? "Replace the API key" : "API key"}</label>
          <input id={`key-${id}`} type="password" autoComplete="off" spellCheck={false} dir="ltr" className="field" placeholder={meta.keyHint} value={key} onChange={(e) => setKey(e.target.value)} />
          <p className="mt-1 text-xs text-muted">Create one at <a className="font-semibold text-brand underline" href={meta.keysUrl} target="_blank" rel="noreferrer">{new URL(meta.keysUrl).host}</a>. It is checked, encrypted and never shown again.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary btn-sm" disabled={pending || !key.trim()}>{pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />}Save key</button>
          {connected && <button type="button" className="btn btn-outline btn-sm" disabled={pending} onClick={() => act(() => testAiKeyAction(id))}><ShieldCheck className="size-4" aria-hidden />Test connection</button>}
          {connected && <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={pending} onClick={async () => { if (await confirm(`Remove the ${meta.label} key?`)) act(() => removeAiKeyAction(id)); }}>Remove</button>}
        </div>
      </form>
    </Panel>
  );
}

function ModelPicker({ status }: { status: AiStatus }) {
  const connected = PROVIDERS.filter((p) => status.providers[p].connected);
  const [provider, setProvider] = useState<ProviderId>(status.provider ?? connected[0]!);
  const [model, setModel] = useState(status.model);
  const [list, setList] = useState<{ provider: ProviderId; models: Model[]; error?: string } | null>(null);
  const { pending, act } = useAct();
  const active = connected.includes(provider) ? provider : connected[0]!;
  useEffect(() => {
    let live = true;
    void aiModelsAction(active).then((r) => {
      if (!live) return;
      setList({ provider: active, models: r?.fields?.models ? (JSON.parse(r.fields.models) as Model[]) : [], error: r?.error });
    });
    return () => { live = false; };
  }, [active]);
  const models = list?.provider === active ? list.models : null;
  const fallback = models?.find((m) => m.id === "claude-opus-5-5")?.id ?? models?.[0]?.id ?? "";
  const chosen = models?.some((m) => m.id === model) ? model : status.provider === active && models?.some((m) => m.id === status.model) ? status.model : fallback;
  return (
    <Panel title="Default model" actions={status.ready ? <Badge color="#16a34a">In use: {status.model}</Badge> : <Badge color="#d97706">Choose a model</Badge>}>
      <div className="grid gap-4 md:grid-cols-2">
        <div><span className="label">Provider</span>
          <Select aria-label="Provider" value={active} onChange={(e) => { setProvider(e.target.value as ProviderId); setModel(""); }}>{connected.map((p) => <option key={p} value={p}>{PROVIDER_META[p].label}</option>)}</Select>
        </div>
        <div><span className="label">Model</span>
          {models === null ? <p className="field flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" aria-hidden />Loading models…</p>
            : <Select aria-label="Model" searchable value={chosen} onChange={(e) => setModel(e.target.value)}>{models.map((m) => <option key={m.id} value={m.id}>{m.name === m.id ? m.id : `${m.name} (${m.id})`}</option>)}</Select>}
        </div>
      </div>
      {list?.provider === active && list.error && <p className="err mt-2">{list.error}</p>}
      <button type="button" className="btn btn-primary btn-sm mt-4" disabled={pending || !chosen} onClick={() => act(() => setAiModelAction({ provider: active, model: chosen }))}>Use this model</button>
      <p className="mt-2 text-xs text-muted">Usage is billed by the provider to your own key.</p>
    </Panel>
  );
}

export function ProviderSettings({ status }: { status: AiStatus }) {
  const any = PROVIDERS.some((p) => status.providers[p].connected);
  return (
    <div className="space-y-5">
      {any && <ModelPicker status={status} />}
      <div className="grid gap-5 xl:grid-cols-3">{PROVIDERS.map((p) => <KeyCard key={p} id={p} {...status.providers[p]} />)}</div>
    </div>
  );
}

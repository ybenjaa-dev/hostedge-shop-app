import Link from "next/link";
import { asc, desc, max } from "drizzle-orm";
import { KeyRound, Check, Minus } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Avatar } from "@/components/avatar";
import { Badge, Empty, PageHeader, Panel, Stat } from "@/features/admin/components/ui";
import { DataTable, Td } from "@/features/settings/components/table";
import { nowMs } from "@/features/settings/lib";
import { ActionButton } from "@/features/settings/components/action-button";
import { InviteModal } from "@/features/team/components/invite-modal";
import { revokeInvite, setUserActive } from "@/features/team/actions";
import { RoleSelect } from "@/features/team/components/role-select";
import { ROLES, ROLE_INFO, can, type Perm } from "@/lib/permissions";

const ago = (ms: number, now: number) => { const m = Math.max(0, Math.round((now - ms) / 60000)); if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; const d = Math.round(h / 24); return d < 30 ? `${d} d ago` : new Date(ms).toLocaleDateString("en-GB", { dateStyle: "medium" }); };

export const metadata = { title: "Team" };
const MATRIX: { group: string; rows: [string, Perm][] }[] = [
  { group: "Sales", rows: [["See orders", "orders.view"], ["Confirm / cancel orders (phone call)", "orders.confirm"], ["Pack & ship, carriers, tracking", "orders.fulfil"], ["Export orders (CSV)", "orders.export"], ["Add internal notes", "orders.note"], ["COD cash & remittances", "cash.manage"], ["Abandoned checkouts", "abandoned.view"]] },
  { group: "Customers", rows: [["See customers", "customers.view"], ["Block customers", "customers.block"], ["Visitors", "visitors.view"], ["Send push notifications", "push.send"]] },
  { group: "Catalog", rows: [["See products", "products.view"], ["Edit products", "products.edit"], ["Media library", "media.manage"], ["Categories", "categories.manage"], ["Coupons", "coupons.manage"], ["Moderate reviews", "reviews.moderate"], ["See Product Lab", "lab.view"], ["Edit Product Lab", "lab.edit"]] },
  { group: "Store", rows: [["Appearance", "appearance.edit"], ["Pages", "pages.edit"], ["Shipping & carriers", "shipping.manage"]] },
  { group: "Insight", rows: [["Dashboard & reports", "dashboard.view"], ["Team performance", "performance.view"], ["Activity log", "activity.view"]] },
];

export default async function TeamPage() {
  const me = await requireOwner();
  const db = getDb();
  const [users, invites, seen] = await Promise.all([
    db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role, active: schema.users.active, avatar: schema.users.avatar, jobTitle: schema.users.jobTitle, createdAt: schema.users.createdAt }).from(schema.users).orderBy(asc(schema.users.createdAt)),
    db.select({ id: schema.invites.id, email: schema.invites.email, role: schema.invites.role, expiresAt: schema.invites.expiresAt }).from(schema.invites).orderBy(desc(schema.invites.createdAt)),
    db.select({ userId: schema.sessions.userId, at: max(schema.sessions.createdAt) }).from(schema.sessions).groupBy(schema.sessions.userId),
  ]);
  const lastIn = new Map(seen.map((r) => [r.userId, r.at ?? 0]));
  const byRole = new Map<string, number>();
  for (const u of users) if (u.active) byRole.set(u.role, (byRole.get(u.role) ?? 0) + 1);
  const activeN = users.filter((u) => u.active).length;
  const now = nowMs();
  return (
    <div className="space-y-6">
      <PageHeader title="Team" sub="Invite staff and owners, manage access." actions={<><Link href="/admin/team/account" className="btn btn-outline btn-sm"><KeyRound className="size-4" aria-hidden />My profile</Link><InviteModal /></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Members" value={users.length} sub={`${activeN} active`} />
        <Stat label="Deactivated" value={users.length - activeN} sub="cannot sign in" />
        <Stat label="Pending invites" value={invites.filter((i) => i.expiresAt >= now).length} sub={invites.some((i) => i.expiresAt < now) ? `${invites.filter((i) => i.expiresAt < now).length} expired` : "waiting to accept"} />
        <Stat label="Owners" value={byRole.get("owner") ?? 0} sub="full access" tone={(byRole.get("owner") ?? 0) < 1 ? "danger" : undefined} />
      </div>
      <DataTable minWidth="46rem" head={["User", "Role", "Last sign-in", "Status", ""]} caption="Team members">
        {users.map((u) => {
          const at = lastIn.get(u.id) ?? 0;
          return (
            <tr key={u.id} className={u.active ? "" : "opacity-60"}>
              <Td><div className="flex items-center gap-3"><Avatar name={u.name} src={u.avatar} size="md" /><div className="min-w-0"><div className="font-semibold">{u.name}{u.id === me.id && <span className="ms-2 text-xs font-normal text-muted">(you)</span>}</div><div className="text-xs text-muted">{u.jobTitle ? `${u.jobTitle} · ` : ""}<span dir="ltr">{u.email}</span></div></div></div></Td>
              <Td><div className="flex flex-wrap items-center gap-2"><RoleSelect id={u.id} role={u.role} name={u.name} /></div></Td>
              <Td className="text-sm">{at ? <span title={new Date(at).toLocaleString("en-GB")}>{ago(at, now)}</span> : <span className="text-muted">Never</span>}</Td>
              <Td>{u.active ? <Badge color="#16a34a">Active</Badge> : <Badge>Deactivated</Badge>}</Td>
              <Td><div className="flex flex-wrap justify-end gap-2">
                {u.id === me.id ? <span className="text-xs text-muted">This is you</span>
                  : u.active
                    ? <ActionButton action={setUserActive} fields={{ id: u.id, active: "0" }} confirm={`Deactivate ${u.name}? They will be signed out.`} className="btn btn-ghost btn-sm text-danger">Deactivate</ActionButton>
                    : <ActionButton action={setUserActive} fields={{ id: u.id, active: "1" }}>Reactivate</ActionButton>}
              </div></Td>
            </tr>
          );
        })}
      </DataTable>
      <section aria-label="Roles" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {ROLES.map((r) => (
          <div key={r} className="card flex flex-col gap-2 p-4" style={{ borderTop: `3px solid ${ROLE_INFO[r].color}` }}>
            <div className="flex items-center justify-between gap-2"><b className="display">{ROLE_INFO[r].label}</b><span className="num text-xs font-bold text-muted">{byRole.get(r) ?? 0} {(byRole.get(r) ?? 0) === 1 ? "person" : "people"}</span></div>
            <p className="text-xs leading-relaxed text-muted">{ROLE_INFO[r].blurb}</p>
          </div>
        ))}
      </section>
      <Panel title="What each role can do">
        <p className="mb-3 text-sm text-muted">Give people only what they need: a confirmer can’t see money, an accountant can’t change an order.</p>
        <DataTable minWidth="46rem" caption="Permissions by role" head={["Permission", ...ROLES.map((r) => ({ label: <span style={{ color: ROLE_INFO[r].color }}>{ROLE_INFO[r].label}</span>, center: true }))]}>
          {MATRIX.flatMap((g) => [
            <tr key={g.group}><Td colSpan={ROLES.length + 1} className="!bg-sunken text-xs font-extrabold uppercase tracking-wider text-muted">{g.group}</Td></tr>,
            ...g.rows.map(([label, perm]) => (
              <tr key={perm}><Td className="font-semibold">{label}</Td>{ROLES.map((r) => <Td key={r} className="is-center">{can(r, perm) ? <Check className="mx-auto size-4 text-ok" strokeWidth={3} aria-label="Allowed" /> : <Minus className="mx-auto size-4 text-line" aria-label="Not allowed" />}</Td>)}</tr>
            )),
          ])}
        </DataTable>
      </Panel>
      <Panel title="Pending invites">
        {invites.length === 0 ? <Empty title="No pending invites" /> : (
          <ul className="divide-y divide-line">{invites.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold" dir="ltr">{i.email}</span><span className="text-xs text-muted">{ROLE_INFO[i.role]?.label ?? i.role} · {i.expiresAt < now ? "expired" : `expires ${new Date(i.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`}</span></span>
              {i.expiresAt < now && <Badge color="#dc2626">Expired</Badge>}
              <ActionButton action={revokeInvite} fields={{ id: i.id }} confirm={`Revoke the invite for ${i.email}?`} className="btn btn-ghost btn-sm text-danger">Revoke</ActionButton>
            </li>
          ))}</ul>
        )}
      </Panel>
    </div>
  );
}

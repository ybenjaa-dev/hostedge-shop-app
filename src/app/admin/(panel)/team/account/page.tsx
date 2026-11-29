import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Badge, PageHeader, Panel } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { one } from "@/features/settings/lib";
import { PasswordForm } from "@/features/team/components/password-form";
import { ProfileForm } from "@/features/team/components/profile-form";
import { ROLE_INFO } from "@/lib/permissions";

export const metadata = { title: "My profile" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser();
  const tab = one((await searchParams).tab) === "password" ? "password" : "profile";
  const row = await getDb().select().from(schema.users).where(eq(schema.users.id, u.id)).get();
  const info = ROLE_INFO[u.role];
  return (
    <div>
      <Link href={u.role === "owner" ? "/admin/team" : "/admin"} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />Back</Link>
      <PageHeader title="My profile" sub={u.email} actions={<Badge color={info.color}>{info.label}</Badge>} />
      <Tabs base="/admin/team/account" current={tab} items={[{ id: "profile", label: "Profile" }, { id: "password", label: "Password" }]} />
      {tab === "profile" ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Panel>
            <ProfileForm p={{ name: u.name, email: u.email, phone: row?.phone ?? "", jobTitle: row?.jobTitle ?? "", bio: row?.bio ?? "", avatar: row?.avatar ?? "" }} />
          </Panel>
          <Panel title="Your role"><p className="text-sm text-muted">{info.blurb}</p>{row?.createdAt && <p className="mt-3 text-sm">Member since {new Date(row.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>}</Panel>
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Panel title="Change my password"><PasswordForm /></Panel>
        </div>
      )}
    </div>
  );
}

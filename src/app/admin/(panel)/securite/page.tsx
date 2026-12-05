import type { Metadata } from "next";
import { Check, ShieldCheck } from "lucide-react";
import { AdminPasswordForm, RevokeButton } from "@/components/admin/SecurityForms";
import { Card, PageHeader, SectionHead } from "@/components/ui";
import { adminSessions } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/admin-session";
import { fmtDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Sécurité" };

export default async function Page() {
  const a = await requireAdmin();
  const sessions = await adminSessions(a.adminId);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Compte" title="Sécurité" text={a.email} />
      <Card className="p-6"><SectionHead title="Protections actives" />
        <ul className="grid gap-2.5 text-[14px] sm:grid-cols-2">
          {["Double authentification (TOTP) obligatoire", "Verrouillage 15 min après 5 échecs", "Session de 8 h maximum, 30 min d’inactivité", "Cookie HttpOnly, SameSite strict, limité à /admin", "Chaque action est inscrite au journal", "Codes à usage unique (anti-rejeu)"].map((t) => <li key={t} className="flex items-center gap-2.5"><Check className="size-4 text-ok" />{t}</li>)}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-[12.5px] text-muted"><ShieldCheck className="size-4" /> Pour limiter l’accès à vos adresses IP, renseignez ADMIN_ALLOWED_IPS.</p></Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6"><SectionHead title="Changer le mot de passe" text="Les autres sessions seront déconnectées." /><AdminPasswordForm /></Card>
        <Card className="p-6"><SectionHead title="Sessions ouvertes" action={<RevokeButton />} />
          <ul className="divide-y divide-line text-[13.5px]">
            {sessions.map((s) => (
              <li key={s.id} className="py-2.5 first:pt-0 last:pb-0"><b>{s.id === a.sessionId ? "Cette session" : "Autre session"}</b><small className="block text-muted">{s.ip} · actif {fmtDateTime(s.last_seen_at)}</small><small className="block truncate text-muted">{s.user_agent}</small></li>
            ))}
          </ul></Card>
      </div>
    </div>
  );
}

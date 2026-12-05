import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { adminAudit } from "@/lib/admin-queries";
import { fmtDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Journal" };

const LABEL: Record<string, string> = {
  login: "Connexion", login_failed: "Échec de connexion", login_locked: "Tentative sur compte verrouillé", logout: "Déconnexion",
  payment_confirmed: "Paiement confirmé", payment_rejected: "Paiement refusé", trial_extended: "Essai prolongé", months_gifted: "Mois offerts",
  shop_suspended: "Compte suspendu", shop_reactivated: "Compte réactivé", password_changed: "Mot de passe modifié", sessions_revoked: "Sessions révoquées",
};

export default async function Page() {
  const rows = await adminAudit();
  return (
    <div>
      <PageHeader eyebrow="Sécurité" title="Journal d’audit" text="Toutes les actions d’administration et les tentatives de connexion (200 dernières)." />
      <Card className="p-5"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-[13.5px]"><thead><tr className="border-b border-line text-left text-[12px] font-bold uppercase text-muted"><th className="pb-3">Date</th><th className="pb-3">Action</th><th className="pb-3">Administrateur</th><th className="pb-3">Commerce</th><th className="pb-3">Détail</th><th className="pb-3">IP</th></tr></thead><tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-line/70 align-top last:border-0">
            <td className="whitespace-nowrap py-2.5 text-muted">{fmtDateTime(r.created_at)}</td>
            <td className={`font-semibold ${r.action.includes("failed") || r.action.includes("locked") ? "text-danger" : ""}`}>{LABEL[r.action] ?? r.action}</td>
            <td>{r.admin_email ?? "—"}</td><td>{r.shop_name ?? "—"}</td><td className="max-w-[240px] truncate text-muted" title={r.detail ? JSON.stringify(r.detail) : ""}>{r.detail ? JSON.stringify(r.detail) : ""}</td><td className="text-muted">{r.ip}</td>
          </tr>
        ))}
      </tbody></table></div></Card>
    </div>
  );
}

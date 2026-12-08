import { AppShell } from "@/components/AppShell";
import { brandVars } from "@/lib/brand";
import { accessOf } from "@/lib/billing";
import { queryOne } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { EmptyState } from "@/components/ui";
import { Lock } from "lucide-react";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { shop } = await requireSession();
  const access = accessOf(shop);
  const r = await queryOne<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM invoice_overview WHERE shop_id=$1 AND status IN ('unpaid','partial','overdue')`, [shop.id]);
  return (
    <div className="contents" data-brand-root style={brandVars(shop.brand_color) as React.CSSProperties}>
    <AppShell shop={{ name: shop.name, owner: shop.owner_name, logo: shop.logo }} pending={r?.n ?? 0} access={{ state: access.state, daysLeft: access.daysLeft }} supportWhatsapp={(process.env.SUPPORT_WHATSAPP ?? "").replace(/\D/g, "") || undefined}>
      {access.state === "suspended" ? (
        <EmptyState icon={<Lock />} title="Compte suspendu" text={shop.suspended_note || "Votre compte a été suspendu. Contactez le support E-FACT pour le réactiver."} />
      ) : children}
    </AppShell>
    </div>
  );
}

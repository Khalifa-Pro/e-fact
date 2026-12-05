import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin-session";
import { queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const p = await queryOne<{ n: number }>(`SELECT COUNT(*)::int AS n FROM subscription_payments WHERE status='pending'`);
  return (
    <div className="min-h-dvh">
      <AdminNav email={admin.email} pending={p?.n ?? 0} />
      <main className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">{children}</main>
    </div>
  );
}

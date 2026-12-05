import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import Link from "next/link";
import { PaymentButtons } from "@/components/admin/AdminActions";
import { METHOD } from "@/components/admin/bits";
import { Card, EmptyState, PageHeader, SectionHead } from "@/components/ui";
import { adminPayments } from "@/lib/admin-queries";
import { fmtDateTime, fmtPhone, money } from "@/lib/format";

export const metadata: Metadata = { title: "Paiements" };

export default async function Page() {
  const all = await adminPayments();
  const pending = all.filter((p) => p.status === "pending");
  const done = all.filter((p) => p.status !== "pending");
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Paiements" text="Vérifiez la transaction dans votre application Wave / Orange Money avant de confirmer." />
      <Card className="p-5 sm:p-6"><SectionHead title={`À vérifier (${pending.length})`} />
        {pending.length ? (
          <ul className="divide-y divide-line">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0"><Link href={`/admin/commerces/${p.shop_id}`} className="font-bold hover:underline">{p.shop_name}</Link>
                  <p className="num text-[18px] font-extrabold">{money(p.amount)} <span className="text-[13px] font-medium text-muted">· {p.months} mois · {METHOD[p.method]}</span></p>
                  <small className="block text-[12.5px] text-muted">Réf. <b className="text-ink">{p.reference}</b> · payé depuis {fmtPhone(p.payer_phone)} · déclaré le {fmtDateTime(p.created_at)}</small></div>
                <PaymentButtons id={p.id} shop={p.shop_name} amount={money(p.amount)} />
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={<CreditCard />} title="Rien à vérifier" text="Tous les paiements déclarés ont été traités." />}
      </Card>
      <Card className="p-5 sm:p-6"><SectionHead title="Historique" />
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[14px]"><tbody>
          {done.map((p) => (
            <tr key={p.id} className="border-b border-line/70 last:border-0">
              <td className="py-2.5"><Link href={`/admin/commerces/${p.shop_id}`} className="font-semibold hover:underline">{p.shop_name}</Link></td>
              <td className="num">{p.method === "admin_gift" ? `${p.months} mois offert` : money(p.amount)}</td><td className="text-muted">{METHOD[p.method]}</td>
              <td className="text-muted">{p.reference.startsWith("GIFT-") ? "—" : p.reference}</td><td className="text-muted">{fmtDateTime(p.reviewed_at ?? p.created_at)}</td>
              <td className="text-right text-[12.5px] font-bold uppercase text-muted">{p.status === "confirmed" ? "Confirmé" : "Refusé"}</td>
            </tr>
          ))}
        </tbody></table></div></Card>
    </div>
  );
}

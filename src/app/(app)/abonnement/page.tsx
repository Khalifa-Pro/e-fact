import type { Metadata } from "next";
import { CheckCircle2, Clock3, ShieldCheck, XCircle } from "lucide-react";
import { PayForm } from "@/components/subscription/PayForm";
import { Card, PageHeader, SectionHead } from "@/components/ui";
import { PRICE_PER_MONTH, TRIAL_DAYS, accessOf } from "@/lib/billing";
import { query } from "@/lib/db";
import { fmtDate, money } from "@/lib/format";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Abonnement" };
export const dynamic = "force-dynamic";

const STATUS = {
  pending: { l: "En cours de vérification", c: "bg-warn-tint text-warn", i: Clock3 },
  confirmed: { l: "Confirmé", c: "bg-ok-tint text-ok", i: CheckCircle2 },
  rejected: { l: "Refusé", c: "bg-danger-tint text-danger", i: XCircle },
} as const;

export default async function Page() {
  const { shop } = await requireSession();
  const a = accessOf(shop);
  const history = await query<{ id: string; amount: number; months: number; method: string; reference: string; status: keyof typeof STATUS; reject_reason: string | null; created_at: Date; period_end: Date | null }>(
    `SELECT id, amount, months, method, reference, status, reject_reason, created_at, period_end FROM subscription_payments WHERE shop_id=$1 ORDER BY created_at DESC LIMIT 20`, [shop.id]);

  const head = {
    trial: { t: `Essai gratuit : ${a.daysLeft} jour${a.daysLeft > 1 ? "s" : ""} restant${a.daysLeft > 1 ? "s" : ""}`, s: `Toutes les fonctions sont ouvertes jusqu’au ${a.until ? fmtDate(a.until) : ""}. Vous pouvez vous abonner dès maintenant : les jours d’essai restants sont conservés.`, tone: "bg-brand-tint" },
    active: { t: `Abonnement actif jusqu’au ${a.until ? fmtDate(a.until) : ""}`, s: `Il reste ${a.daysLeft} jour${a.daysLeft > 1 ? "s" : ""}. Vous pouvez renouveler à tout moment : la durée s’ajoute à la fin de la période en cours.`, tone: "bg-ok-tint" },
    expired: { t: "Votre accès est terminé", s: "Vos factures, clients et produits sont conservés et consultables. Réactivez votre abonnement pour créer de nouvelles factures et enregistrer des paiements.", tone: "bg-danger-tint" },
    suspended: { t: "Compte suspendu", s: shop.suspended_note || "Contactez le support pour en savoir plus.", tone: "bg-danger-tint" },
  }[a.state];

  return (
    <div>
      <PageHeader eyebrow="Mon compte" title="Abonnement" text={`${TRIAL_DAYS} jours d’essai gratuit, puis ${money(PRICE_PER_MONTH)} par mois. Sans engagement.`} />
      <div className={`mb-5 rounded-[14px] p-5 ${head.tone}`}><b className="block text-[18px]">{head.t}</b><p className="mt-1 text-[14px] text-muted">{head.s}</p></div>

      {a.state !== "suspended" && (
        <Card className="mb-5 p-5 sm:p-7">
          <SectionHead title="Payer mon abonnement" text="Paiement par Wave ou Orange Money. Activation après vérification, sous 24 h." />
          <PayForm numbers={{ wave: process.env.PAY_WAVE_NUMBER ?? "77 000 00 00", orange_money: process.env.PAY_ORANGE_NUMBER ?? "77 000 00 00", name: process.env.PAY_ACCOUNT_NAME ?? "E-FACT" }} />
          <p className="mt-5 flex items-center gap-2 text-[12.5px] text-muted"><ShieldCheck className="size-4 text-ok" /> Nous ne demandons jamais votre code secret. Ne le communiquez à personne.</p>
        </Card>
      )}

      <Card className="p-5 sm:p-7">
        <SectionHead title="Historique des paiements" text={history.length ? undefined : "Aucun paiement pour l’instant."} />
        {history.length > 0 && (
          <ul className="divide-y divide-line">
            {history.map((h) => {
              const st = STATUS[h.status];
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div><b className="num block">{money(h.amount)} <span className="font-medium text-muted">· {h.months} mois</span></b>
                    <small className="text-[12.5px] text-muted">{h.method === "wave" ? "Wave" : h.method === "orange_money" ? "Orange Money" : "Offert"} · Réf. {h.reference} · {fmtDate(h.created_at)}</small>
                    {h.reject_reason && <small className="block text-[12.5px] text-danger">Motif : {h.reject_reason}</small>}</div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${st.c}`}><st.i className="size-3.5" />{st.l}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

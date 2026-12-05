import type { Metadata } from "next";
import { FileText, LogOut, Store, User, WifiOff } from "lucide-react";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { BillingForm, InfoForm, PasswordForm } from "@/components/shop/ShopForms";
import { Card, PageHeader, SectionHead } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fmtPhone, todayISO } from "@/lib/format";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Ma boutique" };
export const dynamic = "force-dynamic";

const TABS = [
  { id: "informations", label: "Informations", icon: Store },
  { id: "facturation", label: "Facturation", icon: FileText },
  { id: "compte", label: "Mon compte", icon: User },
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet } = await searchParams;
  const tab = TABS.find((t) => t.id === onglet)?.id ?? "informations";
  const { shop, phone } = await requireSession();
  return (
    <div>
      <PageHeader eyebrow="Paramètres" title="Ma boutique" text="Personnalisez les informations affichées sur vos documents." />
      <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:rounded-[14px] lg:border lg:border-line lg:bg-white lg:p-2 lg:shadow-card">
          {TABS.map(({ id, label, icon: Icon }) => (
            <Link key={id} href={`/boutique?onglet=${id}`} replace aria-current={tab === id ? "page" : undefined}
              className={cn("flex min-h-11 items-center gap-3 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold transition", tab === id ? "bg-brand text-white" : "bg-white text-ink hover:bg-brand-tint max-lg:border max-lg:border-line lg:bg-transparent")}>
              <Icon className="size-[18px]" /> {label}
            </Link>
          ))}
        </nav>
        <Card className="p-5 sm:p-7">
          {tab === "informations" && <><SectionHead title="Informations de la boutique" text="Ces informations apparaîtront sur vos factures et reçus." /><InfoForm shop={shop} /></>}
          {tab === "facturation" && <><SectionHead title="Préférences de facturation" text="Définissez la présentation par défaut de vos documents." /><BillingForm shop={shop} year={todayISO().slice(0, 4)} /></>}
          {tab === "compte" && (
            <div className="space-y-8">
              <div><SectionHead title="Mon compte" text={`Identifiant de connexion : +221 ${fmtPhone(phone)}`} /><PasswordForm /></div>
              <hr className="border-line" />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div><h3 className="font-bold">Session</h3><p className="text-[13.5px] text-muted">Déconnectez-vous de cet appareil.</p></div>
                <form action={logout}><button className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-danger-tint px-4 text-[14px] font-semibold text-danger hover:bg-danger-tint"><LogOut className="size-4" /> Se déconnecter</button></form>
              </div>
            </div>
          )}
          <div className="mt-8 flex gap-3.5 rounded-xl bg-brand-tint p-4 text-[13.5px]">
            <WifiOff className="size-5 shrink-0 text-brand" />
            <div><b className="block">Connexion internet requise</b><p className="mt-0.5 text-muted">E-FACT enregistre vos factures en ligne pour que vos données ne soient jamais perdues. Un brouillon de facture est conservé si la connexion se coupe en cours de saisie.</p></div>
          </div>
        </Card>
      </div>
    </div>
  );
}

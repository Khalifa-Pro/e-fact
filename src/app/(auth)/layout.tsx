import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { Logo } from "@/components/ui";
import { getSession } from "@/lib/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getSession()) redirect("/");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="hidden flex-col justify-between bg-brand p-12 text-white lg:flex">
        <div className="[&_small]:text-white/60 [&_a]:text-white"><Logo /></div>
        <div className="max-w-md">
          <p className="mb-4 text-[12px] font-bold uppercase tracking-[.1em] text-brand-soft">La facturation, en plus simple</p>
          <h1 className="text-[46px] font-extrabold leading-[1.05] tracking-tight">Vendez.<br />Facturez.<br />Encaissez.</h1>
          <p className="mt-5 text-[16px] leading-relaxed text-white/75">Gérez vos factures, suivez vos paiements et envoyez vos reçus en quelques secondes.</p>
          <ul className="mt-8 space-y-3 text-[15px]">
            {["Simple à utiliser, même sur téléphone", "Wave, Orange Money et espèces suivis au même endroit", "Vos données sont protégées"].map((t) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-6 place-items-center rounded-full bg-white/15"><Check className="size-3.5" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <small className="text-white/55">Conçu pour les commerçants du Sénégal.</small>
      </aside>
      <main className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto mb-8 w-full max-w-[420px] lg:hidden"><Logo /></div>
        <div className="mx-auto w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  );
}

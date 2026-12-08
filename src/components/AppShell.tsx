"use client";

import {
  ChevronDown, CreditCard, FileText, LayoutDashboard, LogOut, Menu, MessageCircle, Package, Plus, Settings, Store, Users, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { logout } from "@/actions/auth";
import { Avatar } from "@/components/ui";
import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";
import Image from "next/image";


const NAV = [
  { href: "/", label: "Tableau de board", short: "Accueil", icon: LayoutDashboard },
  { href: "/factures", label: "Factures", short: "Factures", icon: FileText },
  { href: "/clients", label: "Clients", short: "Clients", icon: Users },
  { href: "/produits", label: "Produits", short: "Produits", icon: Package },
  { href: "/boutique", label: "Ma boutique", short: "Boutique", icon: Store },
];

/** Identité du commerce : son logo (ou ses initiales) et son nom. C'est l'espace du commerçant, pas celui d'E-FACT. */
function ShopBrand({ shop, compact = false }: { shop: { name: string; logo: string | null }; compact?: boolean }) {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-3" aria-label={`${shop.name}, accueil`}>
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-brand p-1 text-[15px] font-extrabold text-white">
      {shop.logo ? (
        <span className="relative size-full overflow-hidden rounded-full bg-white ring-1 ring-white/40">
          <Image
            src={shop.logo}
            alt={shop.name}
            fill
            sizes="48px"
            unoptimized={shop.logo.startsWith("data:") || shop.logo.startsWith("blob:")}
            className="object-contain p-0.5"
          />
        </span>
      ) : (
        initials(shop.name)
      )}
    </span>
    <b className={cn("min-w-0 font-extrabold leading-tight tracking-tight", compact ? "truncate text-[16px]" : "line-clamp-2 text-[17px]")}>{shop.name}</b>
    </Link>
  );
}

export function AppShell({ shop, pending, access, supportWhatsapp, children }: {
  shop: { name: string; owner: string; logo: string | null }; pending: number; access: { state: "trial" | "active" | "expired" | "suspended"; daysLeft: number }; supportWhatsapp?: string; children: ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menu && !menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setMenu(false); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const isNew = path === "/factures/nouvelle";

  const showBanner = path !== "/abonnement" && (access.state === "expired" || access.state === "suspended" || (access.state === "trial" && access.daysLeft <= 14) || (access.state === "active" && access.daysLeft <= 5));
  const urgent = access.state === "expired" || access.state === "suspended" || access.daysLeft <= 3;
  const bannerText = access.state === "trial"
    ? `Essai gratuit : ${access.daysLeft} jour${access.daysLeft > 1 ? "s" : ""} restant${access.daysLeft > 1 ? "s" : ""}.`
    : access.state === "active"
      ? `Votre abonnement se termine dans ${access.daysLeft} jour${access.daysLeft > 1 ? "s" : ""}.`
      : access.state === "expired" ? "Votre accès est terminé : vos données sont conservées, mais vous ne pouvez plus créer de facture." : "Votre compte est suspendu.";

  return (
    <div className="min-h-dvh">
      <a href="#contenu" className="no-print sr-only z-[100] rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Aller au contenu</a>

      <aside className={cn("no-print fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-line bg-white px-5 pb-5 pt-7 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-start justify-between">
          <ShopBrand shop={shop} />
          <button className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu"><X className="size-5" /></button>
        </div>
        <Link href="/factures/nouvelle" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-[14px] font-bold text-white transition hover:bg-brand-dark active:scale-[.98]">
          <Plus className="size-5" /> Nouvelle facture
        </Link>
        <p className="eyebrow mb-2 mt-7 px-3 !text-[11px]">Menu principal</p>
        <nav className="flex flex-col gap-1" aria-label="Navigation principale">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cn("flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[14.5px] font-semibold transition", active(href) ? "bg-brand text-white" : "text-ink/80 hover:bg-brand-tint")}>
              <Icon className="size-5" /> {label}
              {href === "/factures" && pending > 0 && <i className={cn("ml-auto grid min-w-6 place-items-center rounded-full px-1.5 py-0.5 text-[11.5px] font-bold not-italic", active(href) ? "bg-white/20 text-white" : "bg-warn-tint text-warn")} title="Factures à encaisser">{pending}</i>}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          {supportWhatsapp && (
            <a href={`https://wa.me/${supportWhatsapp}?text=${encodeURIComponent("Bonjour, j’ai une question sur E-FACT")}`} target="_blank" rel="noreferrer"
              className="block rounded-xl bg-brand-tint p-4 text-[13px] text-muted transition hover:bg-brand-soft/40">
              <MessageCircle className="mb-2 size-5 text-brand" />
              <b className="block text-[14px] text-ink">Besoin d’aide ?</b>
              Notre équipe vous répond sur WhatsApp.
            </a>
          )}
          <div ref={menuRef} className="relative">
            {menu && (
              <div className="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-pop">
                <Link href="/abonnement" className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-[14px] font-semibold hover:bg-surface"><CreditCard className="size-4" /> Abonnement</Link>
                <Link href="/boutique" className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-[14px] font-semibold hover:bg-surface"><Settings className="size-4" /> Paramètres</Link>
                <form action={logout}><button className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-[14px] font-semibold text-danger hover:bg-danger-tint"><LogOut className="size-4" /> Se déconnecter</button></form>
              </div>
            )}
            <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="flex w-full items-center gap-3 rounded-xl border border-line p-2.5 text-left transition hover:bg-surface">
              <Avatar name={shop.owner} />
              <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{shop.owner}</b><small className="block truncate text-[12.5px] text-muted">Mon compte</small></span>
              <ChevronDown className={cn("size-4 text-muted transition", menu && "rotate-180")} />
            </button>
          </div>
        </div>
      </aside>

      {open && <button className="no-print fixed inset-0 z-30 bg-[#1b2a30aa] lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu" />}

      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-white/90 px-2 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-xl hover:bg-surface" aria-label="Ouvrir le menu"><Menu className="size-6" /></button>
        <div className="min-w-0 flex-1"><ShopBrand compact shop={shop} /></div>
      </header>

      <main id="contenu" className="px-4 pb-28 pt-6 sm:px-7 lg:ml-[264px] lg:px-10 lg:pb-14 lg:pt-9">
        <div className="mx-auto w-full max-w-[1180px]">
          {showBanner && (
            <div role="status" className={cn("no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-[14px]", urgent ? "bg-danger-tint text-danger" : "bg-brand-tint text-brand-dark")}>
              <span className="font-semibold">{bannerText}</span>
              {access.state !== "suspended" && <Link href="/abonnement" className="inline-flex min-h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-bold text-white hover:bg-brand-dark">{access.state === "expired" ? "Réactiver" : access.state === "active" ? "Renouveler" : "Choisir mon abonnement"}</Link>}
            </div>
          )}
          {children}
        </div>
      </main>

      <nav aria-label="Navigation mobile" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map(({ href, short, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active(href) ? "text-brand" : "text-muted")}>
            <span className={cn("grid h-7 w-12 place-items-center rounded-full transition", active(href) && "bg-brand-tint")}><Icon className="size-5" /></span>{short}
          </Link>
        ))}
      </nav>

      {!isNew && (
        <Link href="/factures/nouvelle" aria-label="Nouvelle facture" className="no-print fixed bottom-24 right-4 z-20 grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-pop transition active:scale-95 lg:hidden"><Plus className="size-7" /></Link>
      )}
    </div>
  );
}

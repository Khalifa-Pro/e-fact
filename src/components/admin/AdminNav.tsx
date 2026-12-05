"use client";

import { CreditCard, LayoutDashboard, LogOut, ScrollText, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminLogout } from "@/actions/admin-auth";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/admin", label: "Vue d’ensemble", icon: LayoutDashboard },
  { href: "/admin/commerces", label: "Commerces", icon: Store },
  { href: "/admin/paiements", label: "Paiements", icon: CreditCard },
  { href: "/admin/journal", label: "Journal", icon: ScrollText },
  { href: "/admin/securite", label: "Sécurité", icon: ShieldCheck },
];

export function AdminNav({ email, pending }: { email: string; pending: number }) {
  const path = usePathname();
  const active = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#1f2f36] text-white">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-7">
        <span className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight"><ShieldCheck className="size-5 text-brand-soft" /> E-FACT <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">Admin</span></span>
        <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto" aria-label="Administration">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cn("relative flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13.5px] font-semibold transition", active(href) ? "bg-white/15" : "text-white/70 hover:bg-white/10 hover:text-white")}>
              <Icon className="size-4" /> {label}
              {href === "/admin/paiements" && pending > 0 && <i className="grid min-w-5 place-items-center rounded-full bg-warn px-1.5 text-[11px] font-bold not-italic text-white">{pending}</i>}
            </Link>
          ))}
        </nav>
        <form action={adminLogout} className="flex items-center gap-3">
          <small className="hidden text-[12.5px] text-white/60 md:block">{email}</small>
          <button className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/20 px-3 text-[13px] font-semibold hover:bg-white/10"><LogOut className="size-4" /> Quitter</button>
        </form>
      </div>
    </header>
  );
}

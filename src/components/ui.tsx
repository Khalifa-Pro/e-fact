import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { STATUS_LABEL, type InvoiceStatus } from "@/lib/types";
import Image from "next/image";


/* ----------------------------- Boutons (classes réutilisables) ----------------------------- */
const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border px-4 text-[14px] font-semibold transition select-none whitespace-nowrap disabled:opacity-50 active:scale-[.98]";
const kinds = {
  primary: "border-brand bg-brand text-white hover:bg-brand-dark",
  outline: "border-line bg-white text-ink hover:border-brand-soft hover:bg-brand-tint",
  ghost: "border-transparent bg-transparent text-brand hover:bg-brand-tint",
  danger: "border-danger-tint bg-white text-danger hover:bg-danger-tint",
} as const;
export const btn = (kind: keyof typeof kinds = "primary", extra?: string) => cn(btnBase, kinds[kind], extra);

export const inputCls =
  "h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-[#8b989e] transition hover:border-brand-soft focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-surface disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10";

/* ------------------------------------------- Carte ------------------------------------------ */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-[14px] border border-line bg-white shadow-card", className)}>{children}</section>;
}
export function SectionHead({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[17px] font-bold leading-tight">{title}</h2>
        {text && <p className="mt-1 text-[13px] text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, text, action }: { eyebrow?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{title}</h1>
        {text && <p className="mt-1.5 text-[15px] text-muted">{text}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
    </header>
  );
}

/* ------------------------------------------- Statut ------------------------------------------ */
const badgeCls: Record<InvoiceStatus, string> = {
  paid: "bg-ok-tint text-ok",
  partial: "bg-warn-tint text-warn",
  unpaid: "bg-brand-tint text-brand",
  overdue: "bg-danger-tint text-danger",
  cancelled: "bg-surface text-muted line-through decoration-[1.5px]",
  open: "bg-ok-tint text-ok",
};
export function Badge({ status }: { status: InvoiceStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold", badgeCls[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

/* --------------------------------------- Champ de formulaire --------------------------------------- */
export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-[12.5px] font-medium text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[12.5px] text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-brand-tint text-brand [&>svg]:size-6">{icon}</span>
      <h3 className="text-[17px] font-bold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/);
  const ini = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase();
  return <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-[13px] font-bold text-brand", className)}>{ini}</span>;
}

export function Logo({ compact = false, src }: { compact?: boolean; src?: string | null }) {
  return (
    <Link
      href="/"
      className="flex w-full items-center justify-center gap-3 sm:w-auto sm:justify-start"
      aria-label="E-FACT, accueil"
    >
      <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[11px] bg-brand text-white">
        {src ? (
          <Image
            src={src}
            alt="Logo"
            fill
            sizes="40px"
            unoptimized={src.startsWith("data:") || src.startsWith("blob:")}
            className="object-cover"
          />
        ) : (
          <Image
            src="/logos/E-FACT.png"
            alt="E-FACT"
            width={40}
            height={40}
            className="size-full object-contain"
          />
        )}
      </span>

      {!compact && (
        <span className="text-left">
          <b className="block text-[18px] font-extrabold leading-none tracking-tight">E-FACT</b>
          <small className="mt-1.5 block text-[11px] text-muted">Vendez. Facturez. Encaissez.</small>
        </span>
      )}
    </Link>

  );
}

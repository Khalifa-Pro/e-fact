"use client";

import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { useState, type ComponentProps, type ReactNode } from "react";
import { btn, inputCls } from "./ui";
import { cn } from "@/lib/cn";

export function SubmitButton({ children, kind = "primary", className, pendingText }: { children: ReactNode; kind?: "primary" | "outline" | "danger"; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={btn(kind, className)}>
      {pending ? <><Loader2 className="size-4 animate-spin" /> {pendingText ?? "Enregistrement…"}</> : children}
    </button>
  );
}

/** Champ numérique avec séparateurs de milliers pendant la saisie. `name` envoie la valeur brute. */
export function MoneyInput({ name, defaultValue = 0, value, onValue, suffix = "FCFA", className, invalid, large, ...rest }: {
  name?: string; defaultValue?: number; value?: number; onValue?: (n: number) => void; suffix?: string; className?: string; invalid?: boolean; large?: boolean;
} & Omit<ComponentProps<"input">, "defaultValue" | "onChange" | "value" | "name">) {
  const [inner, setV] = useState(defaultValue ? String(defaultValue) : "");
  const v = value !== undefined ? (value ? String(value) : "") : inner;
  const shown = v ? new Intl.NumberFormat("fr-FR").format(Number(v)) : "";
  return (
    <div className={cn("relative", className)}>
      <input
        {...rest}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        value={shown}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
          setV(digits);
          onValue?.(Number(digits || 0));
        }}
        className={cn(inputCls, "num pr-16 text-right font-semibold", large && "h-14 text-[24px]")}
      />
      {name && <input type="hidden" name={name} value={v || "0"} />}
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted">{suffix}</span>
    </div>
  );
}

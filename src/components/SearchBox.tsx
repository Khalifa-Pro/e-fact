"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { inputCls } from "./ui";

export function SearchBox({ placeholder, label }: { placeholder: string; label: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [, start] = useTransition();
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  const go = (v: string) => {
    const n = new URLSearchParams(sp.toString());
    v ? n.set("q", v) : n.delete("q");
    n.delete("nouveau");
    start(() => router.replace(`${path}${n.size ? `?${n}` : ""}`, { scroll: false }));
  };
  return (
    <label className="relative mb-5 block">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      <input type="search" value={q} placeholder={placeholder} className={inputCls + " pl-10 pr-10"}
        onChange={(e) => { setQ(e.target.value); clearTimeout(t.current); t.current = setTimeout(() => go(e.target.value.trim()), 300); }} />
      {q && <button type="button" aria-label="Effacer" onClick={() => { setQ(""); go(""); }} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-lg text-muted hover:bg-surface"><X className="size-4" /></button>}
    </label>
  );
}

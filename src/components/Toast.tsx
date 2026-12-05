"use client";

import { CheckCircle2, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type T = { id: number; text: string; kind: "ok" | "error" };
const Ctx = createContext<(text: string, kind?: T["kind"]) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const n = useRef(0);
  const push = useCallback((text: string, kind: T["kind"] = "ok") => {
    const id = ++n.current;
    setItems((s) => [...s.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3800);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div key={t.id} className="toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-brand-dark py-3 pl-4 pr-2 text-[14px] font-medium text-white shadow-pop">
            {t.kind === "ok" ? <CheckCircle2 className="size-5 text-[#7fd1b6]" /> : <TriangleAlert className="size-5 text-[#f0b3b3]" />}
            <span>{t.text}</span>
            <button aria-label="Fermer" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="grid size-8 place-items-center rounded-lg hover:bg-white/10">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

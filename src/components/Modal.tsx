"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Boîte de dialogue accessible basée sur <dialog> natif : focus piégé, Échap, clic sur le fond. */
export function Modal({ open, onClose, eyebrow, title, children, size = "md" }: {
  open: boolean; onClose: () => void; eyebrow?: string; title: string; children: ReactNode; size?: "sm" | "md";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="modal w-full"
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby="modal-title"
    >
      {open && (
        <div className={cn("mx-auto max-h-[92dvh] w-[calc(100vw-24px)] overflow-y-auto rounded-2xl bg-white p-6 shadow-pop sm:p-7", size === "sm" ? "max-w-md" : "max-w-lg")}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
              <h2 id="modal-title" className="text-[21px] font-extrabold tracking-tight">{title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-10 place-items-center rounded-xl text-muted hover:bg-surface">
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

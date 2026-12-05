"use client";

import { Store, Upload, X } from "lucide-react";
import { useState } from "react";

/** Sélecteur de logo : lit l'image côté navigateur et l'envoie en data URL (PNG/JPG, 2 Mo max). */
export function LogoPicker({ initial, name = "logo", removeName }: { initial?: string | null; name?: string; removeName?: string }) {
  const [src, setSrc] = useState<string | null>(initial ?? null);
  const [removed, setRemoved] = useState(false);
  const [err, setErr] = useState("");
  const isNew = src && src !== initial;
  return (
    <div className="flex items-center gap-4 rounded-xl border border-dashed border-brand-soft bg-brand-tint/50 p-4">
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="Logo" className="size-full object-cover" /> : <Store className="size-7" />}
      </span>
      <div className="min-w-0">
        <b className="block text-[14px]">Logo de la boutique</b>
        <p className="text-[12.5px] text-muted">PNG ou JPG, 2 Mo maximum. Facultatif.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:bg-brand-tint">
            <Upload className="size-4" /> {src ? "Changer" : "Ajouter"}
            <input
              type="file" accept="image/png,image/jpeg" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 2 * 1024 * 1024) { setErr("Image trop lourde (2 Mo maximum)."); return; }
                setErr("");
                const r = new FileReader();
                r.onload = () => { setSrc(String(r.result)); setRemoved(false); };
                r.readAsDataURL(f);
              }}
            />
          </label>
          {src && (
            <button type="button" onClick={() => { setSrc(null); setRemoved(true); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-danger hover:bg-danger-tint">
              <X className="size-4" /> Retirer
            </button>
          )}
        </div>
        {err && <p role="alert" className="mt-1.5 text-[12.5px] font-medium text-danger">{err}</p>}
      </div>
      {isNew && <input type="hidden" name={name} value={src!} />}
      {removeName && removed && <input type="hidden" name={removeName} value="1" />}
    </div>
  );
}

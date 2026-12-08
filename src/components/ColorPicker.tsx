"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { BRAND_PRESETS, DEFAULT_BRAND, brandVars, readable } from "@/lib/brand";
import { cn } from "@/lib/cn";

/** Choix de la couleur de l'espace. L'aperçu est immédiat : toute la page prend la couleur choisie. */
export function ColorPicker({ initial = DEFAULT_BRAND, name = "brandColor" }: { initial?: string; name?: string }) {
  const [hex, setHex] = useState(readable(initial));
  const id = useId();
  useEffect(() => {
    // Dans l'application, le thème est porté par [data-brand-root] ; sur l'inscription, par <html>.
    const root = (document.querySelector("[data-brand-root]") as HTMLElement | null) ?? document.documentElement;
    const vars = brandVars(hex);
    const before = Object.keys(vars).map((k) => [k, root.style.getPropertyValue(k)] as const);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => { for (const [k, v] of before) v ? root.style.setProperty(k, v) : root.style.removeProperty(k); };
  }, [hex]);
  const custom = !BRAND_PRESETS.some((p) => p.hex === hex);
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-semibold">Couleur de votre espace</legend>
      <input type="hidden" name={name} value={hex} />
      <div className="flex flex-wrap items-center gap-2.5">
        {BRAND_PRESETS.map((p) => (
          <button key={p.hex} type="button" onClick={() => setHex(p.hex)} aria-label={p.name} aria-pressed={hex === p.hex} title={p.name}
            className={cn("grid size-10 place-items-center rounded-full ring-offset-2 transition active:scale-95", hex === p.hex ? "ring-2 ring-ink" : "hover:ring-2 hover:ring-line")} style={{ background: p.hex }}>
            {hex === p.hex && <Check className="size-5 text-white" />}
          </button>
        ))}
        <label htmlFor={id} title="Autre couleur" className={cn("relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed border-muted text-[18px] font-bold text-muted ring-offset-2", custom && "ring-2 ring-ink")} style={custom ? { background: hex, color: "#fff" } : undefined}>
          {custom ? <Check className="size-5" /> : "+"}
          <input id={id} type="color" value={hex} onChange={(e) => setHex(readable(e.target.value))} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Choisir une autre couleur" />
        </label>
      </div>
      <p className="mt-2 text-[12.5px] text-muted">Elle colore vos boutons, votre menu et vos documents. Vous pourrez la changer à tout moment.</p>
    </fieldset>
  );
}

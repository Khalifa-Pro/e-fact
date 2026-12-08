import { cn } from "@/lib/cn";

const TINTS = ["#fde7c8", "#d9f0e4", "#dbe8fb", "#f6dcea", "#e7e0f7", "#fbe0d6", "#e0efc8", "#d6eef2"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Vignette d'un produit : sa photo, sinon une pastille colorée avec son initiale (couleur stable pour un même nom). */
export function ProductThumb({ id, name, hasImage, v = 0, className }: { id?: string; name: string; hasImage?: boolean; v?: number; className?: string }) {
  if (id && hasImage)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/produits/${id}/image?v=${v}`} alt="" loading="lazy" className={cn("shrink-0 rounded-[10px] bg-surface object-cover", className)} />;
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-[10px] font-extrabold text-ink/70", className)} style={{ background: TINTS[hash(name.toLowerCase()) % TINTS.length] }}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

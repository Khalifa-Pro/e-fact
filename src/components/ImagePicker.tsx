"use client";

import { Camera, ImageIcon, Smile, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

const EMOJIS = ["🍚", "🥖", "🥛", "🧃", "🥤", "💧", "🍬", "🍪", "🥚", "🍅", "🧅", "🥔", "🐟", "🍗", "🥩", "🍌", "🍊", "🥭", "🧴", "🧼", "🧻", "🪥", "🔋", "💡", "☕", "🍵", "🧂", "🛢️", "👕", "👟", "📱", "🔌", "✏️", "📓", "🧹", "🪣"];
const SIZE = 320;

/** Réduit la photo à 320 px (recadrage centré) et l'encode en JPEG : léger, même avec un gros appareil photo. */
async function resize(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d")!;
  const side = Math.min(bmp.width, bmp.height);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, SIZE, SIZE);
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close(); // Libère la mémoire immédiatement sur mobile
  return c.toDataURL("image/jpeg", 0.82);
}

function emojiImage(e: string): string {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f3efe6";
  g.fillRect(0, 0, SIZE, SIZE);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${SIZE * 0.6}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.fillText(e, SIZE / 2, SIZE / 2 + SIZE * 0.04);
  return c.toDataURL("image/jpeg", 0.85);
}

/** Photo du produit : appareil photo, galerie ou pictogramme. Envoie `image` (nouvelle) ou `removeImage` (retrait). */
export function ImagePicker({ initial }: { initial?: string | null }) {
  const [src, setSrc] = useState<string | null>(initial ?? null);
  const [changed, setChanged] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const [err, setErr] = useState("");
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      setSrc(await resize(f));
      setChanged(true);
      setErr("");
    } catch {
      setErr("Image illisible. Essayez une autre photo.");
    }
  };

  const btnCls =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-line bg-white px-3.5 text-[13.5px] font-semibold hover:bg-brand-tint";

  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[13px] font-semibold">Photo ou image du produit</span>
      <div className="flex flex-col items-start gap-3.5 rounded-xl border border-dashed border-brand-soft bg-brand-tint/50 p-3.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:gap-4">
        <span className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-line/60 bg-white text-muted">
          {src ? (
            <Image
              src={src}
              alt="Aperçu du produit"
              fill
              sizes="96px"
              unoptimized={src.startsWith("data:") || src.startsWith("blob:")}
              className="object-cover"
            />
          ) : (
            <ImageIcon className="size-8" />
          )}
        </span>

        <div className="flex min-w-0 flex-wrap gap-2">
          <button type="button" onClick={() => cam.current?.click()} className={btnCls}>
            <Camera className="size-[18px] shrink-0 text-brand" /> Prendre en photo
          </button>
          <button type="button" onClick={() => gal.current?.click()} className={btnCls}>
            <ImageIcon className="size-[18px] shrink-0 text-brand" /> Galerie
          </button>
          <button
            type="button"
            onClick={() => setEmoji(!emoji)}
            aria-expanded={emoji}
            className={btnCls}
          >
            <Smile className="size-[18px] shrink-0 text-brand" /> Dessin
          </button>
          {src && (
            <button
              type="button"
              onClick={() => {
                setSrc(null);
                setChanged(true);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-semibold text-danger hover:bg-danger-tint"
            >
              <X className="size-4 shrink-0" /> Retirer
            </button>
          )}
        </div>

        <input
          ref={cam}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={gal}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {emoji && (
        <div
          className="mt-2 grid grid-cols-6 gap-1.5 rounded-xl border border-line bg-white p-2 sm:grid-cols-9"
          role="group"
          aria-label="Choisir un dessin"
        >
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                setSrc(emojiImage(e));
                setChanged(true);
                setEmoji(false);
              }}
              className={cn("grid aspect-square place-items-center rounded-lg text-[26px] hover:bg-brand-tint")}
              aria-label={`Dessin ${e}`}
            >
              {e}
            </button>
          ))}
        </div>
      )}

      {err && (
        <p role="alert" className="mt-1.5 text-[12.5px] font-medium text-danger">
          {err}
        </p>
      )}
      {changed && src && <input type="hidden" name="image" value={src} />}
      {changed && !src && <input type="hidden" name="removeImage" value="1" />}
    </div>
  );
}

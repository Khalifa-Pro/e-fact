import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export function Stepper({ step, labels }: { step: number; labels: string[] }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Étapes">
      {labels.map((l, i) => {
        const n = i + 1, done = step > n, cur = step === n;
        return (
          <li key={l} className="flex items-center gap-2" aria-current={cur ? "step" : undefined}>
            <span className={cn("grid size-8 place-items-center rounded-full text-[13px] font-bold transition", done ? "bg-ok text-white" : cur ? "bg-brand text-white" : "bg-line text-muted")}>{done ? <Check className="size-4" /> : n}</span>
            <span className={cn("text-[13.5px] font-bold", cur ? "text-ink" : "hidden text-muted sm:inline")}>{l}</span>
            {i < labels.length - 1 && <span className={cn("mx-1 h-px w-5 sm:w-8", done ? "bg-ok" : "bg-line")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

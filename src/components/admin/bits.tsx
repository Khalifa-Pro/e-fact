import { cn } from "@/lib/cn";

const STATE = {
  trial: ["Essai", "bg-brand-tint text-brand"],
  active: ["Abonné", "bg-ok-tint text-ok"],
  expired: ["Expiré", "bg-danger-tint text-danger"],
  suspended: ["Suspendu", "bg-[#2b2b2b] text-white"],
} as const;
export function StateBadge({ state }: { state: string }) {
  const [l, c] = STATE[state as keyof typeof STATE] ?? [state, "bg-surface"];
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[12px] font-bold", c)}>{l}</span>;
}
export const METHOD: Record<string, string> = { wave: "Wave", orange_money: "Orange Money", admin_gift: "Offert" };

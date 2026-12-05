"use client";

import { TriangleAlert } from "lucide-react";
import { EmptyState, btn } from "@/components/ui";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <EmptyState icon={<TriangleAlert />} title="Un problème est survenu" text="Rien n’est perdu. Vérifiez votre connexion et réessayez." action={<button onClick={reset} className={btn()}>Réessayer</button>} />;
}

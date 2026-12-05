import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState, btn } from "@/components/ui";

export default function NotFound() {
  return <EmptyState icon={<FileQuestion />} title="Page introuvable" text="Ce contenu n’existe pas ou a été supprimé." action={<Link href="/" className={btn()}>Retour au tableau de bord</Link>} />;
}

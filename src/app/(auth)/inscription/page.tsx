import type { Metadata } from "next";
import { RegisterForm } from "./form";

export const metadata: Metadata = { title: "Créer mon compte" };
export default function Page() {
  return <RegisterForm />;
}

import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { enforceIpAllowlist, getAdminSession } from "@/lib/admin-session";
import { AdminLoginForm } from "./form";

export const dynamic = "force-dynamic";

export default async function Page() {
  await enforceIpAllowlist();
  if (await getAdminSession()) redirect("/admin");
  void notFound;
  return (
    <main className="grid min-h-dvh place-items-center bg-[#1f2f36] px-4 py-10">
      <AdminLoginForm />
    </main>
  );
}

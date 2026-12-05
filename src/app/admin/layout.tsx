import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Administration", template: "%s · Admin E-FACT" }, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

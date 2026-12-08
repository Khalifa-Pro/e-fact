import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: { default: "E-FACT — Facturation simple", template: "%s · E-FACT" },
  description: "Créez vos factures et suivez vos paiements simplement.",
  applicationName: "E-FACT",
};
export const viewport: Viewport = { themeColor: "#344D59", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no" className="notranslate">
      <head>
        <meta name="google" content="notranslate" />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

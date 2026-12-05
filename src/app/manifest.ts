import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "E-FACT — Facturation simple",
    short_name: "E-FACT",
    description: "Créez vos factures et suivez vos paiements simplement.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F7F7",
    theme_color: "#344D59",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}

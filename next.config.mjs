/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV !== "production";
const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  {
    key: "Content-Security-Policy",
    // Next.js injecte de petits scripts en ligne : 'unsafe-inline' est nécessaire sans nonce.
    // En développement uniquement, React/Turbopack ont besoin de 'unsafe-eval' et des WebSockets (rechargement à chaud).
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src 'self'${dev ? " ws: wss:" : ""}`,
      "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'self'",
    ].join("; "),
  },
];

const config = {
  serverExternalPackages: ["pdfkit", "pg", "bcryptjs"],
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // L'espace admin n'est jamais mis en cache ni indexé.
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default config;

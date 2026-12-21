import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Só no modo de desenvolvimento: permite abrir o site pela rede local (ex.: celular no mesmo Wi-Fi).
  allowedDevOrigins: ["192.168.*.*"],
  serverExternalPackages: ["mediabunny"],
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
      ],
    }, ...["/admin/:path*", "/api/:path*", "/compra/:path*", "/recuperar"].map(source => ({source,headers:[
      {key:"Cache-Control",value:"private, no-store, max-age=0"},
      {key:"X-Robots-Tag",value:"noindex, nofollow"},
    ]}))];
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

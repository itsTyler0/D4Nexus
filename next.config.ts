import type { NextConfig } from "next";
import { IMAGE_HOSTS } from "./src/lib/news/parse";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, search: "" })), minimumCacheTTL: 2_678_400, deviceSizes: [640, 828, 1200], imageSizes: [160, 320], qualities: [75] },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }, { source: "/art/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

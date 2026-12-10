import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits `.next/standalone` (server + traced node_modules), which the Docker image ships.
  output: "standalone",
  serverExternalPackages: ["@prisma/client", "sharp", "tesseract.js"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  allowedDevOrigins: ["frumentaceous-flexuously-catherina.ngrok-free.dev"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Auto-update depends on the browser re-fetching the worker: an HTTP-cached `/sw.js`
        // would let a PWA keep running an old build for up to a day (the browser's own cap).
        // `Service-Worker-Allowed` keeps the `/` scope valid if the file is ever served from
        // a subpath.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from "next";
import { buildVersion } from "./scripts/build-version.mjs";

const nextConfig: NextConfig = {
  env: {
    // `scripts/build.mjs` computes the version once per build and passes it in; `next dev` and a
    // bare `next build` reach the same module directly. Inlined, so a server that boots weeks
    // later still reports the build it came from instead of its own start time.
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION ?? buildVersion(),
  },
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

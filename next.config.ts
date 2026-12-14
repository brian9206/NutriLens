import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";

// The version string shown in the app: the moment this config was loaded — i.e. when the build
// started — plus the commit it was built from, e.g. `2026.1214.1145-abc1234`. It is computed here
// and inlined through `env`, so it is frozen into the bundle at build time; a server that boots
// weeks later still reports the build it came from instead of its own start time.
function buildVersion() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  // `YYYY.MMDD.HHmm` in the build machine's local time.
  const stamp = `${now.getFullYear()}.${pad(now.getMonth() + 1)}${pad(now.getDate())}.${pad(now.getHours())}${pad(now.getMinutes())}`;
  // `.git` is excluded from the Docker build context, so the commit arrives from the builder
  // instead: Dokploy passes `DOKPLOY_COMMIT_HASH` as a build arg, other CI can pass `GIT_COMMIT`
  // (`--build-arg GIT_COMMIT=$(git rev-parse --short HEAD)`). Dokploy wins when both are set.
  let sha = (process.env.DOKPLOY_COMMIT_HASH?.trim() || process.env.GIT_COMMIT?.trim())?.slice(0, 7);
  if (!sha) {
    try {
      sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || undefined;
    } catch {
      // No checkout (or no git in the image): the timestamp alone is still a real build stamp.
    }
  }
  return sha ? `${stamp}-${sha}` : stamp;
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: buildVersion(),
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

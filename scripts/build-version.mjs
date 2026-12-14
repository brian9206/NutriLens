// The one version string a build carries: the build time plus the commit it was built from, e.g.
// `2026.1214.1145-abc1234`.
//
// `scripts/build.mjs` computes it once and hands the same value to the service worker and to
// `next build` (`next.config.ts` inlines it), so the release a device's shell cache is named after
// and the release the app displays are the same string. The two callers that compute it
// themselves — `next dev`, and a `next build` that bypassed npm — do so through this module.
import { execFileSync } from "node:child_process";

export function buildVersion() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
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
      // Not a checkout, or no git in the image: the timestamp alone is still a real build stamp.
    }
  }
  return sha ? `${stamp}-${sha}` : stamp;
}

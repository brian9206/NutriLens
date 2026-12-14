// The last step of `npm run build`: compute the version once, stamp it into the service worker,
// and hand it to `next build` (`next.config.ts` inlines it), so both consumers report one string.
import { spawnSync } from "node:child_process";
import { buildVersion } from "./build-version.mjs";
import { stampServiceWorker } from "./stamp-sw.mjs";

const version = buildVersion();
stampServiceWorker(version);

const build = spawnSync("next", ["build"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_APP_VERSION: version },
});
if (build.error) throw build.error;
process.exit(build.status ?? 1);

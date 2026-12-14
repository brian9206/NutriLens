// Restamps the build id in `public/sw.js` before every build.
//
// A browser only installs a new service worker when the script it fetches differs byte-for-byte
// from the one it stored, so a file whose contents never change means a deploy never reaches a
// device that keeps the app open: no install, no `activate`, no `controllerchange` reload, and no
// pruning of the previous release's shell cache. Rewriting `BUILD` per build is what makes the
// update land, so `scripts/build.mjs` calls this before `next build`.
//
// The id written is the build version (`scripts/build-version.mjs`) — the same string the app
// displays — handed in by `scripts/build.mjs`, so the shell cache a device keeps is named after
// the release it is running. `next dev` never stamps at all.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SW_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sw.js");
// The one line this script owns; the rest of the worker is hand-written.
const BUILD_LINE = /^const BUILD = ".*";$/m;

export function stampServiceWorker(buildId) {
  const source = readFileSync(SW_PATH, "utf8");
  if (!BUILD_LINE.test(source)) {
    throw new Error(`[stamp-sw] no \`const BUILD = "...";\` line in ${SW_PATH}`);
  }
  const stamped = source.replace(BUILD_LINE, `const BUILD = "${buildId}";`);
  if (stamped !== source) writeFileSync(SW_PATH, stamped);
  console.log(`[stamp-sw] service worker build id: ${buildId}`);
}

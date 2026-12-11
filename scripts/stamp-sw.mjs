// Restamps the build id in `public/sw.js` before every build.
//
// A browser only installs a new service worker when the script it fetches differs byte-for-byte
// from the one it stored, so a file whose contents never change means a deploy never reaches a
// device that keeps the app open: no install, no `activate`, no `controllerchange` reload, and no
// pruning of the previous release's shell cache. Rewriting `BUILD` per build is what makes the
// update land, so this runs from the `prebuild` npm hook.
//
// The id is `SW_BUILD_ID` when CI or `docker build --build-arg` supplies one, else the git short
// SHA (with `-dirty` when other tracked files are modified), else the build time; the Docker
// build context excludes `.git`, and `next dev` never runs this at all.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SW_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sw.js");
// The one line this script owns; the rest of the worker is hand-written.
const BUILD_LINE = /^const BUILD = ".*";$/m;

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function gitBuildId() {
  try {
    const sha = git(["rev-parse", "--short", "HEAD"]);
    if (!sha) return undefined;
    // Ignore this script's own edit: the stamped line is a build artifact, not a change to ship.
    let dirty = true;
    try {
      git(["diff", "--quiet", "--exit-code", "HEAD", "--", ".", ":(exclude)public/sw.js"]);
      dirty = false;
    } catch {
      // Exit code 1 means there are diffs; anything else falls through as dirty.
    }
    return dirty ? `${sha}-dirty` : sha;
  } catch {
    // Not a checkout, or no git in the image: fall back to the build time.
    return undefined;
  }
}

const buildId = (process.env.SW_BUILD_ID?.trim() || gitBuildId() || Date.now().toString(36))
  // Cache names are read in DevTools; keep to characters a cache name can carry.
  .replace(/[^A-Za-z0-9._-]/g, "-");

const source = readFileSync(SW_PATH, "utf8");
if (!BUILD_LINE.test(source)) {
  console.error(`[stamp-sw] no \`const BUILD = "...";\` line in ${SW_PATH}`);
  process.exit(1);
}

const stamped = source.replace(BUILD_LINE, `const BUILD = "${buildId}";`);
if (stamped !== source) writeFileSync(SW_PATH, stamped);

console.log(`[stamp-sw] service worker build id: ${buildId}`);

// Stamped into the bundle by `env` in `next.config.ts` at build time, e.g.
// `2026.1214.1145-abc1234`. The fallback only applies where the config never runs (unit tests).
export const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";

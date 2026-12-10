# NutriLens

A dark-only, mobile-first nutrition PWA rebuilt from the analyzed Flutter prototype. It uses Next.js App Router, TypeScript, Auth.js Google OAuth, Prisma/PostgreSQL, Gemini structured analysis, Open Food Facts, browser OCR, and barcode scanning.

## What works

- Verified Google sign-in; no guest mode or email workflows
- Six-stage onboarding with explicit reviewed calorie, macro, and hydration targets
- Durable image, reviewed-label OCR, barcode, and text scans
- Private media, structured AI validation, safe failure states, retry/cancel
- **Scanning is logging**: every completed scan writes its own diary entry in the same transaction as its nutrition version, so there is no approval or "add to diary" step
- A submitted scan lands on its progress screen and moves straight into the food's detail page once the analysis writes the entry — the diary list is never a detour
- Diary entries are the single editable record: name, serving, meal, time, amount, and every nutrient
- Immutable scan nutrition versions with provenance badges and AI-estimate rating labels
- Deterministic allergy matching and additive identifiers
- Searchable diary history over real entries, bookmarks, revocable expiring share links
- Timezone-aware dashboard, timezone-correct day/meal bucketing, hydration entries
- Record-derived weekly insights
- Real account target versions, preferences, sessions, JSON export, account deletion
- Dark PWA shell and manifest; all writes require connectivity; a new deployment updates the installed app on its own

## Local setup

1. Install dependencies with `npm install`.
2. Start PostgreSQL with `docker compose up -d postgres` (mapped to host port `5433`).
3. Copy `.env.example` to `.env` and set values. The local `DATABASE_URL` must use port `5433`.
4. Create a Google OAuth web client and add `http://localhost:3000/api/auth/callback/google` as a redirect URI. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
5. Set `AUTH_SECRET` to a fresh value from `openssl rand -base64 32`.
6. Set `GEMINI_API_KEY`; image/text analysis is unavailable without it and fails safely. Set `GEMINI_PROXY_URL` (for example `http://127.0.0.1:8877`) to route Gemini requests through an HTTP proxy; leave it empty to connect directly. The proxy must be reachable from the Next.js server process, and credentials can be embedded as `http://user:pass@host:port`.
7. Run `npm run db:migrate && npm run db:seed`.
8. Run `npm run dev` and open `http://localhost:3000`.

Never use the Gemini key embedded in `references/app`; revoke it. Secrets belong only in server environment configuration.

## Commands

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm test
npm run db:migrate
npm run db:seed
```

## Internationalization (English / Traditional Chinese)

Supported locales are `en` (default) and `zh-TW`. Locale is resolved in `src/proxy.ts` with this precedence:

1. **`User.locale`** — authoritative for authenticated app routes, set from **Account → Language**.
2. **URL prefix** — `/en` and `/zh-TW` on the public marketing routes only.
3. **`NEXT_LOCALE` cookie** — written on first visit and when the account language changes.
4. **`Accept-Language`** — browser preference, negotiated with q-values.
5. **`en`** — final fallback.

Only three public paths are locale-prefixed: `/`, `/privacy`, `/terms`. Every other URL keeps its
current shape (`/home`, `/sign-in`, `/offline`, `/shared/[token]`), so existing PWA shortcuts and
distributed share links keep working; their copy is still fully localized from the cookie.

### Adding a string

1. Add the key to `src/lib/i18n/dictionaries/en.ts` (this file defines the `Dictionary` type).
2. Add the same key to `src/lib/i18n/dictionaries/zh-TW.ts`. It is typed `satisfies Dictionary`, so
   `npm run typecheck` fails on a missing, extra, or misspelled key.
3. Use it from a Server Component via `getDictionary(locale)` / `getRequestDictionary()`, or from a
   Client Component via `useT()`. `t("namespace.key", { name: value })` interpolates `{name}`;
   plural entries take `{ count }` and are selected with `Intl.PluralRules`.

`npm test` covers locale negotiation, the prefix policy, interpolation, plurals, and dictionary
key/placeholder parity between the two locales.

### Notes and deliberate limits

- `next/root-params` cannot be used here: `[lang]` sits below `app/layout.tsx`, so it is a regular
  route parameter. Route Handlers, Server Actions, and Client Components pass a locale explicitly.
- Reading the locale in the single shared root layout makes these routes render dynamically. That is
  the documented cost of serving a correct `<html lang>` from one root layout; marketing content is
  still crawlable, canonical, and carries `hreflang` alternates.
- Keep `ingredients[].text`, `plainName`, `eNumber`, and `brand` verbatim in AI output — allergen
  matching compares them against English `Allergy.synonyms`.
- `localDateFor` and `mealForDate` in `src/lib/utils.ts` intentionally pin their locale; they compute
  ISO dates and meal buckets, not display text.
- **The diary entry is the record; a scan is the analysis behind it.** `processScan`
  (`src/lib/scans/process.ts`) writes the `FoodLogEntry` inside the same transaction that writes the
  `ScanNutritionVersion`, keyed by the deterministic mutation id `scan:<scanId>` (upserted with an
  empty `update`, so a retry can never overwrite an entry the user has edited). The amount defaults
  are one serving, or the package serving weight for a per-100 g panel
  (`src/lib/diary/auto-log.ts`, unit tested). `FAILED`/`CANCELLED` scans therefore have no entry and
  are surfaced as "needs attention" cards on the diary day view instead of as food.
- **Editing nutrition edits the entry, not the scan.** `PATCH /api/food-log/[entryId]` applies
  `applyEntryEdit` (`src/lib/diary/edit.ts`, shared with the form so both cannot drift): an amount
  change rescales the snapshot, an explicitly supplied nutrient wins verbatim, and a blank value
  means unavailable — never zero. Scan versions stay immutable, which keeps share links and the
  provenance of every number intact. `/scans` redirects to the diary history for old links, and
  `/scans/[scanId]` is the post-scan screen: it shows the analysis running while the scan has no
  entry yet, then redirects into `/diary/[entryId]` as soon as the analysis writes one (it stays a
  plain redirect for a scan that already has an entry).
- **Label scans do not always call the model.** `LABEL_OCR` scans are resolved by
  `parseNutritionLabel` in `src/lib/nutrition/label-parser.ts` directly from the OCR text and
  stored with provenance `LABEL_OCR`, `model = "label-parser"`, and `LABEL_PARSER_VERSION`. It
  returns `null` (falling back to the vision model) when the text is not a nutrition panel, when
  OCR confidence is below 60, or when fewer than two of calories/protein/carbs/fat can be read;
  anything unreadable stays `null`, never `0`. Because nothing is estimated, allergen ingredients
  are empty for these scans and the UI keeps the "insufficient data" state.
- **The model never receives the 2048px display copy.** `prepareImageForModel`
  (`src/lib/ai/image.ts`) downscales to at most 1024px WebP before `generateContent`, which cuts
  the uploaded payload by roughly 70–80% on real photos (and the billed image tiles with it).
  `analyzeWithGemini` also caps output tokens; prompt limits live in `buildScanPrompt`.
- **AI-generated content follows the account language.** `buildScanPrompt` takes a `language`
  argument and instructs the model to write `summary`, `healthInsight`, `tags`, and the
  `alternatives[]` copy in that locale. Barcode fallback copy, the weekly insight narrative, and
  push text are all built from the same dictionaries. `PROMPT_VERSION` is bumped whenever those
  rules change so stored scans stay attributable to the prompt that produced them.
- Every screen is translated: marketing, sign-in, offline, 404/error, onboarding, home, scanner,
  diary (day, entry detail, history), insights, account, help, sessions, targets, and the shared-snapshot
  page. Only raw server-side validation text from Zod (e.g. a per-field "Required") remains in
  English; the surrounding message is translated.
- Non-Latin font fallbacks are appended in `tailwind.config.ts` rather than loaded as a webfont,
  so English rendering is unchanged and no CJK webfont is downloaded.

## Privacy and safety

- AI ratings are estimates, not official Nutri-Score or clinical advice.
- Missing nutrients are stored/displayed as unavailable, never coerced to zero.
- Allergen matching uses ingredient text deterministically; insufficient data is explicitly unknown.
- Scans are private and owner-scoped. Media access requires the owner session.
- Share links expose a single nutrition snapshot without profile, diary, or chat data.
- Offline support is read-only. `public/sw.js` precaches the offline page (plus the hashed build
  chunks it needs) and never caches documents or authenticated API responses, so nothing
  user-specific survives a sign-out.
- **The service worker updates itself.** `sw.js` calls `skipWaiting()` on install and
  `clients.claim()` on activate, and `next.config.ts` serves it with `Cache-Control: no-store` so
  the browser can never answer an update check from its own HTTP cache. `PwaRegistration`
  (`src/components/pwa-registration.tsx`) registers it with `updateViaCache: "none"` and calls
  `registration.update()` every 30 minutes, on foreground and when connectivity returns, because
  browsers otherwise only re-check the script on a full navigation (throttled to roughly once a
  day). When a new worker takes control the page reloads — deferred until the tab is hidden, so an
  in-flight scan upload or a half-filled diary form is never discarded. Bump `VERSION` in `sw.js`
  when the precache list or a strategy changes; that is what prunes the previous release's shell
  cache. `tests/service-worker.test.ts` runs the worker in a fake service-worker scope.
- Sanitized private media is stored in PostgreSQL: the `MediaAsset` row holds the bytes itself
  (`data` / `thumbnailData` `bytea` columns) alongside its checksum, dimensions, and owner. There
  is no writable media directory and no object-storage credential to configure; `/api/media/[mediaId]`
  serves the bytes only to the owning session.

## Known integration boundary

Media bytes live in the `MediaAsset` table (`data`/`thumbnailData` `bytea`). Uploads are resized to
at most 2048 px WebP (plus a 480 px thumbnail) before they are stored, so a row typically carries a
few hundred kilobytes and no external service is required. If the photo library ever outgrows the
database, the swap is an object-storage adapter behind `/api/media/[mediaId]` with signed URL
delivery; the `MediaAsset` columns are the single place that would change. No production provider
credentials are included.

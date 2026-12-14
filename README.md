# NutriLens

A dark-only, mobile-first nutrition PWA rebuilt from the analyzed Flutter prototype. It uses Next.js App Router, TypeScript, Auth.js Google OAuth, Prisma/PostgreSQL, OpenAI and Gemini structured analysis with randomized failover, Open Food Facts, browser OCR, and barcode scanning.

## What works

- Verified Google sign-in from the landing page — one Google button starts OAuth, there is no separate auth screen, guest mode, or email workflow
- Six-stage onboarding with explicit reviewed calorie, macro, and hydration targets
- Durable image, editable-label OCR, barcode, and text scans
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
- Optional browser push: VAPID-keyed subscriptions, a localized test notification, and a send path that revokes dead subscriptions
- Dark PWA shell and manifest; all writes require connectivity; a new deployment updates the installed app on its own

## Local setup

1. Install dependencies with `npm install`.
2. Start PostgreSQL with `docker compose up -d postgres` (mapped to host port `5433`).
3. Copy `.env.example` to `.env` and set values. The local `DATABASE_URL` must use port `5433`.
4. Create a Google OAuth web client and add `http://localhost:3000/api/auth/callback/google` as a redirect URI. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
5. Set `AUTH_SECRET` to a fresh value from `openssl rand -base64 32`.
6. Configure at least one AI provider using the `AI_PROVIDER_*` variables described in [AI providers](#ai-providers). Without a provider, image/text analysis fails safely.
7. Optional: set the VAPID keys for browser push — see [Browser push (VAPID)](#browser-push-vapid). Without them the app runs normally and push reports itself as unconfigured.
8. Run `npm run db:migrate && npm run db:seed`.
9. Run `npm run dev` and open `http://localhost:3000`.

Never use an API key embedded in `references/app`; revoke it. Secrets belong only in server environment configuration.

## Invitation-only registration

Public sign-up can be closed without affecting existing accounts:

```dotenv
ALLOW_PUBLIC_REGISTRATION=false
INVITATION_CODE=replace-with-a-shared-secret
```

When `ALLOW_PUBLIC_REGISTRATION` is anything other than `false` (including unset), new
Google identities are created on first sign-in as before. When it is `false`, the `signIn`
callback first allows any existing account or user row, then redirects a brand-new Google
identity to `/invitation?email=…` **before** the Prisma adapter can insert a user row.
Entering the correct `INVITATION_CODE` sets a ten-minute, email-bound `HttpOnly` grant
(`nutrilens.invitation`, signed with `AUTH_SECRET`) and restarts Google sign-in; only then
does account creation proceed.

The code is compared in constant time and the gate fails closed: with
`ALLOW_PUBLIC_REGISTRATION=false` and no `INVITATION_CODE`, no new account can be created.
Restart the server after changing either variable. There is no rate limiting on code
attempts, so treat the code as a shared secret and rotate it if it leaks.

## AI providers

Each scan builds a randomized provider order, tries the first provider, and fails over to the
others when a request fails or its response is empty, truncated, malformed, or rejected by the
nutrition schema. Every provider is attempted at most once per scan, and the model that actually
answered is stored on the scan alongside its display alias.

```dotenv
AI_PROVIDER_COUNT=2

AI_PROVIDER_1_TYPE=openai
AI_PROVIDER_1_BASE_URL=https://api.openai.com/v1
AI_PROVIDER_1_API_KEY=sk-xxxx
AI_PROVIDER_1_MODEL=gpt-6.1-terra
AI_PROVIDER_1_ALIAS=GPT Terra
AI_PROVIDER_1_TEMPERATURE=0.1

AI_PROVIDER_2_TYPE=gemini
AI_PROVIDER_2_API_KEY=sk-xxxx
AI_PROVIDER_2_MODEL=gemini-3.5-flash-lite
AI_PROVIDER_2_ALIAS=Gemini Flash Lite
AI_PROVIDER_2_TEMPERATURE=0.1
```

Every slot from `1` through `AI_PROVIDER_COUNT` requires `TYPE`, `API_KEY`, and `MODEL`.
`ALIAS` is optional and is the name shown in the AI badge on scan details; when omitted it
defaults to `MODEL`. `TYPE` is `openai` or `gemini`. `TEMPERATURE` is optional and must be
between `0` and `2`; it is passed to the provider and defaults to `0.1`, which keeps the
structured JSON output stable. `BASE_URL` is optional: OpenAI defaults to
`https://api.openai.com/v1`, while Gemini uses its official endpoint. `PROXY_URL` is optional and
routes only that provider through an HTTP(S) proxy, for example
`AI_PROVIDER_1_PROXY_URL=http://127.0.0.1:8877`. Proxy credentials can be embedded as
`http://user:pass@host:port`, and the proxy must be reachable from the Next.js server process.

`AI_PROVIDER_COUNT=0` disables AI while leaving the rest of the app available. The old
`GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_PROXY_URL` variables are no longer read; migrate them
to a numbered Gemini provider, using `AI_PROVIDER_n_PROXY_URL` for the proxy. An OpenAI-compatible
custom endpoint must implement the Responses API.

## Browser push (VAPID)

Browser push is the only feature that needs keys beyond the ones above, and the app runs without
them. When the four variables below are empty the account screen reports push as unconfigured
instead of subscribing, and the test send answers `503 PUSH_NOT_CONFIGURED`; all of them are
`z.string().optional()` in `src/lib/env.ts`.

Web Push needs a **VAPID** (Voluntary Application Server Identification) keypair: an EC P-256 pair
that proves to the browser's push service — FCM, Mozilla autopush, Apple — that a message really
came from this server.

### Keys

Generate one pair, then put the **same public key** in two variables:

```bash
npx web-push generate-vapid-keys --json
```

| Variable | Value | Read by |
| --- | --- | --- |
| `VAPID_PUBLIC_KEY` | public key | server, `POST /api/push/test` |
| `VAPID_PRIVATE_KEY` | private key — never expose it | server, signs every send |
| `VAPID_SUBJECT` | `mailto:you@example.com` or an `https:` URL | server |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | the same public key | browser, `pushManager.subscribe` |

The public key is duplicated on purpose: only a `NEXT_PUBLIC_*` variable is inlined into the
client bundle, so `process.env.VAPID_PUBLIC_KEY` is `undefined` in browser code. Next.js inlines
`NEXT_PUBLIC_*` **at build time**, which means a production build must be rebuilt after the key
changes — editing the runtime environment alone will not reach the browser.
`web-push.setVapidDetails` also rejects a blank or bare-email `VAPID_SUBJECT`; it must be a
`mailto:` or `https:` URL.

### How a subscription is created and used

1. The account page passes `NEXT_PUBLIC_VAPID_PUBLIC_KEY` into `PushToggle`
   (`src/app/(app)/account/push-toggle.tsx`), which base64url-decodes it to bytes.
2. Enabling asks for `Notification` permission, waits for `navigator.serviceWorker.ready`, and
   calls `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`.
3. The subscription is posted to `/api/push/subscriptions`, which upserts it by its unique
   `endpoint` on the `PushSubscription` table (storing `p256dh`, `auth`, and a truncated
   `userAgent` as `platform`) and records a `PUSH_NOTIFICATIONS` consent row. `DELETE` with an
   `endpoint` query parameter revokes that one; without the parameter it revokes all of the
   user's subscriptions by setting `revokedAt`.
4. `POST /api/push/test` sends a dictionary-built `{ title, body, url }` payload to every
   non-revoked subscription for the signed-in user, so the notification follows the account
   language. Any endpoint the push service answers with `404` or `410` is revoked on the spot, and
   the route returns `409 NO_SUBSCRIPTION` when the user has nothing to send to.
5. `public/sw.js` shows the notification on `push` and focuses an existing tab — or opens one — on
   `notificationclick`.

### Rotating keys

A subscription is bound to the `applicationServerKey` it was created with, so generating a new
pair silently invalidates every stored row: the push service rejects sends with `401`/`403`, which
`POST /api/push/test` does not treat as a dead subscription (it only revokes `404`/`410`), so the
rows survive until you clear them. After rotating, delete them and have users enable push again:

```sql
DELETE FROM "PushSubscription";
```

### Limits

- Every path here assumes a **secure context**. Push and service workers work on `https://` and on
  `localhost`; reaching the dev server over a plain-HTTP LAN address cannot subscribe.
- There is no scheduler. `hydrationReminders` and `weeklySummary` are stored preferences only, and
  the only send path that exists today is the manual test notification. The UI says as much
  ("Saved preference is separate from browser push permission"), and the service worker is
  deliberately not the source of scheduled reminders.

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
current shape (`/home`, `/offline`, `/shared/[token]`), so existing PWA shortcuts and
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
  (`src/lib/diary/auto-log.ts`, unit tested). The meal is inherited from the entry logged in the
  previous hour (`mealForScan`), so the second dish of one sitting stays in breakfast instead of
  jumping to lunch when the clock crosses a bucket boundary mid-meal; with no entry inside that
  window, or after a retry of the scan itself, it falls back to the clock bucket from `mealForDate`.
  The window is purely time-based and intentionally crosses local midnight. `FAILED`/`CANCELLED`
  scans therefore have no entry and are surfaced as "needs attention" cards on the diary day view
  instead of as food.
- **Editing nutrition edits the entry, not the scan.** `PATCH /api/food-log/[entryId]` applies
  `applyEntryEdit` (`src/lib/diary/edit.ts`, shared with the form so both cannot drift): an amount
  change rescales the snapshot, an explicitly supplied nutrient wins verbatim, and a blank value
  means unavailable — never zero. Scan versions stay immutable, which keeps the provenance of every
  number intact, while a share link follows the entry it pinned (see below), so the owner's edits are
  what a visitor reads. `/scans` redirects to the diary history for old links, and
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
  `analyzeWithAI` also caps output tokens; prompt limits live in `buildScanPrompt`.
- **AI-generated content follows the account language.** `buildScanPrompt` takes a `language`
  argument and instructs the model to write `summary`, `healthInsight`, `tags`, and the
  `alternatives[]` copy in that locale. Barcode fallback copy, the weekly insight narrative, and
  push text are all built from the same dictionaries. `PROMPT_VERSION` is bumped whenever those
  rules change so stored scans stay attributable to the prompt that produced them.
- Every screen is translated: marketing (the landing page is also the sign-in screen), offline,
  404/error, onboarding, home, scanner,
  diary (day, entry detail, history), insights, account, help, sessions, targets, and the shared entry
  page. Only raw server-side validation text from Zod (e.g. a per-field "Required") remains in
  English; the surrounding message is translated.
- Non-Latin font fallbacks are appended in `tailwind.config.ts` rather than loaded as a webfont,
  so English rendering is unchanged and no CJK webfont is downloaded.

## Privacy and safety

- AI ratings are estimates, not official Nutri-Score or clinical advice.
- Missing nutrients are stored/displayed as unavailable, never coerced to zero.
- Allergen matching uses ingredient text deterministically; insufficient data is explicitly unknown.
- Scans are private and owner-scoped. Media access requires the owner session.
- **Share links render the pinned diary entry, not a stripped-down card.** `SharedLink` stores the
  `entryId` it was minted from (`POST /api/scans/[scanId]/share`), so `/shared/[token]` reads the
  diary entry — food name, serving, nutrients, meal and time as the owner edited and logged them —
  and renders it with the same view as `/diary/[entryId]` (`src/components/diary/entry-detail-view.tsx`).
  The entry's own `timezone` formats the shown time, so the meal badge and the clock agree. The
  pinned scan version (`SharedLink.version`) still supplies the photo and the read-only analysis, so
  a later retry cannot change what an already distributed link shows; links minted before entry
  pinning fall back to the newest entry of their scan. Deleting the entry ends the link. The view
  takes the edit form, the entry actions, the back arrow and the allergen matching as props, and the
  share page passes none of them: allergen conflicts and the per-alternative matches are removed in
  `withoutOwnerAllergens` (`src/lib/scans/shared.ts`) and the "Allergen conflict" review notes are
  filtered out, so a visitor never learns which allergens the owner avoids.
- **The shared photo is authorized by the token, not a session.** `GET /api/shared/[token]/media`
  checks that the link is still live and that the picture belongs to the scan it pinned, because
  `/api/media/[mediaId]` requires the owner session.
- **Share links advertise themselves to IM crawlers.** `generateMetadata` on `/shared/[token]` uses
  the food name as the title, the stored AI `summary` as the description (falling back to
  food + calories when the scan has none), and `og:image` → the media route with `?og=1`, which
  re-encodes the photo as a 1200×630 JPEG because several IM crawlers (WeChat, Line) do not render
  WebP. `metadataBase` comes from `NEXT_PUBLIC_APP_URL` (falling back to `AUTH_URL`); a crawler
  cannot resolve a relative image URL. The link stays `noindex`, and a revoked or expired token
  returns metadata that names neither the food nor an image.
- Share links expose one food's record — nutrition, photo, AI analysis, and who shared it (display
  name and avatar, read from `User.name`/`User.image`) — without the rest of the profile, diary, or
  chat data. Nothing else from the owner's account is readable through the token.
- Offline support is read-only. `public/sw.js` precaches the offline page (plus the hashed build
  chunks it needs) and never caches documents or authenticated API responses, so nothing
  user-specific survives a sign-out.
- **The service worker updates itself.** `sw.js` calls `skipWaiting()` on install and
  `clients.claim()` on activate, and `next.config.ts` serves it with `Cache-Control: no-store` so
  the browser can never answer an update check from its own HTTP cache. `PwaRegistration`
  (`src/components/pwa-registration.tsx`) registers it with `updateViaCache: "none"` — except in
  development, where it registers nothing and unregisters a worker left by a local production run —
  and calls
  `registration.update()` every 30 minutes, on foreground and when connectivity returns, because
  browsers otherwise only re-check the script on a full navigation (throttled to roughly once a
  day). When a new worker takes control the page reloads — deferred until the tab is hidden, so an
  in-flight scan upload or a half-filled diary form is never discarded. **Every build is a new
  worker**, because a browser only installs a script whose bytes changed: `scripts/build.mjs` runs
  from `npm run build`, stamps the `BUILD` constant in `public/sw.js` with the same version string
  the app displays (build time plus commit, from `scripts/build-version.mjs`), and hands that
  version to `next build`. A new `BUILD` renames the shell cache, and `activate` prunes the
  previous release's. `VERSION` is still bumped by hand when the precache list or a strategy
  changes.
  `tests/service-worker.test.ts` runs the worker in a fake service-worker scope.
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

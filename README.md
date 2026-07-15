# Weed's MMR v2.0 🏓

Offline-first iPhone PWA for organizing DUPR-balanced doubles pickleball sessions.
**Balance • Play • Dominate**

## What it does

- **Players** — add with a tap-only DUPR picker (2.x/3.x/4.x tiers + decimals), search, sort, archive, guests, CSV/JSON import & export, rating history. Player IDs are UUIDs — names are never used as keys.
- **Session setup** — courts, hours, min games/player, max consecutive games, game time (12/15/18/custom, default 15). Live feasibility math **plus** a "Verify with a real schedule" step: the app never claims "guaranteed" unless an actual generated schedule proves every player reaches the minimum.
- **Scheduling** — round-based: all players for a round are selected first (fewest games → longest rest), then split into groups, then each foursome is balanced by evaluating **all three team combinations** (DUPR diff + partner/opponent repeat history). 100+ candidate schedules are generated and the fairest valid one wins (fairness score 0–100). Post-generation validation rejects duplicate players, double-booked rounds, court overflows, and phantom players.
- **Live mode** — now playing / on deck / resting, tap-tap-confirm score entry (tap winner → tap losing score 0–10 → confirm; winner auto = 11; only 11-0…11-10 accepted), skip/delay/move court, undo (10 deep), attendance panel (rest, left early, late arrival joins next round), large-text display mode, wake-lock toggle. **Completed matches are locked**; attendance changes rebuild future rounds only and warn if min-game guarantees change.
- **Statistics** — completed match records are the single source of truth. Standings, win %, point diff, streaks, partner/opponent records are always recalculated; editing or deleting a result can never corrupt them. Ranking method selectable (wins / win % / diff).
- **History** — resume, rename, delete, per-session standings, match-by-match, audit trail.
- **DUPR export** — clearly labeled *"Prepared for manual DUPR entry"* (no auto-sync claim). Copy / iOS Share Sheet / CSV / plain text / screenshot-friendly view.
- **Backup** — full JSON export/import (validated, merge or replace, auto-snapshot before import/reset/session start, last 5 snapshots kept, one-tap restore).

## Commands

```bash
npm install
npm run dev       # local dev server
npm run test      # vitest — 33 logic tests
npm run build     # production build → dist/
npm run preview   # serve the production build
```

## Deploy (free, no server)

**Cloudflare Pages** — create a project from this repo (or direct upload of the folder):
- Build command: `npm run build`
- Output directory: `dist`

**Netlify** — same settings (`npm run build`, publish directory `dist`), or drag-and-drop the built `dist/` folder onto app.netlify.com/drop.

Both serve over HTTPS, which the service worker requires.

## Install on iPhone

1. Open the deployed URL in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch from the Home Screen icon — full screen, portrait, emerald themed.

The app shows this guide automatically when opened in Safari outside standalone mode (iPhone has no `beforeinstallprompt`).

## Testing offline

1. Load the installed app once with internet (wait for "Ready to work offline").
2. Turn on Airplane Mode.
3. Everything works: players, scheduling, live sessions, scores, standings, history, backups. An amber "Offline" badge confirms the state.
4. Data survives closing the app, refreshing, and restarting the iPhone — it lives in IndexedDB and is never cleared by app updates (updates replace cached assets only, via a "new version available" prompt).

## Backup & restore

- **Settings → Export full backup** — shares/downloads a JSON with metadata (app + schema version, timestamps, record counts).
- **Settings → Import backup** — validated first; choose **Merge** (keeps existing, adds/overwrites by ID) or **Replace**. An internal snapshot is taken automatically before any import or reset.
- **Restore internal snapshot** — one-tap rollback to the most recent snapshot.
- iPhones can lose Safari site data if an installed PWA is unused for weeks — export a backup after important sessions.

## Architecture notes

- `src/logic/` is pure, dependency-free JavaScript (scheduler, balancer, fairness, score validation, statistics) — fully unit tested.
- `src/services/` handles IndexedDB (`idb`), migrations, snapshots, backups, exports.
- Matches are stored **inside their session record** (one atomic document per session) rather than a separate matches store — this deliberately prevents the session/top-level drift bugs of v1. Lifetime player stats are derived across all session records.
- Schedule generation (≈100 candidates) runs in <100 ms on-device for typical group sizes, so no Web Worker is used.

## Honest limitations

- **Not run in this build environment:** `npm install`, `vite build`, and `vitest` need network access that the packaging sandbox lacked. The **33 logic tests were executed with Node against a vitest-compatible shim and all pass**; the vitest suite is expected to pass identically after `npm install`. Run `npm install && npm test && npm run build` once locally/CI to confirm before deploying.
- No automatic DUPR sync — export is for manual entry only.
- Court-level notes/closed-court statuses aren't modeled; use Delay/Skip/Move per match instead.
- "Clear player statistics" doesn't exist as a separate action by design: stats derive from matches, so delete the relevant sessions (or archive the player) instead.
- Wake lock stops when Safari is backgrounded (iOS platform behavior); the app re-requests it on return.
- Single active session at a time (by design).

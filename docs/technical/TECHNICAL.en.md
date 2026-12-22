[Français](../TECHNICAL.md) | **English** | [Español](./TECHNICAL.es.md) | [Italiano](./TECHNICAL.it.md) | [Português](./TECHNICAL.pt.md) | [Türkçe](./TECHNICAL.tr.md) | [Українська](./TECHNICAL.uk.md) | [Русский](./TECHNICAL.ru.md)

[← Back to overview](../readme/README.en.md)

# Kenshi Map MMO — Technical documentation

**Live site:** https://loverdosepeppa.github.io/kenshimapmmo/

Standalone client-side interactive map of the **Kenshi** world, for solo play and sharing bases in multiplayer / MMO play. The app runs entirely in the browser, with no account, no server and no external requests.

## Features

- **304 official Kenshi locations** (8 active categories plus 1 “Shops and traders” category reserved for future data; 9 locations verified individually and 295 based on coordinates extracted from the game), with search, filters, location dots that adapt to zoom, automatic label flipping near map edges and **personal tracking** (colour-coded statuses, custom tags, per-location dimming and opacity, and associated players and factions).
- **Custom markers** (my base, allied base, resources, trade, danger, recruitment, loot, point of interest, and more):
  - 3 geometric shapes, 12 optional icons, dedicated colour palettes (with an automatic light outline on dark colours and a transparent option) and adjustable size;
  - **on-map labels** (above, below or hidden; size, colour and font adjustable globally and per marker);
  - click the map to place a marker, then drag its preview or click again to reposition it; highlight markers from the list or the map;
  - **custom categories**, **custom statuses**, **custom filters**, selectable colours (palette, native picker or hex code), assignment to **players** and **factions**, and multi-criteria sorting.
- **Connect mode:** draw dotted line segments between locations and markers (click or Ctrl+click) to visualise routes or alliances.
- **Official in-game factions:** filter locations by any of **Kenshi’s 58 factions** (major, minor and environmental, keyed as `game:<stringId>`), each with a **racial breakdown in percentages** (sourced from the wiki or estimated) and **hostilities towards races**.
- **Races:** 7 built-in subraces (`greenlander`, `scorchlander`, `shek`, `skeleton`, `hive_prince`, `hive_worker`, `hive_soldier`, with names localised according to the selected Kenshi terminology) plus **custom races** (name and colour); assign a race to each player (`raceId`) and hostile races to each faction (`hostileRaceIds`).
- **One-way diplomacy:** set one faction’s stance towards another (`ally`, `peace`, `neutral`, `war`), with **local overrides** for canonical in-game relations. Highlighting a faction shows **war, ally or peace halos** around the associated factions’ locations on the map. Configure visibility and colours in **Settings → “Races and diplomacy”**.
- **Players, factions and local backups:** dedicated management in the registry and local restore points in IndexedDB, with confirmation before deletion and automatic backup before an import replaces existing data.
- **Local saving and multiplayer sharing:**
  - automatic persistence in IndexedDB (`kenshi-map-user`, Dexie schema **v6** with the `customRaces` and `diplomacyRelations` tables), with cross-tab synchronisation (`BroadcastChannel`), conflict resolution and a full rewrite if the database is deleted while the app is in use;
  - **versioned JSON export and import (`schemaVersion: 7`, backwards-compatible with v1 to v6)**, available as soon as any personal data exists (markers, location tracking, custom categories, statuses or filters, players, factions, custom races or diplomatic relations).
- **Full, independent customisation** (saved locally without affecting your data):
  1. **Interface language** (11 locales loaded on demand, with browser detection and an `en-GB` fallback): `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR`, with a built-in **user guide (Help)**.
  2. **Kenshi terminology:** original English names or the game's official translations (loaded on demand).
  3. **Visual theme:** 8 complete CSS themes plus a **custom theme builder** (colours, opacity, corner rounding, font and contrast preview).
  4. **Fonts by area:** 6 freely licensed, self-hosted fonts that can be set independently for 6 areas.
  5. **Map appearance:** 5 aligned map backgrounds (WebP 4096×4096).
  6. **Icon packs:** 5 built-in packs (Kenshi by default, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG) plus a **custom pack builder** and per-category colours.
  7. **Labels and colours:** default label style, colours for custom statuses and filters, and opacity of dimmed locations.
  8. **Keyboard shortcuts:** customisable from a browser-compatible allowlist; can be disabled and reset.

## Technology and architecture

- **Stack:** React 19, strict TypeScript (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (pinned to `4.4.0`), Dexie (IndexedDB), Zustand, Zod (`jitless`, compatible with a strict CSP), Vitest, `fake-indexeddb`, ESLint and Prettier.
- **`src/` layout:**
  - `src/app/` — main layout (`AppLayout`), coordination of detail cards and global shortcuts;
  - `src/data/game/` — read-only official game data (`locations.json`, `nomenclature.json`, categories), **strictly separated** from personal markers (enforced by ESLint);
  - `src/map/` — normalised coordinate conversions `{ u, v } ∈ [0, 1]` (`coords.ts`) and an isolated viewport engine (`viewport/`: counter-scaling, dot sizing and label flipping applied directly to the DOM without React rendering);
  - `src/layers/` — layers declared in `registry.ts` (background, game locations, connecting lines, personal markers);
  - `src/features/` — feature modules (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`);
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## JSON export format (`schemaVersion: 7`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 7,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "customFilters": ["Escouade Nord"],
  "customCategories": ["Mine de fer"],
  "customStatuses": ["Active"],
  "locationAnnotations": [
    {
      "locationId": "loc-18919-newwworld-mod--510_29",
      "status": "visited",
      "tags": ["Escouade Nord"],
      "dimmed": false,
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "players": [
    {
      "id": "player-1",
      "name": "Bip",
      "factionId": "faction-1",
      "raceId": "shek",
      "locationRefs": [],
      "notes": "",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "factions": [
    {
      "id": "faction-1",
      "name": "Guilde libre",
      "color": "#b4532a",
      "description": "",
      "hostileRaceIds": ["skeleton", "race-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "customRaces": [
    {
      "id": "race-1",
      "name": "Nomade des dunes",
      "color": "#6a9e5f",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "diplomacyRelations": [
    {
      "id": "faction-1->game:defaultEmpireFactionSID",
      "fromFactionId": "faction-1",
      "toFactionId": "game:defaultEmpireFactionSID",
      "stance": "war",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "markers": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "Avant-poste",
      "description": "",
      "position": { "u": 0.5, "v": 0.5 },
      "shape": "circle",
      "color": "#d94b3d",
      "size": 18,
      "category": "base",
      "status": "none",
      "icon": "home",
      "iconColor": "#f5f5f5",
      "tags": ["Escouade Nord"],
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ]
}
```

The `u` and `v` positions are normalised coordinates in `[0, 1]`, independent of the map background. Files with `schemaVersion` 1 to 6 are automatically migrated to version 7 on import. `customRaces` and `diplomacyRelations` are omitted when empty. `raceId` and `hostileRaceIds` accept built-in or custom race IDs. A diplomatic relation is **directional** (`fromFactionId` → `toFactionId`, ID `from->to`) and can target a personal or official faction (`game:<stringId>`). `customFilters` and `customCategories` are omitted when empty. `category` is either a built-in ID (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) or a custom category name, which is automatically added to `customCategories` on import.

## Prerequisites and installation

- **Node.js ≥ 22.12** (see `.nvmrc`) and npm.
- A local HTTP server is required: browser ES modules do not support opening the app directly via `file://`.

```bash
npm ci
npm run dev
```

## Verified commands

| Command                | Purpose                                            |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Local development server (`http://localhost:5173`) |
| `npm run build`        | TypeScript check (`tsc -b`) and production build   |
| `npm run preview`      | Local preview of the `dist/` directory             |
| `npm run typecheck`    | Type checking (`tsc -b`)                           |
| `npm run lint`         | ESLint static analysis (`--max-warnings 0`)        |
| `npm test`             | Vitest unit test suite                             |
| `npm run format:check` | Prettier formatting check                          |
| `npm run check`        | Runs `typecheck`, `lint` and `test` in sequence    |

## Publishing to GitHub Pages

The repository includes two GitHub Actions workflows:

- `.github/workflows/ci.yml` — runs formatting, type checks, lint, unit tests and the build on every pull request;
- `.github/workflows/deploy-pages.yml` — checks and automatically publishes `dist/` to GitHub Pages on every push to `main` (enable _Settings → Pages → Source: GitHub Actions_).

The app is built with `base: './'` and strictly relative paths, so it works both at the root of a domain and under a subpath such as `https://<utilisateur>.github.io/<depot>/`.

> **Note on local data:** on GitHub Pages (`<utilisateur>.github.io`), projects published under the same account share a browser origin. Export your data to JSON regularly to keep a copy outside the browser.

## Compatibility

Tested on **Chromium** (Chrome, Edge, Opera, Brave) and **Firefox** at desktop sizes (1024×600 to 1920×1080) and compact sizes (mobile drawer below 768 px). Safari and iOS are not covered by automated tests.

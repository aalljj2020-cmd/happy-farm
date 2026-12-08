# Developer Architecture & Handoff Guide (v2)

This document is written for any developer (or AI assistant) continuing work on **Happy Farm (المزرعة السعيدة)** in another workspace or transitioning it into a full native mobile app (APK / iOS).

---

## 1. Module Architecture (`window.HappyFarm`)

- **No-Build Classic Script Architecture:** Every module under `src/` is wrapped in an IIFE `(function (HF) { 'use strict'; ... })(window.HappyFarm = window.HappyFarm || {});` and loaded in order via `<script defer>` in `index.html`.
  **Why:** Guarantees identical execution over `file://` (double-click), GitHub Pages (`https://`), and Capacitor Android WebView (`https://localhost`) with zero CORS or bundler setup.
- **Layer Boundaries:**
  - `src/config/gameData.js` (`HF.Data`): Catalogs for `CROPS`, `TREES`, `PRODUCTS`, `ANIMALS`, `RECIPES`, `FERTILIZERS`, `DECORATIONS`, `NEIGHBORS`, `DAILY_REWARDS`, `QUESTS`, `PLOT_UNLOCK_COSTS`, and `LEVEL_XP_TABLE`.
  - `src/services/storage.js` (`HF.Storage`): `localStorage` persistence (`happy_farm_save_v1`) + backup export/import. Swap here for `@capacitor/preferences` or SQLite.
  - `src/services/audio.js` (`HF.Audio`): Web Audio API procedural SFX + `navigator.vibrate`. Swap here for `@capacitor/haptics`.
  - `src/engine/gameState.js` (`HF.State`): Pure JSON state model (v2), automatic v1 -> v2 save migration in `sanitizeState`, offline elapsed simulation (`advanceSimulation`), and level-up math.
  - `src/engine/actions.js` (`HF.Actions`): Pure gameplay actions returning `{ ok, message?, effect? }`.
  - `src/ui/svgArt.js` (`HF.Art`): Painted images from `images/` (built from `assets/raw/` by `python3 tools/build_images.py`), with SVG for what is not painted yet. Exclude `assets/raw/` when packaging an APK.
  - `src/ui/renderer.js` (`HF.UI`): Isometric farm scene, field menu, seed sheet, 1s timer updates (`updateTimersOnly`), and modals.
  - `src/ui/input.js` (`HF.Input`): Unified Mouse & Touch controller (pan/pinch camera, plow/move modes, swipe tools; hit-testing via `HF.UI.worldToTile`).
  - `src/main.js` (`HF.App`): Boot, 1s tick, 5s autosave, `visibilitychange` / `pagehide` hooks.

---

## 2. Game State Schema (`version: 3`)

Key top-level properties in saved JSON:
- `coins`, `gems`, `level`, `xp`
- `paidSlots`: fields the player may place without paying again
- `plots[]` (placed fields; v1/v2 saves are migrated): `{ id, gx, gy, status: 'plowed'|'growing'|'ready', cropId, watered, issue: null|'weed'|'bug', issueChecked, progressSec }`
- `trees[]`: `{ uid, typeId, status: 'growing'|'ready', progressSec }`
- `animals[]`: `{ uid, typeId, status: 'hungry'|'producing'|'ready', progressSec }`
- `kitchenQueue[]`: `{ uid, recipeId, status: 'crafting'|'ready', progressSec }`
- `barn`: `{ [itemId]: number }`
- `fertilizers`: `{ normal: number, super: number }`
- `decorations`: `{ scarecrow, well, windmill, doghouse }`
- `daily`: `{ lastClaimDayKey: 'YYYY-MM-DD' | null, streak: number }`
- `neighborCooldowns`: `{ [neighborId]: { helpAt: number, stealAt: number } }`
- `orders[]`, `claimedQuests`, `stats`, `ui`, `settings`, `lastTickAt`

---

## 3. Extension Recipes

1. **Add Crop / Tree / Animal / Recipe / Decoration:** Add entry in `src/config/gameData.js` and matching SVG in `src/ui/svgArt.js`.
2. **Add Real Backend / Cloud Save / Social Neighbors:** Replace `HF.Storage` and `HF.Actions.visitNeighbor` with API calls while keeping the UI contract intact.
3. **Package Android APK:** See `README.md` Capacitor steps and `capacitor.config.json`. (Move static web assets into `www/` and update `"webDir": "www"` once `node_modules` / `android` are added.)

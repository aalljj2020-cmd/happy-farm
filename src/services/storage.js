/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Persistence & Storage Service
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - All save/load operations pass through this adapter (`HF.Storage`).
 * - Currently uses `window.localStorage` with an in-memory fallback if storage
 *   is restricted (e.g. strict private browsing).
 * - APK / CAPACITOR MIGRATION GUIDE:
 *   When wrapping this project as an Android APK with Capacitor:
 *   1. Install `@capacitor/preferences` (or `@capacitor-community/sqlite`).
 *   2. Replace or wrap `saveState` / `loadState` below with async Preferences
 *      calls (or mirror writes to both localStorage and Capacitor Preferences).
 *   3. No engine or UI code needs to change if you keep this public API!
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const STORAGE_KEY = 'happy_farm_save_v1';
  let memoryFallback = null;

  /**
   * Checks whether localStorage is readable and writable.
   * @returns {boolean}
   */
  function isLocalStorageAvailable() {
    try {
      const testKey = '__hf_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Persists the full game state snapshot.
   * @param {object} state
   * @returns {boolean}
   */
  function saveState(state) {
    try {
      const payload = JSON.stringify(state);
      memoryFallback = payload;
      if (isLocalStorageAvailable()) {
        window.localStorage.setItem(STORAGE_KEY, payload);
      }
      return true;
    } catch (err) {
      console.warn('[Storage] Failed to save state:', err);
      return false;
    }
  }

  /**
   * Loads the saved game state snapshot, or null if none exists / corrupted.
   * @returns {object | null}
   */
  function loadState() {
    try {
      let raw = null;
      if (isLocalStorageAvailable()) {
        raw = window.localStorage.getItem(STORAGE_KEY);
      }
      if (!raw) raw = memoryFallback;
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (err) {
      console.warn('[Storage] Failed to load state:', err);
      return null;
    }
  }

  /**
   * Clears saved progress completely (used for "Reset Farm").
   */
  function clearState() {
    memoryFallback = null;
    try {
      if (isLocalStorageAvailable()) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (err) {
      console.warn('[Storage] Failed to clear state:', err);
    }
  }

  /**
   * Exports current state as a formatted JSON string for backup/sharing.
   * @param {object} state
   * @returns {string}
   */
  function exportBackup(state) {
    return JSON.stringify(state, null, 2);
  }

  /**
   * Validates and parses an imported JSON backup string.
   * @param {string} jsonText
   * @returns {object | null}
   */
  function parseBackup(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object') return null;
      if (!Array.isArray(parsed.plots) || typeof parsed.coins !== 'number') {
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  HF.Storage = {
    STORAGE_KEY,
    saveState,
    loadState,
    clearState,
    exportBackup,
    parseBackup,
  };
})(window.HappyFarm = window.HappyFarm || {});

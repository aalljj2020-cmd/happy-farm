/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Application Entry Point & Lifecycle Loop
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Boots the game state from `HF.Storage`, catches up any offline elapsed
 *   time via `HF.State.advanceSimulation`, binds UI + Input, and drives the
 *   1-second simulation tick and periodic auto-save.
 * - Listens to `visibilitychange` and `pagehide` so progress is saved reliably
 *   on mobile browsers and Android WebView / Capacitor lifecycle events.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const DEV_RESET_BUILD = 'soil-bubble-cancel-buildings-upper-v6';
  let state = null;
  let tickTimer = null;
  let autosaveTimer = null;

  function getState() {
    return state;
  }

  function handleStateChanged(actionResult) {
    HF.State.advanceSimulation(state, Date.now());
    HF.UI.renderAll(state);
    HF.Storage.saveState(state);

    if (actionResult) {
      if (!actionResult.ok && actionResult.message) {
        HF.UI.showToast(actionResult.message, 'error');
      } else if (actionResult.ok) {
        if (actionResult.effect && typeof actionResult.effect.plotIndex === 'number' && actionResult.effect.label) {
          HF.UI.showPlotPopup(actionResult.effect.plotIndex, actionResult.effect.label, actionResult.effect.type);
        }
        if (actionResult.effect && actionResult.effect.leveledUp) {
          HF.UI.showToast(`🎉 ارتقيت إلى المستوى ${actionResult.effect.newLevel}! حصلت على مكافأة عملات!`, 'success');
        } else if (actionResult.message) {
          HF.UI.showToast(actionResult.message, 'success');
        }
      }
    }
  }

  function resetToFreshState() {
    state = HF.State.createInitialState();
    HF.Storage.saveState(state);
    HF.UI.renderAll(state);
  }

  function boot() {
    HF.UI.cacheElements();

    // Every developer build starts with a clean farm; only the game save key is cleared.
    try {
      const previousBuild = window.localStorage.getItem('happy_farm_dev_reset_build');
      if (previousBuild !== DEV_RESET_BUILD) {
        HF.Storage.clearState();
        window.localStorage.setItem('happy_farm_dev_reset_build', DEV_RESET_BUILD);
      }
    } catch (_) {
      HF.Storage.clearState();
    }
    const loaded = HF.Storage.loadState();
    state = loaded ? HF.State.sanitizeState(loaded) : HF.State.createInitialState();

    // Catch up offline progress since last session
    HF.State.advanceSimulation(state, Date.now());
    HF.UI.renderAll(state);

    HF.Input.initInput(getState, handleStateChanged);

    // 1-second simulation tick
    tickTimer = window.setInterval(() => {
      HF.State.advanceSimulation(state, Date.now());
      HF.UI.updateTimersOnly(state);
    }, 1000);

    // Auto-save every 5 seconds
    autosaveTimer = window.setInterval(() => {
      HF.Storage.saveState(state);
    }, HF.Data.GAME_CONFIG.AUTOSAVE_INTERVAL_MS);

    // Save when tab goes background / mobile app minimizes, catch up when returning
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        HF.Storage.saveState(state);
      } else {
        HF.State.advanceSimulation(state, Date.now());
        HF.UI.renderAll(state);
      }
    });

    window.addEventListener('pagehide', () => {
      HF.Storage.saveState(state);
    });
  }

  HF.App = {
    boot,
    getState,
    resetToFreshState,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HappyFarm = window.HappyFarm || {});

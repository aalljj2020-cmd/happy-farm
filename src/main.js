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
    HF.State.applyDevMode(state);
    HF.State.advanceSimulation(state, Date.now());
    HF.UI.renderAll(state);
    HF.Storage.saveState(state);

    if (actionResult) {
      if (!actionResult.ok && actionResult.message) {
        HF.UI.showToast(actionResult.message, 'error');
      } else if (actionResult.ok) {
        const eff = actionResult.effect;
        if (eff) {
          let fx = eff.x;
          let fy = eff.y;
          if (!Number.isFinite(fx) && typeof eff.plotIndex === 'number') {
            const p = state.plots.find((pl) => pl.index === eff.plotIndex);
            if (p) { fx = p.x; fy = p.y; }
          }
          if (Number.isFinite(fx) && Number.isFinite(fy)) {
            if (eff.burstColor && HF.UI.spawnBurst) {
              HF.UI.spawnBurst(fx, fy, eff.burstColor, eff.burstCount || 12);
            }
            if (eff.floatText && HF.UI.spawnFloatingText) {
              HF.UI.spawnFloatingText(fx, fy - 14, eff.floatText, eff.floatColor || '#fff59d');
            }
            if (eff.leveledUp && HF.UI.spawnBurst && HF.UI.spawnFloatingText) {
              HF.UI.spawnBurst(fx, fy - 10, '#ffe066', 24);
              HF.UI.spawnFloatingText(fx, fy - 34, `🎉 مستوى ${eff.newLevel}!`, '#ffe066');
            }
          } else if (typeof eff.plotIndex === 'number' && eff.label) {
            HF.UI.showPlotPopup(eff.plotIndex, eff.label, eff.type);
          }
          if (eff.leveledUp) {
            HF.UI.showToast(`🎉 ارتقيت إلى المستوى ${eff.newLevel}! حصلت على مكافأة عملات!`, 'success');
          } else if (actionResult.message) {
            HF.UI.showToast(actionResult.message, 'success');
          }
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

  function importState(rawState) {
    state = HF.State.sanitizeState(rawState);
    HF.State.advanceSimulation(state, Date.now());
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
    importState,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HappyFarm = window.HappyFarm || {});

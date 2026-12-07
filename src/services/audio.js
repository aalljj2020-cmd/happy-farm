/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Procedural Audio & Haptics Service
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Uses the browser's native Web Audio API to synthesize cozy farm sound
 *   effects with ZERO external MP3/WAV files (works 100% offline & in APK).
 * - Uses `navigator.vibrate` for subtle mobile touch haptics when enabled.
 * - APK / CAPACITOR MIGRATION GUIDE:
 *   You can optionally swap `haptic()` to use `@capacitor/haptics` for richer
 *   iOS/Android native feedback without changing callers.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  let audioCtx = null;

  function ensureContext() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    return audioCtx;
  }

  /**
   * Plays a quick synthesized tone envelope.
   */
  function tone(freqStart, freqEnd, durationSec, type, volume, delaySec) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (delaySec || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /**
   * Triggers subtle device vibration on mobile devices if enabled.
   * @param {number|number[]} pattern
   */
  function haptic(pattern, enabled) {
    if (!enabled) return;
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {
      // Ignore if blocked by browser policy
    }
  }

  /**
   * Plays a named game sound effect if sound is enabled in settings.
   * @param {'tap'|'plow'|'plant'|'water'|'harvest'|'coin'|'levelup'|'error'|'animal'} name
   * @param {object} settings
   */
  function play(name, settings) {
    const soundOn = !settings || settings.soundEnabled !== false;
    const hapticsOn = !settings || settings.hapticsEnabled !== false;

    if (name === 'harvest' || name === 'levelup' || name === 'coin') {
      haptic(name === 'levelup' ? [25, 40, 35] : 14, hapticsOn);
    } else if (name === 'plow' || name === 'plant' || name === 'water') {
      haptic(8, hapticsOn);
    }

    if (!soundOn) return;

    switch (name) {
      case 'tap':
        tone(520, 420, 0.05, 'triangle', 0.07);
        break;
      case 'plow':
        tone(160, 95, 0.11, 'triangle', 0.14);
        break;
      case 'plant':
        tone(340, 520, 0.09, 'sine', 0.1);
        break;
      case 'water':
        tone(440, 760, 0.09, 'sine', 0.08);
        tone(620, 920, 0.1, 'sine', 0.06, 0.05);
        break;
      case 'harvest':
        tone(520, 780, 0.1, 'triangle', 0.12);
        tone(780, 1040, 0.12, 'triangle', 0.1, 0.06);
        break;
      case 'coin':
        tone(987, 987, 0.07, 'sine', 0.1);
        tone(1318, 1318, 0.16, 'sine', 0.11, 0.06);
        break;
      case 'animal':
        tone(420, 560, 0.09, 'triangle', 0.1);
        tone(560, 460, 0.11, 'triangle', 0.09, 0.08);
        break;
      case 'levelup':
        tone(523, 523, 0.12, 'triangle', 0.13, 0);
        tone(659, 659, 0.12, 'triangle', 0.13, 0.1);
        tone(784, 784, 0.14, 'triangle', 0.14, 0.2);
        tone(1046, 1046, 0.28, 'triangle', 0.15, 0.32);
        break;
      case 'error':
        tone(220, 150, 0.12, 'sawtooth', 0.06);
        break;
      default:
        break;
    }
  }

  HF.Audio = {
    play,
  };
})(window.HappyFarm = window.HappyFarm || {});

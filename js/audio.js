/* ==========================================================
   Modul Audio Sintetis Offline (Web Audio API)
   Lab Maya GLB & GLBB — Kompatibel Chrome 64+ / Safari 12+
   ========================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "lab_glb_glbb_audio_muted";
  var ctx = null;
  var masterGain = null;
  var muted = false;
  var unlocked = false;
  var lastPlayedAt = {};

  /* ---------------- Utilitas Aman ES5 ---------------- */

  function readSavedMute() {
    if (window.LabApp && window.LabApp.state && typeof window.LabApp.state.audioMuted === "boolean") {
      return window.LabApp.state.audioMuted;
    }
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function writeSavedMute(val) {
    if (window.LabApp && window.LabApp.state) {
      var changed = window.LabApp.state.audioMuted !== val;
      window.LabApp.state.audioMuted = val;
      if (changed && typeof window.LabApp.persistState === "function") {
        window.LabApp.persistState();
      }
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, val ? "1" : "0");
    } catch (e) {
      /* Fallback diam-diam ke variabel memori bila storage diblokir iframe */
    }
  }

  function ensureContext() {
    if (muted || document.hidden) return null;

    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    try {
      if (!ctx) {
        ctx = new AC();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0.0001 : 0.9;
        masterGain.connect(ctx.destination);
      }

      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        var res = ctx.resume();
        /* Safari 12+ terkadang mengembalikan undefined, bukan Promise */
        if (res && typeof res.catch === "function") {
          res.catch(function () {});
        }
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function canPlay(tag, minGapMs) {
    var now = Date.now();
    var prev = lastPlayedAt[tag] || 0;
    if (now - prev < minGapMs) return false;
    lastPlayedAt[tag] = now;
    return true;
  }

  /* Pemutaran satu nada dengan envelope lembut & auto-disconnect node */
  function scheduleTone(freq, delaySec, durationSec, type, peakGain) {
    var audio = ensureContext();
    if (!audio || !masterGain) return;

    try {
      var now = Math.max(audio.currentTime || 0, 0);
      var start = now + (delaySec || 0);
      var dur = Math.max(durationSec || 0.1, 0.018);
      var attack = Math.min(0.006, dur * 0.25);
      var peak = Math.max(peakGain || 0.06, 0.001);

      var osc = audio.createOscillator();
      var gain = audio.createGain();

      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.onended = function () {
        try { osc.disconnect(); } catch (e1) {}
        try { gain.disconnect(); } catch (e2) {}
      };

      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch (e) {
      /* Abaikan kegagalan audio agar tidak mengganggu simulasi */
    }
  }

  /* Buka kunci AudioContext pada gestur pertama pengguna (iOS / Safari 12+ / IFP Android) */
  function unlockOnGesture() {
    if (unlocked) return;
    unlocked = true;

    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !muted) {
      var audio = ensureContext();
      if (audio) {
        try {
          var buf = audio.createBuffer(1, 1, 22050);
          var src = audio.createBufferSource();
          src.buffer = buf;
          src.connect(audio.destination);
          if (typeof src.start === "function") src.start(0);
        } catch (e) {}
      }
    }

    removeUnlockListeners();
  }

  var unlockEvents = ["pointerdown", "touchstart", "mousedown", "keydown"];

  function removeUnlockListeners() {
    for (var i = 0; i < unlockEvents.length; i++) {
      document.removeEventListener(unlockEvents[i], unlockOnGesture, true);
    }
  }

  function addUnlockListeners() {
    for (var i = 0; i < unlockEvents.length; i++) {
      try {
        document.addEventListener(unlockEvents[i], unlockOnGesture, { capture: true, passive: true });
      } catch (e) {
        document.addEventListener(unlockEvents[i], unlockOnGesture, true);
      }
    }
  }

  function handleVisibilityChange() {
    if (!ctx) return;
    try {
      if (document.hidden) {
        if (ctx.state === "running" && typeof ctx.suspend === "function") {
          var sp = ctx.suspend();
          if (sp && typeof sp.catch === "function") sp.catch(function () {});
        }
      } else if (!muted && ctx.state === "suspended" && typeof ctx.resume === "function") {
        var rp = ctx.resume();
        if (rp && typeof rp.catch === "function") rp.catch(function () {});
      }
    } catch (e) {}
  }

  /* ---------------- API Publik ---------------- */

  function setMuted(val) {
    muted = Boolean(val);
    writeSavedMute(muted);
    if (ctx && masterGain) {
      try {
        var t = Math.max(ctx.currentTime || 0, 0);
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.9, t);
      } catch (e) {}
    }
    if (!muted) {
      ensureContext();
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function toggle() {
    return setMuted(!muted);
  }

  function click() {
    if (muted || !canPlay("click", 28)) return;
    scheduleTone(540, 0, 0.055, "triangle", 0.045);
  }

  function correct() {
    if (muted || !canPlay("correct", 80)) return;
    scheduleTone(523.25, 0, 0.11, "sine", 0.075);      /* C5 */
    scheduleTone(659.25, 0.095, 0.19, "sine", 0.075);  /* E5 */
  }

  function wrong() {
    if (muted || !canPlay("wrong", 80)) return;
    scheduleTone(235, 0, 0.13, "triangle", 0.065);
    scheduleTone(185, 0.11, 0.18, "sawtooth", 0.032);
  }

  function complete() {
    if (muted || !canPlay("complete", 180)) return;
    scheduleTone(523.25, 0, 0.14, "triangle", 0.065);      /* C5 */
    scheduleTone(659.25, 0.11, 0.14, "triangle", 0.065);   /* E5 */
    scheduleTone(783.99, 0.22, 0.16, "triangle", 0.065);   /* G5 */
    scheduleTone(1046.5, 0.34, 0.28, "sine", 0.06);        /* C6 */
  }

  function record() {
    if (muted || !canPlay("record", 90)) return;
    scheduleTone(698.46, 0, 0.08, "triangle", 0.055);      /* F5 */
    scheduleTone(880.0, 0.07, 0.14, "sine", 0.06);         /* A5 */
  }

  function tick() {
    if (muted || !canPlay("tick", 65)) return;
    scheduleTone(1180, 0, 0.022, "square", 0.018);
  }

  function stop() {
    if (muted || !canPlay("stop", 120)) return;
    scheduleTone(310, 0, 0.07, "sine", 0.05);
    scheduleTone(220, 0.055, 0.12, "triangle", 0.045);
  }

  function syncFromApp() {
    muted = readSavedMute();
    if (ctx && masterGain) {
      try {
        masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.9, Math.max(ctx.currentTime || 0, 0));
      } catch (e) {}
    }
  }

  /* Inisialisasi */
  muted = readSavedMute();
  addUnlockListeners();
  document.addEventListener("visibilitychange", handleVisibilityChange);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncFromApp);
  } else {
    syncFromApp();
  }

  window.LabAudio = {
    click: click,
    correct: correct,
    wrong: wrong,
    complete: complete,
    record: record,
    tick: tick,
    stop: stop,
    unlock: unlockOnGesture,
    setMuted: setMuted,
    isMuted: isMuted,
    toggle: toggle,
    syncFromApp: syncFromApp
  };
})();

/* ==========================================================
   Pengendali Utama SPA, Scaler 16:9 IFP & State Global
   Lab Maya GLB & GLBB — Kompatibel Chrome 64+ / Safari 12+
   ========================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "lab_glb_glbb_state_v1";
  var LEGACY_AUDIO_KEY = "lab_glb_glbb_audio_muted";

  var STEPS = [
    { id: "cover", label: "Laman Muka" },
    { id: "panduan", label: "Panduan & Teori" },
    { id: "simulasi", label: "Simulasi" },
    { id: "lkpd", label: "LKPD & Evaluasi" },
    { id: "kreator", label: "Identitas Kreator" }
  ];

  var statusTimer = null;
  var resizeTimer = null;
  var confirmCallback = null;
  var lastFocusedEl = null;

  /* ---------------- Utilitas Aman ES5 & Anti-XSS ---------------- */

  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function escapeHtml(text) {
    var safe = text == null ? "" : String(text);
    return safe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeSave(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      /* Fallback diam-diam ke state memori saat storage dibatasi iframe sandbox */
      return false;
    }
  }

  function safeLoad(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function loadInitialState() {
    var saved = safeLoad(STORAGE_KEY, null);
    var base = {
      currentStepIndex: 0,
      visitedSteps: { cover: true },
      subPageIndex: {},
      simulation: {},
      observations: [],
      reflections: {},
      quizAnswers: {},
      audioMuted: false
    };

    if (isPlainObject(saved)) {
      if (isPlainObject(saved.visitedSteps)) {
        base.visitedSteps = saved.visitedSteps;
        base.visitedSteps.cover = true;
      }
      if (isPlainObject(saved.subPageIndex)) {
        for (var k in saved.subPageIndex) {
          if (
            Object.prototype.hasOwnProperty.call(saved.subPageIndex, k) &&
            k !== "__proto__" &&
            k !== "constructor" &&
            k !== "prototype"
          ) {
            var idx = Number(saved.subPageIndex[k]);
            if (isFinite(idx) && idx >= 0) {
              base.subPageIndex[k] = Math.floor(idx);
            }
          }
        }
      }
      if (isPlainObject(saved.simulation)) {
        base.simulation = saved.simulation;
      }
      if (Array.isArray(saved.observations)) {
        base.observations = saved.observations;
      }
      if (isPlainObject(saved.reflections)) {
        base.reflections = saved.reflections;
      }
      if (isPlainObject(saved.quizAnswers)) {
        base.quizAnswers = saved.quizAnswers;
      }
      if (typeof saved.audioMuted === "boolean") {
        base.audioMuted = saved.audioMuted;
      }
    } else {
      try {
        base.audioMuted = localStorage.getItem(LEGACY_AUDIO_KEY) === "1";
      } catch (e) {
        base.audioMuted = false;
      }
    }

    return base;
  }

  var appState = loadInitialState();

  function persistState() {
    return safeSave(STORAGE_KEY, {
      visitedSteps: appState.visitedSteps,
      subPageIndex: appState.subPageIndex,
      simulation: appState.simulation,
      observations: appState.observations,
      reflections: appState.reflections,
      quizAnswers: appState.quizAnswers,
      audioMuted: Boolean(appState.audioMuted)
    });
  }

  function playSfx(name) {
    if (window.LabAudio && typeof window.LabAudio[name] === "function") {
      window.LabAudio[name]();
    }
  }

  function showStatus(msg, durationMs) {
    var toast = document.getElementById("status-toast");
    if (!toast) return;
    toast.textContent = msg == null ? "" : String(msg);

    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    var ms = typeof durationMs === "number" ? durationMs : 5000;
    if (ms > 0) {
      statusTimer = setTimeout(function () {
        var el = document.getElementById("status-toast");
        if (el) el.textContent = "Siap digunakan.";
        statusTimer = null;
      }, ms);
    }
  }

  /* ---------------- Scaler Panggung 16:9 Fluid (IFP HD/FHD/4K) ---------------- */

  function fitStage16x9() {
    var stage = document.getElementById("lab-stage");
    if (!stage) return;

    var vw = document.documentElement.clientWidth || window.innerWidth;
    var vh = document.documentElement.clientHeight || window.innerHeight;
    var isNarrowPortrait = vw < 640 && vh > vw;

    if (isNarrowPortrait) {
      stage.classList.add("is-compact-portrait");
      stage.style.width = vw + "px";
      stage.style.height = vh + "px";
      stage.style.fontSize = Math.max(13, Math.min(16, vw / 28)).toFixed(2) + "px";
      return;
    }

    stage.classList.remove("is-compact-portrait");
    var targetRatio = 16 / 9;
    var stageW = vw;
    var stageH = stageW / targetRatio;

    if (stageH > vh) {
      stageH = vh;
      stageW = stageH * targetRatio;
    }

    stage.style.width = Math.floor(stageW) + "px";
    stage.style.height = Math.floor(stageH) + "px";

    /* Proporsional: ~16px (1280x720), ~24px (1920x1080), ~48px (3840x2160 IFP 4K) */
    var baseFont = Math.max(12, Math.min(48, stageW / 80));
    stage.style.fontSize = baseFont.toFixed(2) + "px";
  }

  function scheduleRefit(delayMs) {
    fitStage16x9();
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      fitStage16x9();
      resizeTimer = null;
    }, delayMs || 150);
  }

  /* ---------------- Navigasi SPA & Paginasi Sub-Halaman ---------------- */

  function renderSubPage(screenEl, targetIndex) {
    if (!screenEl) return;
    var pages = screenEl.querySelectorAll("[data-subpage]");
    if (pages.length === 0) return;

    var clamped = Math.max(0, Math.min(Number(targetIndex) || 0, pages.length - 1));
    var screenId = screenEl.getAttribute("data-screen");
    if (screenId) {
      appState.subPageIndex[screenId] = clamped;
    }

    for (var i = 0; i < pages.length; i++) {
      pages[i].hidden = i !== clamped;
    }

    var indicator = screenEl.querySelector("[data-page-indicator]");
    if (indicator) {
      indicator.textContent = "Halaman " + (clamped + 1) + " dari " + pages.length;
    }

    var prevBtn = screenEl.querySelector("[data-page-prev]");
    var nextBtn = screenEl.querySelector("[data-page-next]");
    if (prevBtn) prevBtn.disabled = clamped === 0;
    if (nextBtn) nextBtn.disabled = clamped === pages.length - 1;
  }

  function updateStepButtons(activeStepId) {
    var navBtns = document.querySelectorAll(".step-btn[data-go-step]");
    for (var i = 0; i < navBtns.length; i++) {
      var btn = navBtns[i];
      var isActive = btn.getAttribute("data-go-step") === activeStepId;
      if (isActive) {
        btn.classList.add("is-active");
        btn.setAttribute("aria-current", "step");
      } else {
        btn.classList.remove("is-active");
        btn.removeAttribute("aria-current");
      }
    }
  }

  function goToStep(stepId, isUserAction) {
    var index = -1;
    for (var i = 0; i < STEPS.length; i++) {
      if (STEPS[i].id === stepId) {
        index = i;
        break;
      }
    }
    if (index === -1) return;

    appState.currentStepIndex = index;
    appState.visitedSteps[stepId] = true;

    var screens = document.querySelectorAll("[data-screen]");
    for (var j = 0; j < screens.length; j++) {
      var el = screens[j];
      var active = el.getAttribute("data-screen") === stepId;
      el.hidden = !active;
      if (active) {
        renderSubPage(el, appState.subPageIndex[stepId] || 0);
      }
    }

    updateStepButtons(stepId);

    var progressText = document.getElementById("progress-label");
    if (progressText) {
      progressText.textContent = "Langkah " + (index + 1) + " dari " + STEPS.length + ": " + STEPS[index].label;
    }

    persistState();
    fitStage16x9();

    if (isUserAction) {
      playSfx("click");
      showStatus("Membuka " + STEPS[index].label + ".", 3000);
    }
  }

  function findAttrAncestor(node, attrName) {
    var cur = node;
    while (cur && cur !== document) {
      if (cur.nodeType === 1 && cur.hasAttribute(attrName)) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }

  function bindStepDelegation() {
    document.addEventListener("click", function (e) {
      var trigger = findAttrAncestor(e.target, "data-go-step");
      if (!trigger || trigger.disabled) return;
      var targetStep = trigger.getAttribute("data-go-step");
      if (targetStep) {
        goToStep(targetStep, true);
      }
    });
  }

  function bindPaginationControls() {
    var screens = document.querySelectorAll("[data-screen]");
    for (var i = 0; i < screens.length; i++) {
      (function (screenEl) {
        var screenId = screenEl.getAttribute("data-screen");
        var prevBtn = screenEl.querySelector("[data-page-prev]");
        var nextBtn = screenEl.querySelector("[data-page-next]");

        if (prevBtn) {
          prevBtn.addEventListener("click", function () {
            playSfx("click");
            renderSubPage(screenEl, (appState.subPageIndex[screenId] || 0) - 1);
            persistState();
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener("click", function () {
            playSfx("click");
            renderSubPage(screenEl, (appState.subPageIndex[screenId] || 0) + 1);
            persistState();
          });
        }
      })(screens[i]);
    }
  }

  /* ---------------- Kontrol Audio (Mute / Unmute) ---------------- */

  function updateAudioButtonUI(isMuted) {
    var btn = document.getElementById("btn-toggle-audio");
    var lbl = document.getElementById("audio-icon-label");
    if (btn) {
      btn.setAttribute("aria-pressed", isMuted ? "true" : "false");
    }
    if (lbl) {
      lbl.textContent = isMuted ? "Suara: Nonaktif" : "Suara: Aktif";
    }
  }

  function handleAudioToggle() {
    var nextMuted;
    if (window.LabAudio && typeof window.LabAudio.toggle === "function") {
      nextMuted = Boolean(window.LabAudio.toggle());
    } else {
      nextMuted = !appState.audioMuted;
      appState.audioMuted = nextMuted;
      persistState();
    }
    updateAudioButtonUI(nextMuted);

    if (!nextMuted) {
      playSfx("click");
      showStatus("Efek suara diaktifkan.", 3000);
    } else {
      showStatus("Efek suara dimatikan.", 3000);
    }
  }

  function bindAudioControl() {
    var btn = document.getElementById("btn-toggle-audio");
    if (btn) {
      btn.addEventListener("click", handleAudioToggle);
    }
    if (window.LabAudio && typeof window.LabAudio.syncFromApp === "function") {
      window.LabAudio.syncFromApp();
    }
    updateAudioButtonUI(Boolean(appState.audioMuted));
  }

  /* ---------------- Layar Penuh Opsional (Aman Iframe Sandbox) ---------------- */

  function getFullscreenElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function isFullscreenSupported() {
    var enabled =
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      document.mozFullScreenEnabled ||
      document.msFullscreenEnabled;
    if (!enabled) return false;
    var docEl = document.documentElement;
    return Boolean(
      docEl && (
        docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.mozRequestFullScreen ||
        docEl.msRequestFullscreen
      )
    );
  }

  function updateFullscreenButton() {
    var btn = document.getElementById("btn-fullscreen");
    if (!btn) return;
    if (!isFullscreenSupported()) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    var active = Boolean(getFullscreenElement());
    btn.textContent = active ? "Keluar Penuh" : "Layar Penuh";
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  }

  function toggleFullscreen() {
    playSfx("click");
    var btn = document.getElementById("btn-fullscreen");
    if (!isFullscreenSupported()) {
      if (btn) btn.hidden = true;
      showStatus("Mode layar penuh tidak didukung di bingkai ini.", 4000);
      return;
    }

    try {
      var res;
      if (getFullscreenElement()) {
        if (document.exitFullscreen) res = document.exitFullscreen();
        else if (document.webkitExitFullscreen) res = document.webkitExitFullscreen();
        else if (document.mozCancelFullScreen) res = document.mozCancelFullScreen();
        else if (document.msExitFullscreen) res = document.msExitFullscreen();
      } else {
        var docEl = document.documentElement;
        if (docEl.requestFullscreen) res = docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) res = docEl.webkitRequestFullscreen();
        else if (docEl.mozRequestFullScreen) res = docEl.mozRequestFullScreen();
        else if (docEl.msRequestFullscreen) res = docEl.msRequestFullscreen();
      }
      if (res && typeof res.catch === "function") {
        res.catch(function () {
          showStatus("Izin layar penuh ditolak oleh peramban atau iframe.", 4000);
        });
      }
    } catch (e) {
      showStatus("Mode layar penuh tidak tersedia di perangkat ini.", 4000);
    }
  }

  function bindFullscreen() {
    var btn = document.getElementById("btn-fullscreen");
    if (!btn) return;

    updateFullscreenButton();
    btn.addEventListener("click", toggleFullscreen);

    var events = [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange"
    ];
    for (var i = 0; i < events.length; i++) {
      document.addEventListener(events[i], function () {
        updateFullscreenButton();
        scheduleRefit(120);
      });
    }
  }

  /* ---------------- Modal Konfirmasi Inline (Pengganti confirm()) ---------------- */

  function hideInlineConfirm() {
    var modal = document.getElementById("inline-confirm-modal");
    if (!modal) return;
    modal.hidden = true;
    confirmCallback = null;

    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      try { lastFocusedEl.focus(); } catch (e) {}
    }
    lastFocusedEl = null;
  }

  function showInlineConfirm(title, message, onConfirm, confirmLabel, cancelLabel) {
    var modal = document.getElementById("inline-confirm-modal");
    var titleEl = document.getElementById("confirm-title");
    var msgEl = document.getElementById("confirm-message");
    var okBtn = document.getElementById("confirm-ok");
    var cancelBtn = document.getElementById("confirm-cancel");

    if (!modal || !okBtn) {
      if (typeof onConfirm === "function") onConfirm();
      return;
    }

    lastFocusedEl = document.activeElement || null;
    confirmCallback = typeof onConfirm === "function" ? onConfirm : null;

    if (titleEl) titleEl.textContent = title || "Konfirmasi Tindakan";
    if (msgEl) msgEl.textContent = message || "Apakah kamu yakin ingin melanjutkan?";
    okBtn.textContent = confirmLabel || "Ya, Lanjutkan";
    if (cancelBtn) cancelBtn.textContent = cancelLabel || "Batal";

    playSfx("click");
    modal.hidden = false;

    if (cancelBtn && typeof cancelBtn.focus === "function") {
      try { cancelBtn.focus(); } catch (e) {}
    }
  }

  function bindConfirmModal() {
    var modal = document.getElementById("inline-confirm-modal");
    var cancelBtn = document.getElementById("confirm-cancel");
    var okBtn = document.getElementById("confirm-ok");

    if (!modal) return;

    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        playSfx("click");
        hideInlineConfirm();
      });
    }

    if (okBtn) {
      okBtn.addEventListener("click", function () {
        var cb = confirmCallback;
        playSfx("click");
        hideInlineConfirm();
        if (cb) cb();
      });
    }

    modal.addEventListener("click", function (e) {
      if (e.target === modal) {
        playSfx("click");
        hideInlineConfirm();
      }
    });

    document.addEventListener("keydown", function (e) {
      var key = e.key || e.keyCode;
      if ((key === "Escape" || key === "Esc" || key === 27) && !modal.hidden) {
        playSfx("click");
        hideInlineConfirm();
      }
    });
  }

  /* ---------------- Helper Drag Ramah Sentuh & IFP (Safari 12+) ---------------- */

  function attachUniversalDrag(el, options) {
    if (!el) return;
    var opts = options || {};
    var onStart = opts.onStart;
    var onMove = opts.onMove;
    var onDrop = opts.onDrop;
    var active = false;
    var activePointerId = null;
    var activeTouchId = null;
    var startX = 0;
    var startY = 0;

    el.style.touchAction = "none";

    function startDrag(x, y, target, pointerId) {
      if (active) return;
      active = true;
      activePointerId = pointerId;
      startX = x;
      startY = y;
      el.classList.add("is-dragging");
      if (pointerId != null && target && typeof target.setPointerCapture === "function") {
        try { target.setPointerCapture(pointerId); } catch (e) {}
      }
      if (typeof onStart === "function") onStart(x, y, el);
    }

    function moveDrag(x, y) {
      if (!active) return;
      var dx = x - startX;
      var dy = y - startY;
      el.style.transform = "translate3d(" + dx + "px, " + dy + "px, 0)";
      if (typeof onMove === "function") onMove(x, y, dx, dy, el);
    }

    function endDrag(x, y, target, pointerId) {
      if (!active) return;
      active = false;
      activePointerId = null;
      activeTouchId = null;
      el.classList.remove("is-dragging");
      el.style.transform = "";
      if (pointerId != null && target && typeof target.releasePointerCapture === "function") {
        try { target.releasePointerCapture(pointerId); } catch (e) {}
      }
      if (typeof onDrop === "function") onDrop(el, x, y);
    }

    function findTouch(touchList, id) {
      if (!touchList) return null;
      for (var i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === id) return touchList[i];
      }
      return null;
    }

    if (window.PointerEvent) {
      el.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        startDrag(e.clientX, e.clientY, el, e.pointerId);
      });
      el.addEventListener("pointermove", function (e) {
        if (!active || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        moveDrag(e.clientX, e.clientY);
      });
      el.addEventListener("pointerup", function (e) {
        if (!active || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        endDrag(e.clientX, e.clientY, el, e.pointerId);
      });
      el.addEventListener("pointercancel", function (e) {
        if (!active || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        endDrag(e.clientX, e.clientY, el, e.pointerId);
      });
    } else {
      /* Fallback Touch Events (Safari 12 / perangkat sentuh lama) */
      try {
        el.addEventListener("touchstart", function (e) {
          if (active || !e.touches || !e.touches[0]) return;
          var t = e.touches[0];
          activeTouchId = t.identifier;
          startDrag(t.clientX, t.clientY, el, null);
        }, { passive: true });
      } catch (err1) {
        el.addEventListener("touchstart", function (e) {
          if (active || !e.touches || !e.touches[0]) return;
          var t = e.touches[0];
          activeTouchId = t.identifier;
          startDrag(t.clientX, t.clientY, el, null);
        });
      }

      try {
        el.addEventListener("touchmove", function (e) {
          if (!active) return;
          var t = findTouch(e.touches, activeTouchId);
          if (!t) return;
          if (e.cancelable) e.preventDefault();
          moveDrag(t.clientX, t.clientY);
        }, { passive: false });
      } catch (err2) {
        el.addEventListener("touchmove", function (e) {
          if (!active) return;
          var t = findTouch(e.touches, activeTouchId);
          if (!t) return;
          if (e.cancelable) e.preventDefault();
          moveDrag(t.clientX, t.clientY);
        });
      }

      el.addEventListener("touchend", function (e) {
        if (!active) return;
        var t = findTouch(e.changedTouches, activeTouchId) || { clientX: startX, clientY: startY };
        endDrag(t.clientX, t.clientY, el, null);
      });
      el.addEventListener("touchcancel", function (e) {
        if (!active) return;
        var t = findTouch(e.changedTouches, activeTouchId) || { clientX: startX, clientY: startY };
        endDrag(t.clientX, t.clientY, el, null);
      });

      /* Fallback Mouse Events (desktop Safari lama tanpa PointerEvent) */
      function onMouseMove(e) {
        moveDrag(e.clientX, e.clientY);
      }
      function onMouseUp(e) {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        endDrag(e.clientX, e.clientY, el, null);
      }
      el.addEventListener("mousedown", function (e) {
        if (e.button !== 0) return;
        startDrag(e.clientX, e.clientY, el, null);
        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });
    }
  }

  /* ---------------- Helper Audit Zero-Scroll (Tahap 3E) ---------------- */

  function auditNoOverflow() {
    var issues = [];
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var vh = document.documentElement.clientHeight || window.innerHeight;

    if (document.documentElement.scrollHeight > vh + 2 || document.documentElement.scrollWidth > vw + 2) {
      issues.push({
        id: "documentElement",
        overflowY: document.documentElement.scrollHeight - vh,
        overflowX: document.documentElement.scrollWidth - vw
      });
    }

    var targets = document.querySelectorAll(".lab-stage, .stage-body, .screen, .subpage, .subpage-body");
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      var cs = window.getComputedStyle(el);
      if (el.hidden || cs.display === "none" || cs.visibility === "hidden") continue;
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        issues.push({
          id: el.id || el.getAttribute("data-screen") || el.getAttribute("data-subpage") || el.className,
          overflowY: el.scrollHeight - el.clientHeight,
          overflowX: el.scrollWidth - el.clientWidth
        });
      }
    }
    return issues;
  }

  /* ---------------- Inisialisasi & Ekspos API Global ---------------- */

  function init() {
    bindStepDelegation();
    bindPaginationControls();
    bindAudioControl();
    bindFullscreen();
    bindConfirmModal();

    window.addEventListener("resize", function () {
      scheduleRefit(120);
    });
    window.addEventListener("orientationchange", function () {
      scheduleRefit(220);
    });

    fitStage16x9();
    goToStep("cover", false);
  }

  window.LabApp = {
    STEPS: STEPS,
    state: appState,
    fitStage16x9: fitStage16x9,
    goToStep: function (stepId) { goToStep(stepId, false); },
    renderSubPage: renderSubPage,
    persistState: persistState,
    escapeHtml: escapeHtml,
    safeSave: safeSave,
    safeLoad: safeLoad,
    showStatus: showStatus,
    showInlineConfirm: showInlineConfirm,
    hideInlineConfirm: hideInlineConfirm,
    attachUniversalDrag: attachUniversalDrag,
    auditNoOverflow: auditNoOverflow
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

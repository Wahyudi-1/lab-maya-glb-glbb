/* ==========================================================
   Core App Shell — Lab Maya GLB & GLBB (16:9 Fluid IFP Ready)
   Kompatibel: Chrome 64+, Edge 79+, Firefox 67+, Opera 51+, Safari 12+
   ========================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "lab_maya_glb_glbb_state_v1";

  var STEPS = [
    { id: "cover", label: "Laman Muka" },
    { id: "panduan", label: "Panduan & Teori" },
    { id: "simulasi", label: "Simulasi" },
    { id: "lkpd", label: "LKPD & Evaluasi" },
    { id: "kreator", label: "Identitas Kreator" }
  ];

  var appState = {
    currentStepIndex: 0,
    visitedSteps: { cover: true },
    activePanduanTab: "teori",
    subPageIndex: {
      "panduan:teori": 0,
      "panduan:prosedur": 0,
      lkpd: 0
    },
    simulation: null,
    observations: [],
    reflections: {},
    quizAnswers: {},
    audioMuted: false
  };

  var confirmCallback = null;
  var statusTimer = null;

  /* ---------------- Utilitas Keamanan & Penyimpanan ---------------- */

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
      window.localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      /* Fallback ke memori saat sandbox iframe membatasi storage */
    }
  }

  function safeLoad(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function persistState() {
    safeSave(STORAGE_KEY, {
      activePanduanTab: appState.activePanduanTab,
      subPageIndex: appState.subPageIndex,
      audioMuted: appState.audioMuted,
      observations: appState.observations,
      reflections: appState.reflections,
      quizAnswers: appState.quizAnswers
    });
  }

  function hydrateState() {
    var saved = safeLoad(STORAGE_KEY, null);
    if (!saved || typeof saved !== "object") return;
    if (saved.activePanduanTab === "teori" || saved.activePanduanTab === "prosedur") {
      appState.activePanduanTab = saved.activePanduanTab;
    }
    if (saved.subPageIndex && typeof saved.subPageIndex === "object") {
      for (var k in saved.subPageIndex) {
        if (Object.prototype.hasOwnProperty.call(saved.subPageIndex, k)) {
          var v = parseInt(saved.subPageIndex[k], 10);
          if (!isNaN(v) && v >= 0) appState.subPageIndex[k] = v;
        }
      }
    }
    if (typeof saved.audioMuted === "boolean") appState.audioMuted = saved.audioMuted;
    if (Array.isArray(saved.observations)) appState.observations = saved.observations;
    if (saved.reflections && typeof saved.reflections === "object") appState.reflections = saved.reflections;
    if (saved.quizAnswers && typeof saved.quizAnswers === "object") appState.quizAnswers = saved.quizAnswers;
  }

  /* ---------------- Scaler 16:9 Fluid (HD, FHD, 4K IFP & Ponsel) ---------------- */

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
      var compactFont = Math.max(13, Math.min(16, vw / 28));
      stage.style.fontSize = compactFont.toFixed(2) + "px";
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

    /* ~16px pada 1280x720, ~24px pada 1920x1080, ~48px pada 3840x2160 IFP 4K */
    var baseFont = Math.max(12, Math.min(48, stageW / 80));
    stage.style.fontSize = baseFont.toFixed(2) + "px";
  }

  /* ---------------- Status Toast & Dialog Inline ---------------- */

  function showStatus(message) {
    var el = document.getElementById("status-toast");
    if (!el) return;
    el.textContent = String(message || "");
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      el.textContent = "Siap digunakan";
    }, 3500);
  }

  function showInlineConfirm(title, message, onConfirm, confirmLabel) {
    var backdrop = document.getElementById("inline-dialog");
    var titleEl = document.getElementById("dialog-title");
    var msgEl = document.getElementById("dialog-message");
    var confirmBtn = document.getElementById("dialog-btn-confirm");
    if (!backdrop || !titleEl || !msgEl || !confirmBtn) return;

    titleEl.textContent = title || "Konfirmasi";
    msgEl.textContent = message || "Apakah kamu yakin ingin melanjutkan?";
    confirmBtn.textContent = confirmLabel || "Ya, Lanjutkan";
    confirmCallback = typeof onConfirm === "function" ? onConfirm : null;
    backdrop.hidden = false;
    confirmBtn.focus();
  }

  function closeInlineDialog() {
    var backdrop = document.getElementById("inline-dialog");
    if (backdrop) backdrop.hidden = true;
    confirmCallback = null;
  }

  function bindDialog() {
    var backdrop = document.getElementById("inline-dialog");
    var cancelBtn = document.getElementById("dialog-btn-cancel");
    var confirmBtn = document.getElementById("dialog-btn-confirm");

    if (cancelBtn) {
      cancelBtn.addEventListener("click", closeInlineDialog);
    }
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        var cb = confirmCallback;
        closeInlineDialog();
        if (cb) cb();
      });
    }
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target === backdrop) closeInlineDialog();
      });
    }
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.keyCode === 27) && backdrop && !backdrop.hidden) {
        closeInlineDialog();
      }
    });
  }

  /* ---------------- Audio Toggle Hook (Siap Integrasi Tahap 3E) ---------------- */

  function syncAudioButton() {
    var btn = document.getElementById("btn-audio-toggle");
    var lbl = document.getElementById("audio-toggle-label");
    if (!btn) return;
    btn.classList.toggle("is-muted", appState.audioMuted);
    btn.setAttribute("aria-pressed", appState.audioMuted ? "true" : "false");
    if (lbl) lbl.textContent = appState.audioMuted ? "Mati" : "Suara";
    if (window.LabAudio && typeof window.LabAudio.setMuted === "function") {
      window.LabAudio.setMuted(appState.audioMuted);
    }
  }

  function bindAudioButton() {
    var btn = document.getElementById("btn-audio-toggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      appState.audioMuted = !appState.audioMuted;
      syncAudioButton();
      persistState();
      showStatus(appState.audioMuted ? "Suara dinonaktifkan." : "Suara diaktifkan.");
    });
    syncAudioButton();
  }

  /* ---------------- Fullscreen Aman Iframe ---------------- */

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function updateFullscreenLabel() {
    var lbl = document.getElementById("fullscreen-toggle-label");
    if (!lbl) return;
    lbl.textContent = getFullscreenElement() ? "Keluar Penuh" : "Layar Penuh";
  }

  function bindFullscreenButton() {
    var btn = document.getElementById("btn-fullscreen-toggle");
    var stage = document.getElementById("lab-stage");
    if (!btn || !stage) return;

    var enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    var hasReq = Boolean(stage.requestFullscreen || stage.webkitRequestFullscreen);
    if (!enabled || !hasReq) {
      btn.hidden = true;
      return;
    }

    btn.hidden = false;
    btn.addEventListener("click", function () {
      try {
        if (getFullscreenElement()) {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          var target = document.documentElement;
          if (target.requestFullscreen) {
            var promise = target.requestFullscreen();
            if (promise && typeof promise.catch === "function") {
              promise.catch(function () {
                showStatus("Mode layar penuh tidak diizinkan oleh peramban/iframe.");
              });
            }
          } else if (target.webkitRequestFullscreen) {
            target.webkitRequestFullscreen();
          }
        }
      } catch (e) {
        showStatus("Mode layar penuh tidak tersedia pada konteks ini.");
      }
    });

    document.addEventListener("fullscreenchange", function () {
      updateFullscreenLabel();
      fitStage16x9();
    });
    document.addEventListener("webkitfullscreenchange", function () {
      updateFullscreenLabel();
      fitStage16x9();
    });
  }

  /* ---------------- Paginasi Sub-Halaman ---------------- */

  function getActiveScope(screenEl) {
    var panels = screenEl.querySelectorAll("[data-tab-panel]");
    for (var i = 0; i < panels.length; i++) {
      if (!panels[i].hidden) return panels[i];
    }
    var direct = screenEl.querySelector("[data-page-scope]");
    return direct || screenEl;
  }

  function renderSubPage(screenEl, targetIndex) {
    if (!screenEl) return;
    var scope = getActiveScope(screenEl);
    var pages = scope.querySelectorAll("[data-subpage]");
    if (pages.length === 0) return;

    var scopeKey = scope.getAttribute("data-page-scope") || screenEl.getAttribute("data-screen");
    var idx = typeof targetIndex === "number" ? targetIndex : (appState.subPageIndex[scopeKey] || 0);
    var clamped = Math.max(0, Math.min(idx, pages.length - 1));
    appState.subPageIndex[scopeKey] = clamped;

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

    persistState();
  }

  function setPanduanTab(tabId) {
    var screenEl = document.querySelector('[data-screen="panduan"]');
    if (!screenEl) return;

    appState.activePanduanTab = tabId;

    var tabBtns = screenEl.querySelectorAll("[data-tab-btn]");
    for (var i = 0; i < tabBtns.length; i++) {
      var active = tabBtns[i].getAttribute("data-tab-btn") === tabId;
      tabBtns[i].classList.toggle("is-active", active);
      tabBtns[i].setAttribute("aria-selected", active ? "true" : "false");
    }

    var panels = screenEl.querySelectorAll("[data-tab-panel]");
    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].getAttribute("data-tab-panel") !== tabId;
    }

    renderSubPage(screenEl);
  }

  function bindPaginationAndTabs() {
    var screens = document.querySelectorAll("[data-screen]");
    for (var i = 0; i < screens.length; i++) {
      (function (screenEl) {
        var prevBtn = screenEl.querySelector("[data-page-prev]");
        var nextBtn = screenEl.querySelector("[data-page-next]");

        if (prevBtn) {
          prevBtn.addEventListener("click", function () {
            var scope = getActiveScope(screenEl);
            var scopeKey = scope.getAttribute("data-page-scope") || screenEl.getAttribute("data-screen");
            renderSubPage(screenEl, (appState.subPageIndex[scopeKey] || 0) - 1);
          });
        }

        if (nextBtn) {
          nextBtn.addEventListener("click", function () {
            var scope = getActiveScope(screenEl);
            var scopeKey = scope.getAttribute("data-page-scope") || screenEl.getAttribute("data-screen");
            renderSubPage(screenEl, (appState.subPageIndex[scopeKey] || 0) + 1);
          });
        }
      })(screens[i]);
    }

    var tabBtns = document.querySelectorAll("[data-tab-btn]");
    for (var t = 0; t < tabBtns.length; t++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          setPanduanTab(btn.getAttribute("data-tab-btn"));
        });
      })(tabBtns[t]);
    }
  }

  /* ---------------- Navigasi Antar Langkah (SPA) ---------------- */

  function goToStep(stepId) {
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
    for (var s = 0; s < screens.length; s++) {
      var el = screens[s];
      var isTarget = el.getAttribute("data-screen") === stepId;
      el.hidden = !isTarget;
      if (isTarget) {
        if (stepId === "panduan") {
          setPanduanTab(appState.activePanduanTab);
        } else {
          renderSubPage(el);
        }
      }
    }

    var progressEl = document.getElementById("progress-label");
    if (progressEl) {
      progressEl.textContent = "Langkah " + (index + 1) + " dari " + STEPS.length + ": " + STEPS[index].label;
    }

    var pills = document.querySelectorAll("[data-step-btn]");
    for (var p = 0; p < pills.length; p++) {
      var pid = pills[p].getAttribute("data-step-btn");
      var isActive = pid === stepId;
      pills[p].classList.toggle("is-active", isActive);
      pills[p].classList.toggle("is-visited", Boolean(appState.visitedSteps[pid]) && !isActive);
      if (isActive) {
        pills[p].setAttribute("aria-current", "step");
      } else {
        pills[p].removeAttribute("aria-current");
      }
    }

    var prevStepBtn = document.getElementById("btn-prev-step");
    var nextStepBtn = document.getElementById("btn-next-step");
    if (prevStepBtn) prevStepBtn.disabled = index === 0;
    if (nextStepBtn) nextStepBtn.disabled = index === STEPS.length - 1;

    fitStage16x9();
  }

  function bindStepNavigation() {
    var triggers = document.querySelectorAll("[data-go-step]");
    for (var i = 0; i < triggers.length; i++) {
      (function (el) {
        el.addEventListener("click", function () {
          goToStep(el.getAttribute("data-go-step"));
        });
      })(triggers[i]);
    }

    var prevBtn = document.getElementById("btn-prev-step");
    var nextBtn = document.getElementById("btn-next-step");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (appState.currentStepIndex > 0) {
          goToStep(STEPS[appState.currentStepIndex - 1].id);
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (appState.currentStepIndex < STEPS.length - 1) {
          goToStep(STEPS[appState.currentStepIndex + 1].id);
        }
      });
    }
  }

  /* ---------------- Audit Zero-Scroll (Uji Tahap 3A & 3E) ---------------- */

  function auditNoOverflow() {
    var issues = [];
    var targets = document.querySelectorAll(".stage-body, .screen, .tab-panel, .subpage, .subpage-body");
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      if (el.hidden || el.offsetParent === null) continue;
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        issues.push({
          target: el.getAttribute("data-screen") || el.getAttribute("data-tab-panel") || el.getAttribute("data-subpage") || el.className,
          overflowY: el.scrollHeight - el.clientHeight,
          overflowX: el.scrollWidth - el.clientWidth
        });
      }
    }
    return issues;
  }

  /* ---------------- Expose Namespace untuk Modul Tahap 3B–3E ---------------- */

  window.LabApp = {
    STEPS: STEPS,
    state: appState,
    fitStage16x9: fitStage16x9,
    goToStep: goToStep,
    renderSubPage: renderSubPage,
    setPanduanTab: setPanduanTab,
    escapeHtml: escapeHtml,
    safeSave: safeSave,
    safeLoad: safeLoad,
    persistState: persistState,
    showStatus: showStatus,
    showInlineConfirm: showInlineConfirm,
    auditNoOverflow: auditNoOverflow
  };

  /* ---------------- Inisialisasi ---------------- */

  function init() {
    hydrateState();
    fitStage16x9();
    bindDialog();
    bindAudioButton();
    bindFullscreenButton();
    bindPaginationAndTabs();
    bindStepNavigation();

    var testResetBtn = document.getElementById("btn-test-reset-confirm");
    if (testResetBtn) {
      testResetBtn.addEventListener("click", function () {
        showInlineConfirm(
          "Uji Konfirmasi Reset",
          "Ini adalah dialog inline pengganti window.confirm() agar aman di iframe dan panel IFP.",
          function () {
            showStatus("Dialog konfirmasi inline berjalan normal.");
          },
          "Ya, Mengerti"
        );
      });
    }

    goToStep("cover");

    window.addEventListener("resize", fitStage16x9);
    window.addEventListener("orientationchange", fitStage16x9);
    window.addEventListener("load", fitStage16x9);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

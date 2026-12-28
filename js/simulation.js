/* ==========================================================
   Engine Simulasi Interaktif GLB & GLBB (Dua Arah & IFP Ready)
   Lab Maya GLB & GLBB — Kompatibel Chrome 64+ / Safari 12+
   ========================================================== */

(function () {
  "use strict";

  var MAX_TIME = 10.0;
  var TICK_INTERVAL = 0.5;
  var STEP_DELTA = 0.5;
  var DUEL_CAR_A = { x0: 12, v0: 4, a: 0 };

  var PRESETS = {
    glb: {
      id: "glb",
      label: "GLB",
      x0: 0,
      v0: 4,
      a: 0,
      autoStop: false,
      hint: "GLB: kecepatan tetap (a = 0), jarak antar titik ticker timer selalu sama."
    },
    dipercepat: {
      id: "dipercepat",
      label: "GLBB Dipercepat",
      x0: 0,
      v0: 2,
      a: 2,
      autoStop: false,
      hint: "GLBB dipercepat: v dan a searah, jarak antar titik makin renggang tiap 0,5 s."
    },
    diperlambat: {
      id: "diperlambat",
      label: "Pengereman",
      x0: 0,
      v0: 20,
      a: -4,
      autoStop: true,
      hint: "Pengereman: v0 = 20 m/s, a = -4 m/s2. Mobil berhenti tepat di t = 5,00 s (x = 50,0 m)."
    },
    bebas: {
      id: "bebas",
      label: "Gerak Bebas",
      x0: 0,
      v0: 12,
      a: -3,
      autoStop: false,
      hint: "Gerak bebas: melambat ke kanan hingga t = 4,00 s (v = 0), lalu berbalik makin cepat ke kiri."
    },
    menyusul: {
      id: "menyusul",
      label: "Uji Susul (A & B)",
      x0: 0,
      v0: 0,
      a: 2,
      autoStop: false,
      hint: "Mobil A (GLB) di x0 = 12 m dengan v = 4 m/s. Atur Mobil B lalu amati kapan B menyusul A!"
    }
  };

  var sim = {
    mode: "glb",
    x0: 0,
    v0: 4,
    a: 0,
    autoStop: false,
    t: 0,
    x: 0,
    v: 4,
    xA: DUEL_CAR_A.x0,
    vA: DUEL_CAR_A.v0,
    running: false,
    stoppedAtZero: false,
    reachedLimit: false,
    overtakeTime: null,
    overtakeAnnounced: false,
    turnaroundAnnounced: false,
    lastTickIndex: 0,
    rafId: null,
    lastFrameMs: 0,
    history: [],
    dots: [],
    dotsA: [],
    trackBounds: { min: 0, max: 60 },
    vBounds: { min: -2, max: 12 },
    trackPlot: { padL: 34, padR: 26, width: 700 }
  };

  var els = {};
  var resizeTimer = null;
  var draggingTrack = false;
  var dragPointerId = null;
  var dragTouchId = null;
  var dragLockedBounds = null;

  /* ---------------- Utilitas Aman ES5 ---------------- */

  function clamp(val, min, max) {
    var n = Number(val);
    if (isNaN(n) || !isFinite(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function formatId(num, decimals) {
    var val = Number(num);
    if (isNaN(val) || !isFinite(val)) return "0";
    if (Math.abs(val) < 0.0001) val = 0;
    return val.toFixed(decimals).replace(".", ",");
  }

  function playSfx(name) {
    if (window.LabAudio && typeof window.LabAudio[name] === "function") {
      window.LabAudio[name]();
    }
  }

  function notifyStatus(msg) {
    if (window.LabApp && typeof window.LabApp.showStatus === "function") {
      window.LabApp.showStatus(msg);
    }
  }

  function setFeedback(msg) {
    if (els.feedback) {
      els.feedback.textContent = msg;
    }
  }

  function getAppState() {
    if (!window.LabApp || !window.LabApp.state) {
      return { simulation: {}, observations: [] };
    }
    var st = window.LabApp.state;
    if (!st.simulation || typeof st.simulation !== "object") st.simulation = {};
    if (!Array.isArray(st.observations)) st.observations = [];
    return st;
  }

  function saveAppState() {
    if (window.LabApp && typeof window.LabApp.persistState === "function") {
      window.LabApp.persistState();
    }
  }

  function saveSimConfig() {
    var st = getAppState();
    st.simulation = {
      mode: sim.mode,
      x0: sim.x0,
      v0: sim.v0,
      a: sim.a,
      autoStop: Boolean(sim.autoStop)
    };
    saveAppState();
  }

  function getPreset(id) {
    return Object.prototype.hasOwnProperty.call(PRESETS, id) ? PRESETS[id] : PRESETS.glb;
  }

  /* ---------------- Model Fisika Kinematika ---------------- */

  function calcPos(x0, v0, a, t) {
    return x0 + v0 * t + 0.5 * a * t * t;
  }

  function calcVel(v0, a, t) {
    return v0 + a * t;
  }

  function getStopTime() {
    if (!sim.autoStop) return null;
    if (sim.v0 * sim.a < 0) {
      var ts = -sim.v0 / sim.a;
      if (ts > 0.0001 && ts <= MAX_TIME) return ts;
    }
    return null;
  }

  function getTurnaroundTime() {
    if (sim.autoStop) return null;
    if (sim.v0 * sim.a < 0) {
      var tt = -sim.v0 / sim.a;
      if (tt > 0.0001 && tt <= MAX_TIME) return tt;
    }
    return null;
  }

  function calcOvertakeTime() {
    if (sim.mode !== "menyusul") return null;
    var A = 0.5 * (sim.a - DUEL_CAR_A.a);
    var B = sim.v0 - DUEL_CAR_A.v0;
    var C = sim.x0 - DUEL_CAR_A.x0;

    if (Math.abs(C) < 0.0001) return 0;

    if (Math.abs(A) < 1e-9) {
      if (Math.abs(B) < 1e-9) return null;
      var tLin = -C / B;
      return tLin > 0.0001 && tLin <= MAX_TIME ? tLin : null;
    }

    var D = B * B - 4 * A * C;
    if (D < 0) return null;
    var sqrtD = Math.sqrt(D);
    var r1 = (-B - sqrtD) / (2 * A);
    var r2 = (-B + sqrtD) / (2 * A);
    var best = null;

    if (r1 > 0.0001 && r1 <= MAX_TIME) best = r1;
    if (r2 > 0.0001 && r2 <= MAX_TIME && (best === null || r2 < best)) best = r2;
    return best;
  }

  function niceStep(range) {
    var absR = Math.max(range, 10);
    if (absR <= 40) return 10;
    if (absR <= 120) return 20;
    if (absR <= 260) return 50;
    return 100;
  }

  function computeScaleBounds() {
    var tStop = getStopTime();
    var tEnd = tStop !== null ? tStop : MAX_TIME;
    var minX = Math.min(0, sim.x0);
    var maxX = Math.max(40, sim.x0);
    var minV = Math.min(0, sim.v0);
    var maxV = Math.max(4, sim.v0);

    if (sim.mode === "menyusul") {
      minX = Math.min(minX, DUEL_CAR_A.x0);
      maxX = Math.max(maxX, calcPos(DUEL_CAR_A.x0, DUEL_CAR_A.v0, DUEL_CAR_A.a, tEnd));
      maxV = Math.max(maxV, DUEL_CAR_A.v0);
    }

    var steps = 40;
    for (var i = 0; i <= steps; i++) {
      var ts = (tEnd * i) / steps;
      var xs = calcPos(sim.x0, sim.v0, sim.a, ts);
      var vs = calcVel(sim.v0, sim.a, ts);
      if (xs < minX) minX = xs;
      if (xs > maxX) maxX = xs;
      if (vs < minV) minV = vs;
      if (vs > maxV) maxV = vs;
    }

    var spanX = Math.max(60, maxX - minX);
    var stepX = niceStep(spanX);
    var bMinX = minX < 0 ? Math.floor(minX / stepX) * stepX : 0;
    var bMaxX = Math.ceil(maxX / stepX) * stepX;
    if (bMaxX - bMinX < 60) bMaxX = bMinX + 60;

    var spanV = Math.max(8, maxV - minV);
    var stepV = spanV <= 16 ? 4 : (spanV <= 32 ? 8 : (spanV <= 60 ? 15 : 25));
    var bMinV = minV < 0 ? Math.floor((minV - 1) / stepV) * stepV : 0;
    var bMaxV = Math.ceil((maxV + 1) / stepV) * stepV;
    if (bMaxV - bMinV < stepV) bMaxV = bMinV + stepV;

    sim.trackBounds = { min: bMinX, max: bMaxX, step: stepX };
    sim.vBounds = { min: bMinV, max: bMaxV, step: stepV };
  }

  function resetKinematics(keepConfig) {
    stopLoop();
    if (!keepConfig) {
      var p = getPreset(sim.mode);
      sim.x0 = p.x0;
      sim.v0 = p.v0;
      sim.a = p.a;
      sim.autoStop = p.autoStop;
    }

    sim.t = 0;
    sim.x = sim.x0;
    sim.v = sim.v0;
    sim.xA = DUEL_CAR_A.x0;
    sim.vA = DUEL_CAR_A.v0;
    sim.stoppedAtZero = false;
    sim.reachedLimit = false;
    sim.overtakeTime = calcOvertakeTime();
    sim.overtakeAnnounced = false;
    sim.turnaroundAnnounced = false;
    sim.lastTickIndex = 0;

    sim.history = [{ t: 0, x: sim.x0, v: sim.v0, xA: DUEL_CAR_A.x0 }];
    sim.dots = [{ t: 0, x: sim.x0, v: sim.v0 }];
    sim.dotsA = [{ t: 0, x: DUEL_CAR_A.x0 }];

    if (!draggingTrack) {
      computeScaleBounds();
    }

    syncInputsUI();
    updateReadouts();
    updatePlayButton();
    setStateBadge("Siap dijalankan", "badge-info");
    setFeedback(getPreset(sim.mode).hint);
    renderAll();
  }

  function advanceTo(nextT, isManualStep) {
    var targetT = Math.min(nextT, MAX_TIME);
    var tStop = getStopTime();
    var tTurn = getTurnaroundTime();
    var justStopped = false;
    var justLimit = false;

    if (tStop !== null && sim.t < tStop && targetT >= tStop) {
      targetT = tStop;
      justStopped = true;
    } else if (targetT >= MAX_TIME && sim.t < MAX_TIME) {
      targetT = MAX_TIME;
      justLimit = true;
    }

    /* Masukkan titik ticker timer setiap 0,5 s yang dilewati */
    var nextTickIdx = Math.floor((targetT + 1e-7) / TICK_INTERVAL);
    while (sim.lastTickIndex < nextTickIdx) {
      sim.lastTickIndex++;
      var td = sim.lastTickIndex * TICK_INTERVAL;
      if (td <= targetT + 1e-7) {
        var xd = calcPos(sim.x0, sim.v0, sim.a, td);
        var vd = calcVel(sim.v0, sim.a, td);
        sim.dots.push({ t: td, x: xd, v: vd });
        sim.dotsA.push({ t: td, x: calcPos(DUEL_CAR_A.x0, DUEL_CAR_A.v0, DUEL_CAR_A.a, td) });
        if (!justStopped) {
          playSfx("tick");
        }
      }
    }

    var prevT = sim.t;
    sim.t = targetT;
    sim.x = calcPos(sim.x0, sim.v0, sim.a, targetT);
    sim.v = justStopped ? 0 : calcVel(sim.v0, sim.a, targetT);
    sim.xA = calcPos(DUEL_CAR_A.x0, DUEL_CAR_A.v0, DUEL_CAR_A.a, targetT);
    sim.vA = DUEL_CAR_A.v0;

    var lastPt = sim.history[sim.history.length - 1];
    if (!lastPt || targetT - lastPt.t >= 0.04 || justStopped || justLimit || isManualStep) {
      sim.history.push({ t: sim.t, x: sim.x, v: sim.v, xA: sim.xA });
    }

    /* Deteksi titik balik (v = 0 pada gerak bebas) */
    if (tTurn !== null && !sim.turnaroundAnnounced && prevT < tTurn && sim.t >= tTurn) {
      sim.turnaroundAnnounced = true;
      var xTurn = calcPos(sim.x0, sim.v0, sim.a, tTurn);
      setFeedback("Titik balik: pada t = " + formatId(tTurn, 2) + " s, v = 0 di x = " + formatId(xTurn, 1) + " m, lalu berbalik arah.");
      notifyStatus("Benda berbalik arah di t = " + formatId(tTurn, 2) + " s.");
    }

    /* Deteksi momen menyusul pada mode Uji Susul (A & B) */
    if (
      sim.mode === "menyusul" &&
      sim.overtakeTime !== null &&
      sim.overtakeTime > 0 &&
      !sim.overtakeAnnounced &&
      prevT < sim.overtakeTime &&
      sim.t >= sim.overtakeTime
    ) {
      sim.overtakeAnnounced = true;
      var xMeet = calcPos(DUEL_CAR_A.x0, DUEL_CAR_A.v0, DUEL_CAR_A.a, sim.overtakeTime);
      playSfx("complete");
      setStateBadge("B menyusul A!", "badge-info");
      setFeedback("Mobil B menyusul Mobil A tepat pada t = " + formatId(sim.overtakeTime, 2) + " s di x = " + formatId(xMeet, 1) + " m.");
      notifyStatus("Mobil B menyusul A di " + formatId(xMeet, 1) + " m.");
    }

    if (justStopped) {
      sim.stoppedAtZero = true;
      stopLoop();
      playSfx("stop");
      setStateBadge("Berhenti di v = 0", "badge-info");
      setFeedback("Mobil berhenti tepat pada t = " + formatId(sim.t, 2) + " s dengan jarak henti x = " + formatId(sim.x, 1) + " m.");
      notifyStatus("Berhenti otomatis saat v = 0.");
    } else if (justLimit) {
      sim.reachedLimit = true;
      stopLoop();
      playSfx("stop");
      setStateBadge("Selesai (10 s)", "badge-info");
      if (sim.mode === "menyusul" && sim.overtakeTime === null) {
        setFeedback("Waktu 10 s tercapai. Pada pengaturan ini Mobil B belum menyusul Mobil A.");
      } else {
        setFeedback("Batas waktu 10,00 s tercapai. Tekan Catat untuk menyimpan hasil ke LKPD.");
      }
      notifyStatus("Simulasi mencapai batas waktu 10 s.");
    } else if (isManualStep && !sim.overtakeAnnounced && !(tTurn !== null && prevT < tTurn && sim.t >= tTurn)) {
      setStateBadge("Langkah manual", "badge-info");
      setFeedback("Maju +0,5 s: posisi x = " + formatId(sim.x, 1) + " m, kecepatan v = " + formatId(sim.v, 1) + " m/s.");
    }

    updateReadouts();
    updatePlayButton();
    renderAll();
  }

  /* ---------------- Loop Animasi requestAnimationFrame ---------------- */

  function onFrame(nowMs) {
    if (!sim.running) return;
    if (!sim.lastFrameMs) sim.lastFrameMs = nowMs;
    var dt = (nowMs - sim.lastFrameMs) / 1000;
    sim.lastFrameMs = nowMs;

    /* Batasi dt agar perpindahan tab tidak membuat benda meloncat */
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;

    advanceTo(sim.t + dt, false);

    if (sim.running) {
      sim.rafId = requestAnimationFrame(onFrame);
    }
  }

  function startLoop() {
    if (sim.running) return;
    if (sim.stoppedAtZero || sim.reachedLimit || sim.t >= MAX_TIME) {
      resetKinematics(true);
    }
    sim.running = true;
    sim.lastFrameMs = 0;
    setStateBadge("Sedang berjalan", "badge-info");
    updatePlayButton();
    sim.rafId = requestAnimationFrame(onFrame);
  }

  function stopLoop() {
    sim.running = false;
    sim.lastFrameMs = 0;
    if (sim.rafId !== null) {
      cancelAnimationFrame(sim.rafId);
      sim.rafId = null;
    }
    updatePlayButton();
  }

  function togglePlay() {
    playSfx("click");
    if (sim.running) {
      stopLoop();
      setStateBadge("Dijeda", "badge-info");
      setFeedback("Simulasi dijeda di t = " + formatId(sim.t, 2) + " s. Kamu bisa menekan Catat atau Lanjutkan.");
    } else {
      startLoop();
    }
  }

  function stepForward() {
    playSfx("click");
    if (sim.running) {
      stopLoop();
    }
    if (sim.stoppedAtZero || sim.reachedLimit || sim.t >= MAX_TIME) {
      setFeedback("Percobaan sudah selesai. Tekan Reset untuk mengulang dari t = 0 s.");
      return;
    }
    var nextT = Math.round((sim.t + STEP_DELTA) * 100) / 100;
    advanceTo(nextT, true);
  }

  /* ---------------- Sinkronisasi UI & Pencatatan ke LKPD ---------------- */

  function setStateBadge(text, cls) {
    if (!els.readoutState) return;
    els.readoutState.textContent = text;
    els.readoutState.className = "badge " + (cls || "badge-info");
  }

  function updatePlayButton() {
    if (!els.btnPlay) return;
    if (sim.running) {
      els.btnPlay.textContent = "Jeda";
    } else if (sim.stoppedAtZero || sim.reachedLimit || sim.t >= MAX_TIME) {
      els.btnPlay.textContent = "Ulangi";
    } else if (sim.t > 0) {
      els.btnPlay.textContent = "Lanjutkan";
    } else {
      els.btnPlay.textContent = "Jalankan";
    }
  }

  function updateReadouts() {
    if (els.readoutT) els.readoutT.textContent = formatId(sim.t, 2) + " s";
    if (els.readoutX) els.readoutX.textContent = formatId(sim.x, 1) + " m";
    if (els.readoutV) els.readoutV.textContent = formatId(sim.v, 1) + " m/s";
    if (els.readoutA) els.readoutA.textContent = formatId(sim.a, 1) + " m/s\u00B2";
  }

  function syncInputsUI() {
    if (els.inputX0) els.inputX0.value = String(sim.x0);
    if (els.valX0) els.valX0.textContent = formatId(sim.x0, 0);

    if (els.inputV0) els.inputV0.value = String(sim.v0);
    if (els.valV0) els.valV0.textContent = formatId(sim.v0, 0);

    if (els.inputA) els.inputA.value = String(sim.a);
    if (els.valA) els.valA.textContent = formatId(sim.a, 1);

    if (els.autoStop) els.autoStop.checked = Boolean(sim.autoStop);

    var presetBtns = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presetBtns.length; i++) {
      var btn = presetBtns[i];
      if (btn.getAttribute("data-preset") === sim.mode) {
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
      } else {
        btn.classList.remove("is-active");
        btn.setAttribute("aria-pressed", "false");
      }
    }
  }

  function updateRecordCount() {
    var st = getAppState();
    if (els.recordCount) {
      els.recordCount.textContent = String(st.observations.length);
    }
  }

  function applyPreset(presetId, silent) {
    var p = getPreset(presetId);
    sim.mode = p.id;
    sim.x0 = p.x0;
    sim.v0 = p.v0;
    sim.a = p.a;
    sim.autoStop = p.autoStop;
    saveSimConfig();
    resetKinematics(true);
    if (!silent) {
      playSfx("click");
      notifyStatus("Skenario aktif: " + p.label + ".");
    }
  }

  function recordObservation() {
    var st = getAppState();
    var p = getPreset(sim.mode);
    var userNote = els.obsNote ? els.obsNote.value.trim() : "";
    var autoNote = "";

    if (!userNote) {
      if (sim.mode === "menyusul") {
        autoNote = "vs A: xA=" + formatId(sim.xA, 1) + " m (vA=4)";
      } else if (sim.stoppedAtZero) {
        autoNote = "Berhenti (v = 0)";
      } else if (sim.v < -0.05) {
        autoNote = "Arah ke kiri (-)";
      }
    }

    var row = {
      id: "obs_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
      scenario: p.label,
      mode: sim.mode,
      x0: Number(sim.x0),
      v0: Number(sim.v0),
      a: Number(sim.a),
      t: Math.round(sim.t * 100) / 100,
      x: Math.round(sim.x * 10) / 10,
      v: Math.round(sim.v * 10) / 10,
      note: userNote || autoNote
    };

    st.observations.push(row);
    saveAppState();
    updateRecordCount();

    if (els.obsNote && userNote) {
      els.obsNote.value = "";
    }

    if (window.LabLkpd && typeof window.LabLkpd.renderTable === "function") {
      window.LabLkpd.renderTable();
    }

    playSfx("record");
    setFeedback("Data tercatat (#" + st.observations.length + "): " + p.label + ", t = " + formatId(row.t, 2) + " s, x = " + formatId(row.x, 1) + " m.");
    notifyStatus("Berhasil mencatat ke tabel LKPD (" + st.observations.length + " baris).");
  }

  function handleResetRequest() {
    if (sim.t > 0 || sim.history.length > 1) {
      if (window.LabApp && typeof window.LabApp.showInlineConfirm === "function") {
        window.LabApp.showInlineConfirm(
          "Reset Eksperimen?",
          "Waktu dan jejak titik percobaan saat ini akan dikembalikan ke t = 0 s. Data yang sudah dicatat di LKPD tetap aman.",
          function () {
            resetKinematics(true);
            notifyStatus("Eksperimen dikembalikan ke t = 0 s.");
          },
          "Ya, Reset"
        );
        return;
      }
    }
    playSfx("click");
    resetKinematics(false);
    saveSimConfig();
    notifyStatus("Variabel dikembalikan ke nilai awal skenario.");
  }

  /* ---------------- Utilitas Gambar Canvas (Tahan Safari 12+) ---------------- */

  function syncCanvasSize(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return null;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var targetW = Math.round(rect.width * dpr);
    var targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: rect.width, h: rect.height };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, lineW) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 3) return;
    var ux = dx / len;
    var uy = dy / len;
    var head = Math.min(10, Math.max(6, lineW * 2.4));

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineW;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - ux * (head * 0.6), y2 - uy * (head * 0.6));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * head - uy * (head * 0.52), y2 - uy * head + ux * (head * 0.52));
    ctx.lineTo(x2 - ux * head + uy * (head * 0.52), y2 - uy * head - ux * (head * 0.52));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCar(ctx, cx, wheelBottomY, scale, bodyColor, roofColor, label) {
    var bw = 46 * scale;
    var bh = 16 * scale;
    var wr = 5.6 * scale;
    var bodyY = wheelBottomY - wr - bh;

    /* Badan bawah */
    ctx.fillStyle = bodyColor;
    drawRoundedRect(ctx, cx - bw / 2, bodyY, bw, bh, 4 * scale);
    ctx.fill();

    /* Kabin */
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.28, bodyY);
    ctx.lineTo(cx - bw * 0.14, bodyY - bh * 0.58);
    ctx.lineTo(cx + bw * 0.22, bodyY - bh * 0.58);
    ctx.lineTo(cx + bw * 0.34, bodyY);
    ctx.closePath();
    ctx.fill();

    /* Label huruf opsional */
    if (label) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 " + Math.max(9, Math.round(10.5 * scale)) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, bodyY + bh * 0.54);
    }

    /* Roda */
    var wheelPositions = [cx - bw * 0.28, cx + bw * 0.28];
    for (var i = 0; i < wheelPositions.length; i++) {
      ctx.beginPath();
      ctx.fillStyle = "#0f172a";
      ctx.arc(wheelPositions[i], wheelBottomY - wr * 0.88, wr, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = "#cbd5e1";
      ctx.arc(wheelPositions[i], wheelBottomY - wr * 0.88, wr * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------------- Render Canvas 1: Lintasan & Ticker Timer ---------------- */

  function renderTrack() {
    var surface = syncCanvasSize(els.trackCanvas);
    if (!surface) return;
    var ctx = surface.ctx;
    var w = surface.w;
    var h = surface.h;

    var fs = Math.max(9.5, Math.min(16, Math.round(Math.min(w * 0.017, h * 0.072))));
    var padL = Math.max(24, w * 0.048);
    var padR = Math.max(24, w * 0.045);
    var plotW = Math.max(40, w - padL - padR);
    sim.trackPlot = { padL: padL, padR: padR, width: plotW };

    var activeBounds = draggingTrack && dragLockedBounds ? dragLockedBounds : sim.trackBounds;
    var xMin = activeBounds.min;
    var xMax = activeBounds.max;
    var xStep = activeBounds.step || 20;

    function toPxX(xVal) {
      return padL + ((xVal - xMin) / (xMax - xMin)) * plotW;
    }

    /* Latar bersih */
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, w, h);

    /* Garis grid vertikal halus */
    ctx.save();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (var gx = xMin; gx <= xMax + 0.001; gx += xStep) {
      var px = toPxX(gx);
      ctx.beginPath();
      ctx.moveTo(px, h * 0.17);
      ctx.lineTo(px, h * 0.8);
      ctx.stroke();
    }
    ctx.restore();

    /* Sorot garis acuan x = 0 jika berada di tengah lintasan */
    if (xMin < 0 && xMax > 0) {
      var pxZero = toPxX(0);
      ctx.save();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.6;
      if (typeof ctx.setLineDash === "function") ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pxZero, h * 0.18);
      ctx.lineTo(pxZero, h * 0.8);
      ctx.stroke();
      ctx.restore();
    }

    /* Bar informasi atas */
    ctx.fillStyle = "#0c4a6e";
    ctx.font = "800 " + fs + "px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var topHint = sim.t === 0
      ? "Seret / ketuk lintasan untuk atur x\u2080 (0\u201340 m)"
      : "Jejak titik setiap \u0394t = 0,5 s";
    ctx.fillText(topHint, padL, h * 0.095);

    ctx.fillStyle = "#64748b";
    ctx.font = "700 " + Math.max(9, fs - 1) + "px sans-serif";
    ctx.textAlign = "right";
    if (sim.mode === "menyusul") {
      ctx.fillText("A: x\u2080=12, v=4 (biru)  |  B: atur slider (oranye)", w - padR, h * 0.095);
    } else {
      ctx.fillText("Arah kanan (+)  \u2192", w - padR, h * 0.095);
    }

    /* Zona pita ticker timer */
    var stripY = h * 0.18;
    var stripH = sim.mode === "menyusul" ? h * 0.2 : h * 0.16;
    ctx.fillStyle = "#fff7ed";
    ctx.strokeStyle = "#fdba74";
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, padL - 4, stripY, plotW + 8, stripH, 6);
    ctx.fill();
    ctx.stroke();

    /* Gambar titik stroboskopik / ticker timer */
    var dotR = Math.max(2.6, Math.min(5.2, h * 0.025));
    if (sim.mode === "menyusul") {
      for (var da = 0; da < sim.dotsA.length; da++) {
        var dax = toPxX(sim.dotsA[da].x);
        if (dax >= padL - 6 && dax <= w - padR + 6) {
          ctx.beginPath();
          ctx.fillStyle = "#0284c7";
          ctx.arc(dax, stripY + stripH * 0.34, dotR * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (var db = 0; db < sim.dots.length; db++) {
        var dbx = toPxX(sim.dots[db].x);
        if (dbx >= padL - 6 && dbx <= w - padR + 6) {
          ctx.beginPath();
          ctx.fillStyle = "#c2410c";
          ctx.arc(dbx, stripY + stripH * 0.72, dotR * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      for (var i = 0; i < sim.dots.length; i++) {
        var d = sim.dots[i];
        var dpx = toPxX(d.x);
        if (dpx >= padL - 6 && dpx <= w - padR + 6) {
          ctx.beginPath();
          ctx.fillStyle = d.v < -0.05 ? "#b91c1c" : (sim.a === 0 ? "#0284c7" : "#c2410c");
          ctx.arc(dpx, stripY + stripH * 0.5, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    /* Penanda titik balik v = 0 bila ada */
    var tTurn = getTurnaroundTime();
    if (tTurn !== null && sim.t >= tTurn - 0.01) {
      var xTurn = calcPos(sim.x0, sim.v0, sim.a, tTurn);
      var pxTurn = toPxX(xTurn);
      ctx.save();
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 1.6;
      if (typeof ctx.setLineDash === "function") ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pxTurn, stripY);
      ctx.lineTo(pxTurn, h * 0.79);
      ctx.stroke();
      ctx.fillStyle = "#15803d";
      ctx.font = "800 " + Math.max(8.5, fs - 1.5) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("v=0", pxTurn, h * 0.44);
      ctx.restore();
    }

    /* Penanda posisi susul (A & B bertemu) */
    if (sim.mode === "menyusul" && sim.overtakeTime !== null && sim.t >= sim.overtakeTime - 0.01) {
      var xMeet = calcPos(DUEL_CAR_A.x0, DUEL_CAR_A.v0, DUEL_CAR_A.a, sim.overtakeTime);
      var pxMeet = toPxX(xMeet);
      ctx.save();
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 2;
      if (typeof ctx.setLineDash === "function") ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(pxMeet, stripY);
      ctx.lineTo(pxMeet, h * 0.8);
      ctx.stroke();
      ctx.fillStyle = "#15803d";
      ctx.font = "800 " + Math.max(8.5, fs - 1) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Susul: " + formatId(xMeet, 0) + " m", pxMeet, stripY - h * 0.025);
      ctx.restore();
    }

    /* Skala lintasan utama */
    var trackY = h * 0.79;
    var carScale = Math.max(0.62, Math.min(1.15, h / 178));

    if (sim.mode === "menyusul") {
      var laneAY = h * 0.58;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padL, laneAY);
      ctx.lineTo(w - padR, laneAY);
      ctx.stroke();

      var pxA = clamp(toPxX(sim.xA), padL - 10, w - padR + 10);
      var pxB = clamp(toPxX(sim.x), padL - 10, w - padR + 10);
      drawCar(ctx, pxA, laneAY, carScale * 0.82, "#0284c7", "#0369a1", "A");
      drawCar(ctx, pxB, trackY, carScale * 0.82, "#ea580c", "#c2410c", "B");

      if (Math.abs(sim.v) > 0.2) {
        var vLenB = clamp(sim.v * (plotW / 140), -58, 58);
        drawArrow(ctx, pxB, trackY - 14 * carScale, pxB + vLenB, trackY - 14 * carScale, "#c2410c", 2.8);
      }
    } else {
      var pxCar = clamp(toPxX(sim.x), padL - 10, w - padR + 10);
      drawCar(ctx, pxCar, trackY, carScale, "#0284c7", "#0369a1", "");

      /* Vektor kecepatan (biru) */
      if (Math.abs(sim.v) > 0.15) {
        var vLen = clamp(sim.v * (plotW / 120), -68, 68);
        var vy = trackY - 18 * carScale;
        drawArrow(ctx, pxCar, vy, pxCar + vLen, vy, "#0284c7", 3.2);
        ctx.fillStyle = "#0369a1";
        ctx.font = "800 " + Math.max(8.5, fs - 1.5) + "px sans-serif";
        ctx.textAlign = vLen >= 0 ? "left" : "right";
        ctx.fillText("v", pxCar + vLen + (vLen >= 0 ? 4 : -4), vy - 2);
      }

      /* Vektor percepatan (oranye) */
      if (Math.abs(sim.a) > 0.05) {
        var aLen = clamp(sim.a * (plotW / 55), -54, 54);
        var ay = trackY - 34 * carScale;
        drawArrow(ctx, pxCar, ay, pxCar + aLen, ay, "#c2410c", 2.6);
        ctx.fillStyle = "#c2410c";
        ctx.font = "800 " + Math.max(8.5, fs - 1.5) + "px sans-serif";
        ctx.textAlign = aLen >= 0 ? "left" : "right";
        ctx.fillText("a", pxCar + aLen + (aLen >= 0 ? 4 : -4), ay - 2);
      }
    }

    /* Garis rel utama & angka meter */
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(padL, trackY);
    ctx.lineTo(w - padR, trackY);
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = "700 " + Math.max(8.5, fs - 1) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (var tx = xMin; tx <= xMax + 0.001; tx += xStep) {
      var tpx = toPxX(tx);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tpx, trackY);
      ctx.lineTo(tpx, trackY + 6);
      ctx.stroke();
      ctx.fillText(Math.round(tx) + " m", tpx, trackY + 8);
    }
  }

  /* ---------------- Render Canvas 2: Grafik Ganda v-t & x-t ---------------- */

  function renderGraph() {
    var surface = syncCanvasSize(els.graphCanvas);
    if (!surface) return;
    var ctx = surface.ctx;
    var w = surface.w;
    var h = surface.h;

    var fs = Math.max(9, Math.min(14, Math.round(Math.min(w * 0.03, h * 0.06))));
    var padL = Math.max(32, fs * 2.9);
    var padR = Math.max(34, fs * 3.1);
    var padT = Math.max(18, fs * 1.9);
    var padB = Math.max(22, fs * 2.1);
    var pw = Math.max(40, w - padL - padR);
    var ph = Math.max(40, h - padT - padB);

    var vMin = sim.vBounds.min;
    var vMax = sim.vBounds.max;
    var xMin = sim.trackBounds.min;
    var xMax = sim.trackBounds.max;

    function gx(tVal) { return padL + (tVal / MAX_TIME) * pw; }
    function gyV(vVal) { return padT + ph - ((vVal - vMin) / (vMax - vMin)) * ph; }
    function gyX(xVal) { return padT + ph - ((xVal - xMin) / (xMax - xMin)) * ph; }

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.2;
    ctx.fillRect(padL, padT, pw, ph);
    ctx.strokeRect(padL, padT, pw, ph);

    /* Kisi waktu (setiap 2 s) */
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#475569";
    ctx.font = "700 " + Math.max(8, fs - 1) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (var tt = 0; tt <= MAX_TIME; tt += 2) {
      var ptx = gx(tt);
      ctx.beginPath();
      ctx.moveTo(ptx, padT);
      ctx.lineTo(ptx, padT + ph);
      ctx.stroke();
      ctx.fillText(String(tt), ptx, padT + ph + 4);
    }
    ctx.fillText("t (s)", padL + pw / 2, padT + ph + Math.max(12, fs + 2));

    /* Label sumbu kiri v (biru) & kanan x (oranye) */
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0369a1";
    for (var vi = 0; vi <= 4; vi++) {
      var vv = vMin + ((vMax - vMin) * vi) / 4;
      var pyv = gyV(vv);
      ctx.strokeStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.moveTo(padL, pyv);
      ctx.lineTo(padL + pw, pyv);
      ctx.stroke();
      ctx.fillText(formatId(vv, 0), padL - 5, pyv);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#c2410c";
    for (var xi = 0; xi <= 4; xi++) {
      var xx = xMin + ((xMax - xMin) * xi) / 4;
      var pyx = gyX(xx);
      ctx.fillText(formatId(xx, 0), padL + pw + 5, pyx);
    }

    /* Judul sumbu */
    ctx.font = "800 " + Math.max(8.5, fs - 0.5) + "px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#0369a1";
    ctx.fillText("v (m/s)", 6, padT - 4);
    ctx.textAlign = "right";
    ctx.fillStyle = "#c2410c";
    ctx.fillText("x (m)", w - 6, padT - 4);

    /* Garis v = 0 bila terlihat */
    var yZeroV = gyV(0);
    if (yZeroV >= padT && yZeroV <= padT + ph) {
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(padL, yZeroV);
      ctx.lineTo(padL + pw, yZeroV);
      ctx.stroke();
    }

    /* Arsiran luas di bawah kurva v-t (= perpindahan) */
    if (sim.history.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gx(sim.history[0].t), clamp(yZeroV, padT, padT + ph));
      for (var ai = 0; ai < sim.history.length; ai++) {
        ctx.lineTo(gx(sim.history[ai].t), clamp(gyV(sim.history[ai].v), padT, padT + ph));
      }
      var lastH = sim.history[sim.history.length - 1];
      ctx.lineTo(gx(lastH.t), clamp(yZeroV, padT, padT + ph));
      ctx.closePath();
      ctx.fillStyle = lastH.v < -0.05 ? "rgba(234, 88, 12, 0.14)" : "rgba(2, 132, 199, 0.16)";
      ctx.fill();
      ctx.restore();
    }

    /* Kurva x_A putus-putus saat mode Uji Susul */
    if (sim.mode === "menyusul" && sim.history.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2;
      if (typeof ctx.setLineDash === "function") ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (var hi = 0; hi < sim.history.length; hi++) {
        var pa = sim.history[hi];
        var pxa = gx(pa.t);
        var pya = clamp(gyX(pa.xA), padT, padT + ph);
        if (hi === 0) ctx.moveTo(pxa, pya);
        else ctx.lineTo(pxa, pya);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* Kurva x-t (oranye) */
    if (sim.history.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#c2410c";
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (var xhi = 0; xhi < sim.history.length; xhi++) {
        var pxPt = gx(sim.history[xhi].t);
        var pyPt = clamp(gyX(sim.history[xhi].x), padT, padT + ph);
        if (xhi === 0) ctx.moveTo(pxPt, pyPt);
        else ctx.lineTo(pxPt, pyPt);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* Kurva v-t (biru) */
    if (sim.history.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2.8;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (var vhi = 0; vhi < sim.history.length; vhi++) {
        var pvPt = gx(sim.history[vhi].t);
        var pyvPt = clamp(gyV(sim.history[vhi].v), padT, padT + ph);
        if (vhi === 0) ctx.moveTo(pvPt, pyvPt);
        else ctx.lineTo(pvPt, pyvPt);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* Titik posisi saat ini */
    var curX = gx(sim.t);
    var curYV = clamp(gyV(sim.v), padT, padT + ph);
    var curYX = clamp(gyX(sim.x), padT, padT + ph);

    ctx.beginPath();
    ctx.fillStyle = "#c2410c";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.arc(curX, curYX, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.fillStyle = "#0284c7";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.arc(curX, curYV, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (sim.mode === "menyusul") {
      ctx.fillStyle = "#0c4a6e";
      ctx.font = "700 " + Math.max(8, fs - 1.5) + "px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("- - xA (GLB)", padL + 5, padT + 4);
    }
  }

  function renderAll() {
    renderTrack();
    renderGraph();
  }

  /* ---------------- Interaksi Seret / Ketuk Lintasan (IFP Friendly) ---------------- */

  function updateX0FromClientX(clientX) {
    if (!els.trackCanvas) return;
    var rect = els.trackCanvas.getBoundingClientRect();
    if (!rect || rect.width < 10) return;

    var localX = clientX - rect.left;
    var bounds = dragLockedBounds || sim.trackBounds;
    var ratio = clamp((localX - sim.trackPlot.padL) / Math.max(10, sim.trackPlot.width), 0, 1);
    var rawX = bounds.min + ratio * (bounds.max - bounds.min);
    var snapped = Math.round(clamp(rawX, 0, 40) / 2) * 2;

    if (snapped !== sim.x0) {
      sim.x0 = snapped;
      sim.x = snapped;
      sim.overtakeTime = calcOvertakeTime();
      sim.history = [{ t: 0, x: sim.x0, v: sim.v0, xA: DUEL_CAR_A.x0 }];
      sim.dots = [{ t: 0, x: sim.x0, v: sim.v0 }];
      syncInputsUI();
      updateReadouts();
      renderAll();
    }
  }

  function beginTrackDrag(clientX, pointerId, touchId) {
    if (sim.running || sim.t > 0) {
      setFeedback("Tekan Reset untuk mengubah posisi awal (x\u2080) langsung di lintasan.");
      return false;
    }
    draggingTrack = true;
    dragPointerId = pointerId;
    dragTouchId = touchId;
    dragLockedBounds = {
      min: sim.trackBounds.min,
      max: sim.trackBounds.max,
      step: sim.trackBounds.step
    };
    updateX0FromClientX(clientX);
    return true;
  }

  function endTrackDrag() {
    if (!draggingTrack) return;
    draggingTrack = false;
    dragPointerId = null;
    dragTouchId = null;
    dragLockedBounds = null;
    computeScaleBounds();
    saveSimConfig();
    renderAll();
    playSfx("click");
    setFeedback("Posisi awal diatur ke x\u2080 = " + formatId(sim.x0, 0) + " m.");
  }

  function findTouchById(list, id) {
    if (!list) return null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i];
    }
    return null;
  }

  function bindTrackPointer() {
    var canvas = els.trackCanvas;
    if (!canvas) return;

    if (window.PointerEvent) {
      canvas.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (beginTrackDrag(e.clientX, e.pointerId, null)) {
          if (typeof canvas.setPointerCapture === "function") {
            try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
          }
        }
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!draggingTrack || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
        updateX0FromClientX(e.clientX);
      });
      canvas.addEventListener("pointerup", function (e) {
        if (!draggingTrack || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
        if (typeof canvas.releasePointerCapture === "function") {
          try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
        }
        endTrackDrag();
      });
      canvas.addEventListener("pointercancel", endTrackDrag);
    } else {
      /* Fallback Touch & Mouse untuk Safari 12+ / browser lama */
      try {
        canvas.addEventListener("touchstart", function (e) {
          if (!e.touches || !e.touches[0]) return;
          var t = e.touches[0];
          beginTrackDrag(t.clientX, null, t.identifier);
        }, { passive: true });
      } catch (err1) {
        canvas.addEventListener("touchstart", function (e) {
          if (!e.touches || !e.touches[0]) return;
          var t = e.touches[0];
          beginTrackDrag(t.clientX, null, t.identifier);
        });
      }

      try {
        canvas.addEventListener("touchmove", function (e) {
          if (!draggingTrack) return;
          var t = findTouchById(e.touches, dragTouchId);
          if (!t) return;
          if (e.cancelable) e.preventDefault();
          updateX0FromClientX(t.clientX);
        }, { passive: false });
      } catch (err2) {
        canvas.addEventListener("touchmove", function (e) {
          if (!draggingTrack) return;
          var t = findTouchById(e.touches, dragTouchId);
          if (!t) return;
          if (e.cancelable) e.preventDefault();
          updateX0FromClientX(t.clientX);
        });
      }

      canvas.addEventListener("touchend", endTrackDrag);
      canvas.addEventListener("touchcancel", endTrackDrag);

      function onMouseMove(e) {
        if (!draggingTrack) return;
        updateX0FromClientX(e.clientX);
      }
      function onMouseUp() {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        endTrackDrag();
      }
      canvas.addEventListener("mousedown", function (e) {
        if (e.button !== 0) return;
        if (beginTrackDrag(e.clientX, null, null)) {
          document.addEventListener("mousemove", onMouseMove);
          document.addEventListener("mouseup", onMouseUp);
        }
      });
    }
  }

  /* ---------------- Binding Kontrol & Siklus Hidup ---------------- */

  function handleParamChange() {
    if (els.inputX0) sim.x0 = clamp(els.inputX0.value, 0, 40);
    if (els.inputV0) sim.v0 = clamp(els.inputV0.value, -10, 24);
    if (els.inputA) sim.a = clamp(els.inputA.value, -5, 5);
    if (els.autoStop) sim.autoStop = Boolean(els.autoStop.checked);
    saveSimConfig();
    resetKinematics(true);
  }

  function bindControls() {
    var presetBtns = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-preset"), false);
        });
      })(presetBtns[i]);
    }

    if (els.inputX0) els.inputX0.addEventListener("input", handleParamChange);
    if (els.inputV0) els.inputV0.addEventListener("input", handleParamChange);
    if (els.inputA) els.inputA.addEventListener("input", handleParamChange);
    if (els.autoStop) {
      els.autoStop.addEventListener("change", function () {
        playSfx("click");
        handleParamChange();
      });
    }

    var stepBtns = document.querySelectorAll("[data-step-target]");
    for (var s = 0; s < stepBtns.length; s++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var targetId = btn.getAttribute("data-step-target");
          var delta = Number(btn.getAttribute("data-step-delta")) || 0;
          var input = document.getElementById(targetId);
          if (!input) return;
          var min = Number(input.min);
          var max = Number(input.max);
          var cur = Number(input.value);
          var next = Math.round(clamp(cur + delta, min, max) * 10) / 10;
          input.value = String(next);
          playSfx("click");
          handleParamChange();
        });
      })(stepBtns[s]);
    }

    if (els.btnPlay) els.btnPlay.addEventListener("click", togglePlay);
    if (els.btnStep) els.btnStep.addEventListener("click", stepForward);
    if (els.btnRecord) els.btnRecord.addEventListener("click", recordObservation);
    if (els.btnReset) els.btnReset.addEventListener("click", handleResetRequest);

    bindTrackPointer();
  }

  function scheduleRedraw() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      renderAll();
      resizeTimer = null;
    }, 80);
  }

  function cacheElements() {
    els.trackCanvas = document.getElementById("sim-track-canvas");
    els.graphCanvas = document.getElementById("sim-graph-canvas");
    els.readoutState = document.getElementById("sim-readout-state");
    els.readoutT = document.getElementById("sim-readout-t");
    els.readoutX = document.getElementById("sim-readout-x");
    els.readoutV = document.getElementById("sim-readout-v");
    els.readoutA = document.getElementById("sim-readout-a");
    els.inputX0 = document.getElementById("sim-input-x0");
    els.inputV0 = document.getElementById("sim-input-v0");
    els.inputA = document.getElementById("sim-input-a");
    els.valX0 = document.getElementById("sim-x0-val");
    els.valV0 = document.getElementById("sim-v0-val");
    els.valA = document.getElementById("sim-a-val");
    els.autoStop = document.getElementById("sim-auto-stop");
    els.obsNote = document.getElementById("sim-obs-note");
    els.btnPlay = document.getElementById("btn-sim-play");
    els.btnStep = document.getElementById("btn-sim-step");
    els.btnRecord = document.getElementById("btn-sim-record");
    els.btnReset = document.getElementById("btn-sim-reset");
    els.recordCount = document.getElementById("sim-record-count");
    els.feedback = document.getElementById("sim-feedback");
  }

  function restoreSavedConfig() {
    var saved = getAppState().simulation;
    if (!saved || typeof saved !== "object") return;
    if (saved.mode && Object.prototype.hasOwnProperty.call(PRESETS, saved.mode)) {
      sim.mode = saved.mode;
    }
    var p = getPreset(sim.mode);
    sim.x0 = saved.x0 != null ? clamp(saved.x0, 0, 40) : p.x0;
    sim.v0 = saved.v0 != null ? clamp(saved.v0, -10, 24) : p.v0;
    sim.a = saved.a != null ? clamp(saved.a, -5, 5) : p.a;
    sim.autoStop = typeof saved.autoStop === "boolean" ? saved.autoStop : p.autoStop;
  }

  function init() {
    cacheElements();
    if (!els.trackCanvas || !els.graphCanvas) return;

    restoreSavedConfig();
    bindControls();
    updateRecordCount();
    resetKinematics(true);

    /* Jeda otomatis jika tab disembunyikan */
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && sim.running) {
        stopLoop();
        setStateBadge("Dijeda (tab)", "badge-info");
      }
    });

    /* Redraw tajam setiap kali layar Simulasi ditampilkan atau di-resize */
    var simScreen = document.querySelector('[data-screen="simulasi"]');
    if (simScreen && window.MutationObserver) {
      var obs = new MutationObserver(function () {
        if (!simScreen.hidden) {
          scheduleRedraw();
          updateRecordCount();
        } else if (sim.running) {
          stopLoop();
          setStateBadge("Dijeda", "badge-info");
        }
      });
      obs.observe(simScreen, { attributes: true, attributeFilter: ["hidden"] });
    }

    window.addEventListener("resize", scheduleRedraw);
    window.addEventListener("orientationchange", scheduleRedraw);

    window.LabSim = {
      applyPreset: applyPreset,
      play: startLoop,
      pause: stopLoop,
      togglePlay: togglePlay,
      stepForward: stepForward,
      recordObservation: recordObservation,
      resetRun: function () { resetKinematics(true); },
      updateRecordCount: updateRecordCount,
      redraw: renderAll,
      getSnapshot: function () {
        return {
          mode: sim.mode,
          x0: sim.x0,
          v0: sim.v0,
          a: sim.a,
          autoStop: sim.autoStop,
          t: sim.t,
          x: sim.x,
          v: sim.v
        };
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

/* ==========================================================
   Modul LKPD Interaktif, Evaluasi 5 Soal & Ekspor Word (.doc)
   Lab Maya GLB & GLBB — Kompatibel Chrome 64+ / Safari 12+
   ========================================================== */

(function () {
  "use strict";

  var ROWS_PER_PAGE = 5;
  var obsPage = 0;

  var REFLECTION_QUESTIONS = [
    {
      id: "r1",
      inputId: "lkpd-ref-1",
      question: "Bandingkan pola jarak titik ticker timer pada GLB, GLBB dipercepat, dan GLBB diperlambat!"
    },
    {
      id: "r2",
      inputId: "lkpd-ref-2",
      question: "Bagaimana cara menentukan percepatan (a) dan perpindahan (delta x) hanya dengan membaca grafik v-t?"
    },
    {
      id: "r3",
      inputId: "lkpd-ref-3",
      question: "Mengapa pengemudi wajib menjaga jarak aman lebih jauh saat melaju lebih kencang jika dikaitkan dengan rumus s_henti = -v0^2 / (2a)?"
    }
  ];

  var QUIZ_QUESTIONS = [
    {
      id: "q1",
      slotId: "quiz-slot-1",
      num: 1,
      layout: "grid",
      promptHtml: "Perhatikan potongan pita <em>ticker timer</em> berikut (dimulai dari <em>t</em> = 0 di kiri). Jenis gerak benda tersebut adalah&hellip;",
      visualSvg:
        '<svg viewBox="0 0 320 66" role="img" aria-label="Pita ticker timer dengan jarak antar titik yang makin rapat dari kiri ke kanan">'
        + '<text x="16" y="13" fill="#0c4a6e" font-size="10.5" font-weight="800" font-family="sans-serif">t = 0 (awal)</text>'
        + '<text x="304" y="13" text-anchor="end" fill="#475569" font-size="10.5" font-weight="800" font-family="sans-serif">arah gerak &rarr;</text>'
        + '<rect x="12" y="18" width="296" height="34" rx="7" fill="#fff7ed" stroke="#fdba74" stroke-width="1.8"></rect>'
        + '<circle cx="28" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="92" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="146" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="191" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="227" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="254" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="272" cy="35" r="5" fill="#c2410c"></circle>'
        + '<circle cx="282" cy="35" r="5" fill="#c2410c"></circle>'
        + '<text x="160" y="62" text-anchor="middle" fill="#64748b" font-size="9.5" font-weight="700" font-family="sans-serif">Interval waktu antar ketukan selalu sama (&Delta;t konstan)</text>'
        + '</svg>',
      options: [
        { key: "A", text: "GLB (kecepatan konstan)" },
        { key: "B", text: "GLBB dipercepat" },
        { key: "C", text: "GLBB diperlambat" },
        { key: "D", text: "Benda diam di tempat" }
      ],
      answer: "C",
      explain: "Dari t = 0 menuju kanan, jarak antar titik makin rapat sehingga perpindahan tiap selang waktu terus mengecil. Artinya kecepatan berkurang (GLBB diperlambat)."
    },
    {
      id: "q2",
      slotId: "quiz-slot-2",
      num: 2,
      layout: "grid",
      promptHtml: "Sebuah mobil melaju lurus dengan kecepatan awal 20 m/s. Pengemudi mengerem dengan perlambatan tetap <em>a</em> = &minus;4 m/s<sup>2</sup> hingga berhenti. Jarak henti mobil tersebut adalah&hellip;",
      visualSvg:
        '<svg viewBox="0 0 320 56" role="img" aria-label="Ilustrasi pengereman dari 20 meter per sekon hingga berhenti">'
        + '<rect x="10" y="4" width="300" height="48" rx="8" fill="#f0f9ff" stroke="#bae6fd" stroke-width="1.5"></rect>'
        + '<text x="26" y="25" fill="#0c4a6e" font-size="11.5" font-weight="800" font-family="sans-serif">Diketahui: v&#8320; = 20 m/s &nbsp;&bull;&nbsp; a = &minus;4 m/s&sup2; &nbsp;&bull;&nbsp; v&#8348; = 0</text>'
        + '<text x="26" y="42" fill="#475569" font-size="10.5" font-weight="700" font-family="sans-serif">Petunjuk: gunakan v&#8348;&sup2; = v&#8320;&sup2; + 2a&Delta;x</text>'
        + '</svg>',
      options: [
        { key: "A", text: "25 m" },
        { key: "B", text: "40 m" },
        { key: "C", text: "50 m" },
        { key: "D", text: "100 m" }
      ],
      answer: "C",
      explain: "Saat berhenti v_t = 0, sehingga 0 = 20^2 + 2(-4)s -> 8s = 400 -> s = 50 m (waktu henti 5 sekon)."
    },
    {
      id: "q3",
      slotId: "quiz-slot-3",
      num: 3,
      layout: "grid",
      promptHtml: "Perhatikan grafik <em>v&ndash;t</em> kombinasi GLBB dan GLB berikut. Total perpindahan benda dari <em>t</em> = 0 s sampai <em>t</em> = 8 s adalah&hellip;",
      visualSvg:
        '<svg viewBox="0 0 320 108" role="img" aria-label="Grafik v terhadap t naik lurus dari 0 ke 12 meter per sekon selama 4 sekon lalu datar hingga 8 sekon">'
        + '<polygon points="48,84 168,20 168,84" fill="#bae6fd" opacity="0.65"></polygon>'
        + '<rect x="168" y="20" width="120" height="64" fill="#fed7aa" opacity="0.65"></rect>'
        + '<line x1="48" y1="20" x2="168" y2="20" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"></line>'
        + '<line x1="168" y1="20" x2="168" y2="84" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4,3"></line>'
        + '<line x1="48" y1="84" x2="298" y2="84" stroke="#334155" stroke-width="2"></line>'
        + '<line x1="48" y1="12" x2="48" y2="84" stroke="#334155" stroke-width="2"></line>'
        + '<polyline points="48,84 168,20 288,20" fill="none" stroke="#0369a1" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"></polyline>'
        + '<text x="41" y="24" text-anchor="end" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">12</text>'
        + '<text x="41" y="87" text-anchor="end" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">0</text>'
        + '<text x="16" y="18" fill="#0f172a" font-size="10" font-weight="800" font-family="sans-serif">v (m/s)</text>'
        + '<text x="168" y="99" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">4</text>'
        + '<text x="288" y="99" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">8</text>'
        + '<text x="228" y="102" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="700" font-family="sans-serif">t (s)</text>'
        + '<text x="132" y="72" text-anchor="middle" fill="#0c4a6e" font-size="10" font-weight="800" font-family="sans-serif">L1</text>'
        + '<text x="228" y="57" text-anchor="middle" fill="#9a3412" font-size="10" font-weight="800" font-family="sans-serif">L2</text>'
        + '</svg>',
      options: [
        { key: "A", text: "48 m" },
        { key: "B", text: "72 m" },
        { key: "C", text: "96 m" },
        { key: "D", text: "120 m" }
      ],
      answer: "B",
      explain: "Luas total di bawah kurva v-t = L1 (segitiga) + L2 (persegi panjang) = (1/2 x 4 x 12) + (4 x 12) = 24 + 48 = 72 m."
    },
    {
      id: "q4",
      slotId: "quiz-slot-4",
      num: 4,
      layout: "grid",
      promptHtml: "Mobil A bergerak GLB dari <em>x</em><sub>0A</sub> = 12 m dengan kecepatan tetap <em>v</em><sub>A</sub> = 4 m/s. Pada <em>t</em> = 0 s, Mobil B berangkat dari diam (<em>v</em><sub>0B</sub> = 0) di <em>x</em><sub>0B</sub> = 0 m dengan <em>a</em><sub>B</sub> = +2 m/s<sup>2</sup>. Mobil B menyusul Mobil A pada&hellip;",
      visualSvg:
        '<svg viewBox="0 0 320 56" role="img" aria-label="Posisi awal Mobil B di 0 meter dan Mobil A di 12 meter">'
        + '<line x1="20" y1="36" x2="300" y2="36" stroke="#334155" stroke-width="2.5"></line>'
        + '<rect x="30" y="16" width="42" height="17" rx="4" fill="#c2410c"></rect>'
        + '<text x="51" y="28" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">B: 0 m</text>'
        + '<text x="51" y="49" text-anchor="middle" fill="#9a3412" font-size="9.5" font-weight="700" font-family="sans-serif">v0=0, a=+2</text>'
        + '<rect x="132" y="16" width="48" height="17" rx="4" fill="#0284c7"></rect>'
        + '<text x="156" y="28" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">A: 12 m</text>'
        + '<text x="156" y="49" text-anchor="middle" fill="#0c4a6e" font-size="9.5" font-weight="700" font-family="sans-serif">v=4, a=0</text>'
        + '<text x="248" y="26" text-anchor="middle" fill="#475569" font-size="10" font-weight="800" font-family="sans-serif">Syarat: x&#8336; = x&#8339;</text>'
        + '</svg>',
      options: [
        { key: "A", text: "4 s (di 28 m)" },
        { key: "B", text: "5 s (di 32 m)" },
        { key: "C", text: "6 s (di 36 m)" },
        { key: "D", text: "8 s (di 44 m)" }
      ],
      answer: "C",
      explain: "Syarat menyusul x_A = x_B: 12 + 4t = 0 + 0 + (1/2)(2)t^2 -> t^2 - 4t - 12 = 0 -> (t - 6)(t + 2) = 0, jadi t = 6 s pada x = 12 + 4(6) = 36 m."
    },
    {
      id: "q5",
      slotId: "quiz-slot-5",
      num: 5,
      layout: "stack",
      promptHtml: "Sebuah benda bergerak lurus ke kanan (arah positif) dengan <em>v</em><sub>0</sub> = +12 m/s dan percepatan tetap <em>a</em> = &minus;3 m/s<sup>2</sup> (tanpa berhenti otomatis). Pernyataan yang <strong>paling tepat</strong> mengenai gerak benda tersebut adalah&hellip;",
      visualSvg: "",
      options: [
        { key: "A", text: "Benda berhenti permanen pada t = 4 s karena percepatannya ikut menjadi nol." },
        { key: "B", text: "Melambat ke kanan hingga t = 4 s, berhenti sesaat, lalu bergerak makin cepat ke kiri." },
        { key: "C", text: "Benda selalu melambat terus karena tanda negatif selalu berarti pengereman." },
        { key: "D", text: "Benda langsung bergerak ke kiri sejak t = 0 s karena percepatannya negatif." }
      ],
      answer: "B",
      explain: "Kecepatan v(t) = 12 - 3t bernilai nol pada t = 4 s, namun a = -3 m/s^2 tetap bekerja ke kiri. Untuk t lebih dari 4 s, v dan a sama-sama negatif (searah) sehingga laju bertambah ke kiri."
    }
  ];

  /* ---------------- Utilitas Aman ES5 ---------------- */

  function escapeHtml(text) {
    if (window.LabApp && typeof window.LabApp.escapeHtml === "function") {
      return window.LabApp.escapeHtml(text);
    }
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatId(num, decimals) {
    var val = Number(num);
    if (isNaN(val)) return "-";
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

  function getState() {
    if (!window.LabApp || !window.LabApp.state) {
      return { observations: [], reflections: {}, quizAnswers: {} };
    }
    var st = window.LabApp.state;
    if (!Array.isArray(st.observations)) st.observations = [];
    if (!st.reflections || typeof st.reflections !== "object") st.reflections = {};
    if (!st.quizAnswers || typeof st.quizAnswers !== "object") st.quizAnswers = {};
    return st;
  }

  function saveState() {
    if (window.LabApp && typeof window.LabApp.persistState === "function") {
      window.LabApp.persistState();
    }
  }

  function getQuizSummary() {
    var st = getState();
    var answered = 0;
    var correct = 0;
    for (var i = 0; i < QUIZ_QUESTIONS.length; i++) {
      var q = QUIZ_QUESTIONS[i];
      var pick = st.quizAnswers[q.id];
      if (pick) {
        answered++;
        if (pick === q.answer) correct++;
      }
    }
    var total = QUIZ_QUESTIONS.length;
    var score = Math.round((correct / total) * 100);
    return {
      answered: answered,
      correct: correct,
      total: total,
      score: score
    };
  }

  /* ---------------- Hal 1: Identitas & Tabel Data Pengamatan ---------------- */

  function syncIdentityInputs() {
    var st = getState();
    var nameEl = document.getElementById("lkpd-student-name");
    var groupEl = document.getElementById("lkpd-group-name");
    if (nameEl && nameEl.value !== (st.reflections.studentName || "")) {
      nameEl.value = st.reflections.studentName || "";
    }
    if (groupEl && groupEl.value !== (st.reflections.groupName || "")) {
      groupEl.value = st.reflections.groupName || "";
    }
    for (var i = 0; i < REFLECTION_QUESTIONS.length; i++) {
      var rq = REFLECTION_QUESTIONS[i];
      var ta = document.getElementById(rq.inputId);
      if (ta && ta.value !== (st.reflections[rq.id] || "")) {
        ta.value = st.reflections[rq.id] || "";
      }
    }
  }

  function renderTable() {
    var st = getState();
    var tbody = document.getElementById("lkpd-obs-tbody");
    var sumEl = document.getElementById("obs-summary-label");
    var infoEl = document.getElementById("obs-page-info");
    var prevBtn = document.getElementById("obs-page-prev");
    var nextBtn = document.getElementById("obs-page-next");
    var clearBtn = document.getElementById("btn-clear-obs");
    if (!tbody) return;

    var rows = st.observations;
    var totalRows = rows.length;
    var totalPages = Math.max(1, Math.ceil(totalRows / ROWS_PER_PAGE));
    if (obsPage >= totalPages) obsPage = totalPages - 1;
    if (obsPage < 0) obsPage = 0;

    if (totalRows === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="lkpd-empty-cell">'
        + 'Belum ada data pengamatan. Buka langkah <strong>3. Simulasi</strong>, jalankan percobaan, lalu tekan tombol <strong>Catat</strong>.'
        + '</td></tr>';
    } else {
      var start = obsPage * ROWS_PER_PAGE;
      var end = Math.min(totalRows, start + ROWS_PER_PAGE);
      var html = "";

      for (var i = start; i < end; i++) {
        var r = rows[i];
        var noteHtml = r.note ? '<span class="obs-note-sub">' + escapeHtml(r.note) + '</span>' : "";
        var mobileMeta = 'x\u2080=' + formatId(r.x0, 0) + ', v\u2080=' + formatId(r.v0, 0) + ', a=' + formatId(r.a, 1);

        html += "<tr>"
          + "<td>" + (i + 1) + "</td>"
          + '<td class="cell-scen">' + escapeHtml(r.scenario || r.mode || "-")
          + '<span class="obs-params-mobile">' + escapeHtml(mobileMeta) + "</span>"
          + noteHtml + "</td>"
          + '<td class="col-sec">' + formatId(r.x0, 0) + "</td>"
          + '<td class="col-sec">' + formatId(r.v0, 0) + "</td>"
          + '<td class="col-sec">' + formatId(r.a, 1) + "</td>"
          + "<td>" + formatId(r.t, 2) + "</td>"
          + "<td>" + formatId(r.x, 1) + "</td>"
          + "<td>" + formatId(r.v, 1) + "</td>"
          + '<td><button type="button" class="btn-del-row" data-del-obs="' + escapeHtml(r.id) + '" aria-label="Hapus baris ' + (i + 1) + '">Hapus</button></td>'
          + "</tr>";
      }
      tbody.innerHTML = html;

      var delBtns = tbody.querySelectorAll("[data-del-obs]");
      for (var d = 0; d < delBtns.length; d++) {
        (function (btn) {
          btn.addEventListener("click", function () {
            var targetId = btn.getAttribute("data-del-obs");
            deleteObservation(targetId);
          });
        })(delBtns[d]);
      }
    }

    if (sumEl) {
      sumEl.textContent = totalRows + " baris pengamatan tersimpan";
    }
    if (infoEl) {
      infoEl.textContent = "Tabel " + (obsPage + 1) + " / " + totalPages;
    }
    if (prevBtn) prevBtn.disabled = obsPage === 0;
    if (nextBtn) nextBtn.disabled = obsPage >= totalPages - 1;
    if (clearBtn) clearBtn.disabled = totalRows === 0;

    renderSummary();
  }

  function deleteObservation(id) {
    var st = getState();
    var next = [];
    for (var i = 0; i < st.observations.length; i++) {
      if (st.observations[i].id !== id) next.push(st.observations[i]);
    }
    st.observations = next;
    saveState();
    playSfx("click");
    renderTable();
    if (window.LabSim && typeof window.LabSim.updateRecordCount === "function") {
      window.LabSim.updateRecordCount();
    }
    notifyStatus("1 baris data pengamatan dihapus.");
  }

  function confirmClearAllObs() {
    var st = getState();
    if (st.observations.length === 0) return;
    if (!window.LabApp || typeof window.LabApp.showInlineConfirm !== "function") return;
    window.LabApp.showInlineConfirm(
      "Hapus Semua Data Pengamatan?",
      "Seluruh " + st.observations.length + " baris data pada tabel akan dihapus. Jawaban refleksi dan evaluasi tetap tersimpan.",
      function () {
        st.observations = [];
        obsPage = 0;
        saveState();
        renderTable();
        if (window.LabSim && typeof window.LabSim.updateRecordCount === "function") {
          window.LabSim.updateRecordCount();
        }
        notifyStatus("Tabel data pengamatan dikosongkan.");
      },
      "Ya, Hapus Semua"
    );
  }

  /* ---------------- Hal 3-5: Render Evaluasi 5 Soal ---------------- */

  function renderQuizCard(q) {
    var slot = document.getElementById(q.slotId);
    if (!slot) return;

    var st = getState();
    var picked = st.quizAnswers[q.id] || "";
    var isAnswered = Boolean(picked);
    var isCorrect = picked === q.answer;

    var chipClass = "quiz-status-chip";
    var chipText = "Belum dijawab";
    if (isAnswered) {
      chipClass += isCorrect ? " is-correct" : " is-wrong";
      chipText = isCorrect ? "Benar (+20)" : "Perlu dicek";
    }

    var optsClass = q.layout === "stack" ? "quiz-options-stack" : "quiz-options-grid";
    var optsHtml = "";
    for (var i = 0; i < q.options.length; i++) {
      var opt = q.options[i];
      var cls = "quiz-opt-btn";
      if (isAnswered) {
        if (opt.key === picked) {
          cls += isCorrect ? " is-correct" : " is-wrong";
        } else if (!isCorrect && opt.key === q.answer) {
          cls += " is-reveal-correct";
        }
      }
      optsHtml += '<button type="button" class="' + cls + '" data-quiz-id="' + q.id + '" data-quiz-key="' + opt.key + '" aria-pressed="' + (opt.key === picked ? "true" : "false") + '">'
        + '<span class="quiz-opt-key">' + opt.key + '</span>'
        + '<span class="quiz-opt-text">' + escapeHtml(opt.text) + '</span>'
        + "</button>";
    }

    var fbClass = "quiz-feedback";
    var fbText = "Pilih salah satu jawaban di atas untuk melihat umpan balik dan pembahasan singkat.";
    if (isAnswered) {
      fbClass += isCorrect ? " is-correct" : " is-wrong";
      fbText = (isCorrect ? "Tepat sekali! " : "Belum tepat (kunci: " + q.answer + "). ") + q.explain;
    }

    slot.innerHTML =
      '<div class="quiz-head">'
      + '<span class="quiz-num-badge">Soal ' + q.num + ' dari ' + QUIZ_QUESTIONS.length + '</span>'
      + '<span class="' + chipClass + '">' + chipText + '</span>'
      + "</div>"
      + '<p class="quiz-prompt">' + q.promptHtml + "</p>"
      + (q.visualSvg ? '<div class="quiz-visual">' + q.visualSvg + "</div>" : "")
      + '<div class="' + optsClass + '" role="group" aria-label="Pilihan jawaban soal ' + q.num + '">'
      + optsHtml
      + "</div>"
      + '<div class="' + fbClass + '" role="status" aria-live="polite">' + escapeHtml(fbText) + "</div>";

    var btns = slot.querySelectorAll("[data-quiz-id]");
    for (var b = 0; b < btns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          handleQuizPick(btn.getAttribute("data-quiz-id"), btn.getAttribute("data-quiz-key"));
        });
      })(btns[b]);
    }
  }

  function renderAllQuizzes() {
    for (var i = 0; i < QUIZ_QUESTIONS.length; i++) {
      renderQuizCard(QUIZ_QUESTIONS[i]);
    }
    renderSummary();
  }

  function handleQuizPick(qid, key) {
    var st = getState();
    var targetQ = null;
    for (var i = 0; i < QUIZ_QUESTIONS.length; i++) {
      if (QUIZ_QUESTIONS[i].id === qid) {
        targetQ = QUIZ_QUESTIONS[i];
        break;
      }
    }
    if (!targetQ) return;

    st.quizAnswers[qid] = key;
    saveState();

    if (key === targetQ.answer) {
      playSfx("correct");
      notifyStatus("Soal " + targetQ.num + ": jawaban benar!");
    } else {
      playSfx("wrong");
      notifyStatus("Soal " + targetQ.num + ": periksa kembali pembahasannya.");
    }

    renderQuizCard(targetQ);
    renderSummary();

    /* Nada selesai ketika kelima soal sudah terjawab */
    var sum = getQuizSummary();
    if (sum.answered === sum.total) {
      setTimeout(function () {
        playSfx("complete");
      }, 220);
    }
  }

  function confirmResetQuiz() {
    var sum = getQuizSummary();
    if (sum.answered === 0) {
      notifyStatus("Belum ada jawaban evaluasi yang perlu direset.");
      return;
    }
    if (!window.LabApp || typeof window.LabApp.showInlineConfirm !== "function") return;
    window.LabApp.showInlineConfirm(
      "Ulangi Evaluasi?",
      "Pilihan jawaban pada 5 soal evaluasi akan dikosongkan. Tabel pengamatan dan catatan refleksimu tetap aman.",
      function () {
        var st = getState();
        st.quizAnswers = {};
        saveState();
        renderAllQuizzes();
        notifyStatus("Evaluasi dikosongkan. Silakan coba kembali.");
      },
      "Ya, Ulangi"
    );
  }

  /* ---------------- Hal 6: Ringkasan Skor & Kelengkapan ---------------- */

  function renderSummary() {
    var st = getState();
    var sum = getQuizSummary();

    var ring = document.getElementById("lkpd-score-ring");
    var valEl = document.getElementById("lkpd-score-value");
    var capEl = document.getElementById("lkpd-score-caption");
    var badgeEl = document.getElementById("lkpd-score-badge");
    var listEl = document.getElementById("lkpd-completion-list");

    if (valEl) valEl.textContent = String(sum.score);
    if (ring) {
      ring.classList.remove("is-high", "is-mid");
      if (sum.answered > 0 && sum.score >= 80) ring.classList.add("is-high");
      else if (sum.answered > 0 && sum.score >= 60) ring.classList.add("is-mid");
    }
    if (capEl) {
      capEl.textContent = sum.answered === 0
        ? "Belum ada soal evaluasi yang dijawab."
        : sum.correct + " benar dari " + sum.total + " soal (" + sum.answered + " terjawab).";
    }
    if (badgeEl) {
      if (sum.answered < sum.total) {
        badgeEl.textContent = sum.answered === 0 ? "Mulai kerjakan di Hal 3\u20135" : "Masih ada " + (sum.total - sum.answered) + " soal belum dijawab";
      } else if (sum.score >= 80) {
        badgeEl.textContent = "Sangat Baik \u2014 konsep GLB/GLBB dikuasai!";
      } else if (sum.score >= 60) {
        badgeEl.textContent = "Cukup Baik \u2014 tinjau kembali pembahasan.";
      } else {
        badgeEl.textContent = "Perlu Penguatan \u2014 coba simulasi ulang.";
      }
    }

    if (listEl) {
      var hasName = Boolean((st.reflections.studentName || "").trim());
      var obsCount = st.observations.length;
      var refDone = 0;
      for (var r = 0; r < REFLECTION_QUESTIONS.length; r++) {
        if ((st.reflections[REFLECTION_QUESTIONS[r].id] || "").trim().length > 0) refDone++;
      }

      listEl.innerHTML =
        '<li class="completion-item' + (hasName ? " is-done" : "") + '">'
        + '<span>Identitas Murid (Hal 1)</span>'
        + '<span class="completion-state">' + (hasName ? "Terisi" : "Belum diisi") + '</span>'
        + '</li>'
        + '<li class="completion-item' + (obsCount > 0 ? " is-done" : "") + '">'
        + '<span>Tabel Pengamatan (Hal 1)</span>'
        + '<span class="completion-state">' + (obsCount > 0 ? obsCount + " baris" : "0 baris") + '</span>'
        + '</li>'
        + '<li class="completion-item' + (refDone === 3 ? " is-done" : "") + '">'
        + '<span>Pertanyaan Reflektif (Hal 2)</span>'
        + '<span class="completion-state">' + refDone + " / 3 dijawab" + '</span>'
        + '</li>'
        + '<li class="completion-item' + (sum.answered === sum.total ? " is-done" : "") + '">'
        + '<span>Evaluasi Penerapan (Hal 3\u20135)</span>'
        + '<span class="completion-state">' + sum.answered + " / " + sum.total + " soal" + '</span>'
        + '</li>';
    }
  }

  /* ---------------- Ekspor Offline Microsoft Word (.doc) ---------------- */

  function sanitizeFilenamePart(str) {
    var cleaned = String(str || "")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9\-_]/g, "")
      .slice(0, 32);
    return cleaned;
  }

  function downloadLkpdAsDoc() {
    playSfx("click");
    var st = getState();
    var statusEl = document.getElementById("lkpd-export-status");

    function setExportStatus(msg, isError) {
      if (statusEl) {
        statusEl.textContent = msg;
        statusEl.className = "export-status" + (isError ? " is-error" : "");
      }
      notifyStatus(msg);
    }

    var studentName = (st.reflections.studentName || "").trim() || "-";
    var groupName = (st.reflections.groupName || "").trim() || "-";
    var nameSlug = sanitizeFilenamePart(st.reflections.studentName || "");
    var safeName = nameSlug ? "LKPD-GLB-GLBB-" + nameSlug + ".doc" : "LKPD-GLB-GLBB.doc";

    function formatMultiline(val) {
      var text = (val || "").trim() || "-";
      return escapeHtml(text).replace(/\r?\n/g, "<br>");
    }

    var headers = ["No", "Skenario / Mode", "x0 (m)", "v0 (m/s)", "a (m/s2)", "t (s)", "x (m)", "vt (m/s)", "Keterangan"];
    var headerCells = headers.map(function (h) {
      return "<th>" + escapeHtml(h) + "</th>";
    }).join("");

    var bodyRows = "";
    if (st.observations.length > 0) {
      for (var i = 0; i < st.observations.length; i++) {
        var r = st.observations[i];
        var cells = [
          String(i + 1),
          r.scenario || r.mode || "-",
          formatId(r.x0, 0),
          formatId(r.v0, 0),
          formatId(r.a, 1),
          formatId(r.t, 2),
          formatId(r.x, 1),
          formatId(r.v, 1),
          r.note || "-"
        ];
        bodyRows += "<tr>" + cells.map(function (c) {
          return "<td>" + escapeHtml(c) + "</td>";
        }).join("") + "</tr>";
      }
    } else {
      bodyRows = '<tr><td colspan="9" style="text-align:center;color:#64748b;">Belum ada data pengamatan yang dicatat.</td></tr>';
    }

    var refHtml = "";
    for (var rf = 0; rf < REFLECTION_QUESTIONS.length; rf++) {
      var rq = REFLECTION_QUESTIONS[rf];
      refHtml += '<div class="qa-box">'
        + '<p class="question"><strong>' + (rf + 1) + ". " + escapeHtml(rq.question) + "</strong></p>"
        + '<p class="answer">' + formatMultiline(st.reflections[rq.id]) + "</p>"
        + "</div>";
    }

    var sum = getQuizSummary();
    var quizRows = "";
    for (var qi = 0; qi < QUIZ_QUESTIONS.length; qi++) {
      var q = QUIZ_QUESTIONS[qi];
      var pick = st.quizAnswers[q.id] || "-";
      var stLabel = pick === "-" ? "Belum dijawab" : (pick === q.answer ? "Benar" : "Salah");
      quizRows += "<tr>"
        + '<td style="text-align:center;">' + q.num + "</td>"
        + '<td style="text-align:center;">' + escapeHtml(pick) + "</td>"
        + '<td style="text-align:center;">' + escapeHtml(q.answer) + "</td>"
        + '<td style="text-align:center;">' + escapeHtml(stLabel) + "</td>"
        + "</tr>";
    }

    var dateText = "";
    try {
      dateText = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      dateText = new Date().toISOString().slice(0, 10);
    }

    var title = "LKPD Gerak Lurus Beraturan dan Berubah Beraturan";
    var docHtml = '<!DOCTYPE html>'
      + '<html xmlns:o="urn:schemas-microsoft-com:office:office"'
      + ' xmlns:w="urn:schemas-microsoft-com:office:word"'
      + ' xmlns="http://www.w3.org/TR/REC-html40">'
      + "<head>"
      + '<meta charset="utf-8">'
      + "<title>" + escapeHtml(title) + "</title>"
      + "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->"
      + "<style>"
      + "@page WordSection1 { size: 21cm 29.7cm; margin: 1.8cm; }"
      + "div.WordSection1 { page: WordSection1; }"
      + "body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0f172a; line-height: 1.4; }"
      + "h1 { font-size: 15.5pt; color: #0369a1; margin: 0 0 6pt 0; border-bottom: 2px solid #0369a1; padding-bottom: 4pt; }"
      + "h2 { font-size: 12pt; color: #0c4a6e; margin: 13pt 0 5pt 0; }"
      + ".meta-table, .data-table { width: 100%; border-collapse: collapse; margin-bottom: 9pt; }"
      + ".meta-table td { padding: 2.5pt 5pt; border: none; vertical-align: top; font-size: 10.5pt; }"
      + ".data-table th, .data-table td { border: 1px solid #334155; padding: 4.5pt 5pt; font-size: 9.5pt; text-align: left; }"
      + ".data-table th { background-color: #e0f2fe; font-weight: bold; color: #0c4a6e; }"
      + ".qa-box { border: 1px solid #cbd5e1; padding: 6pt 8pt; margin-bottom: 7pt; background-color: #f8fafc; }"
      + ".question { margin: 0 0 3pt 0; font-size: 10.5pt; } .answer { margin: 0; font-size: 10.5pt; }"
      + ".score-box { border: 1.5px solid #0369a1; background-color: #f0f9ff; padding: 6pt 9pt; margin-bottom: 7pt; font-size: 10.5pt; }"
      + "</style></head><body><div class=\"WordSection1\">"
      + "<h1>" + escapeHtml(title) + "</h1>"
      + '<table class="meta-table">'
      + '<tr><td style="width:130pt;"><strong>Nama Murid</strong></td><td>: ' + escapeHtml(studentName) + "</td></tr>"
      + "<tr><td><strong>Kelompok / Tim</strong></td><td>: " + escapeHtml(groupName) + "</td></tr>"
      + "<tr><td><strong>Tanggal</strong></td><td>: " + escapeHtml(dateText) + "</td></tr>"
      + "</table>"
      + "<h2>A. Tabel Data Pengamatan</h2>"
      + '<table class="data-table"><thead><tr>' + headerCells + "</tr></thead><tbody>" + bodyRows + "</tbody></table>"
      + "<h2>B. Pertanyaan Analisis &amp; Refleksi</h2>"
      + refHtml
      + "<h2>C. Ringkasan Skor Evaluasi</h2>"
      + '<div class="score-box">Skor diperoleh: <strong>' + escapeHtml(String(sum.score)) + " / 100</strong> ("
      + escapeHtml(String(sum.correct)) + " benar dari " + escapeHtml(String(sum.total)) + " soal; "
      + escapeHtml(String(sum.answered)) + " soal dijawab).</div>"
      + '<table class="data-table"><thead><tr>'
      + '<th style="text-align:center;">Soal</th>'
      + '<th style="text-align:center;">Jawaban Murid</th>'
      + '<th style="text-align:center;">Kunci</th>'
      + '<th style="text-align:center;">Status</th>'
      + "</tr></thead><tbody>" + quizRows + "</tbody></table>"
      + "</div></body></html>";

    try {
      var blob = new Blob(["\uFEFF", docHtml], { type: "application/msword;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = safeName;
      document.body.appendChild(link);
      link.click();
      if (link.parentNode) link.parentNode.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      playSfx("complete");
      setExportStatus("Berhasil mengunduh " + safeName + ".", false);
    } catch (err) {
      setExportStatus("Unduhan otomatis diblokir oleh peramban atau iframe. Pastikan izin unduhan aktif.", true);
    }
  }

  /* ---------------- Binding Event & Inisialisasi ---------------- */

  function bindInputs() {
    var nameEl = document.getElementById("lkpd-student-name");
    var groupEl = document.getElementById("lkpd-group-name");

    if (nameEl) {
      nameEl.addEventListener("input", function () {
        getState().reflections.studentName = nameEl.value;
        saveState();
        renderSummary();
      });
    }
    if (groupEl) {
      groupEl.addEventListener("input", function () {
        getState().reflections.groupName = groupEl.value;
        saveState();
      });
    }

    for (var i = 0; i < REFLECTION_QUESTIONS.length; i++) {
      (function (rq) {
        var ta = document.getElementById(rq.inputId);
        if (!ta) return;
        ta.addEventListener("input", function () {
          getState().reflections[rq.id] = ta.value;
          saveState();
          renderSummary();
        });
      })(REFLECTION_QUESTIONS[i]);
    }

    var obsPrev = document.getElementById("obs-page-prev");
    var obsNext = document.getElementById("obs-page-next");
    if (obsPrev) {
      obsPrev.addEventListener("click", function () {
        playSfx("click");
        if (obsPage > 0) {
          obsPage--;
          renderTable();
        }
      });
    }
    if (obsNext) {
      obsNext.addEventListener("click", function () {
        playSfx("click");
        var totalPages = Math.max(1, Math.ceil(getState().observations.length / ROWS_PER_PAGE));
        if (obsPage < totalPages - 1) {
          obsPage++;
          renderTable();
        }
      });
    }

    var clearBtn = document.getElementById("btn-clear-obs");
    if (clearBtn) {
      clearBtn.addEventListener("click", confirmClearAllObs);
    }

    var resetQuizBtn = document.getElementById("btn-reset-quiz");
    if (resetQuizBtn) {
      resetQuizBtn.addEventListener("click", confirmResetQuiz);
    }

    var downloadBtn = document.getElementById("btn-download-doc");
    if (downloadBtn) {
      downloadBtn.addEventListener("click", downloadLkpdAsDoc);
    }
  }

  function refreshAll() {
    syncIdentityInputs();
    renderTable();
    renderAllQuizzes();
  }

  function init() {
    if (!document.getElementById("lkpd-obs-tbody")) return;

    bindInputs();
    refreshAll();

    /* Sinkronkan otomatis setiap kali pengguna membuka langkah 4. LKPD */
    var lkpdScreen = document.querySelector('[data-screen="lkpd"]');
    if (lkpdScreen && window.MutationObserver) {
      var obs = new MutationObserver(function () {
        if (!lkpdScreen.hidden) {
          refreshAll();
        }
      });
      obs.observe(lkpdScreen, { attributes: true, attributeFilter: ["hidden"] });
    }

    window.LabLkpd = {
      renderTable: renderTable,
      refreshAll: refreshAll,
      downloadDoc: downloadLkpdAsDoc,
      getQuizSummary: getQuizSummary
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

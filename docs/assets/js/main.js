/* Main UI controller: language toggle, Workflow Theater sync, clipboard copy, localhost live reload */

(function () {
  const SPEEDS = [0.5, 1, 1.5, 2];
  let speedIdx = 1; // default 1x
  let currentTrack = "B";   // 가장 이해하기 쉬운 실행을 먼저 보여 준다
  let currentTrackASub = "mc";
  let currentLang = detectInitialLang();
  let heroCtrl = null;
  let theater = null;
  let toastTimer = null;
  let scrubberItems = [];

  function detectInitialLang() {
    const saved = localStorage.getItem("ar_lang");
    if (saved === "ko" || saved === "en") return saved;
    return "en";
  }

  function t(key) {
    const dict = window.AR_I18N[currentLang] || window.AR_I18N.en;
    return dict[key] || window.AR_I18N.en[key] || key;
  }

  function pickText(val) {
    if (typeof val === "string") return val;
    if (!val) return "";
    return val[currentLang] || val.en || "";
  }

  function currentScenarioKey() {
    if (currentTrack === "A") {
      return currentTrackASub === "mc" ? "A_mc" : "A_quantum";
    }
    return currentTrack;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 1900);
  }

  function execCommandCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  function pausePlayback() {
    if (theater && theater.isPlaying()) {
      theater.setPlaying(false);
      updatePlayButtonUI();
    }
  }

  function applyI18n() {
    document.documentElement.lang = currentLang;
    document.title = t("page_title");

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val.indexOf("<br>") >= 0) {
        el.innerHTML = val;
      } else {
        el.textContent = val;
      }
    });

    const prevBtn = document.getElementById("wf-prev");
    if (prevBtn) prevBtn.setAttribute("aria-label", t("aria_prev"));
    const nextBtn = document.getElementById("wf-next");
    if (nextBtn) nextBtn.setAttribute("aria-label", t("aria_next"));

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang-btn") === currentLang ? "true" : "false");
    });

    if (heroCtrl) heroCtrl.setLang(currentLang);
    if (window.AR_TRACK_DEMOS && window.AR_TRACK_DEMOS.setLang) {
      window.AR_TRACK_DEMOS.setLang(currentLang);
    }
    if (theater) {
      theater.setLang(currentLang);
      updatePlayButtonUI();
      renderScenarioHeader();
      renderScrubber();
      renderInspector(theater.getStep());
    }
  }

  const SCENARIO_DEMO_HASH = {
    A_mc: "#track-a-general",
    A_quantum: "#track-a-quantum",
    B: "#track-b-spmv",
    C: "#track-c-theorem",
    D: "#track-d-repro"
  };

  function renderScenarioHeader() {
    const key = currentScenarioKey();
    const sc = window.AR_SCENARIOS[key];
    const tagEl = document.getElementById("scenario-tag");
    const qEl = document.getElementById("scenario-question");
    const linkEl = document.getElementById("scenario-run-link");
    if (tagEl) {
      tagEl.textContent = pickText(sc.tag);
      tagEl.hidden = currentTrack === "A";
    }
    if (qEl) qEl.textContent = pickText(sc.question);
    const noteEl = document.getElementById("scenario-note");
    if (noteEl) {
      noteEl.textContent = pickText(sc.note);
      noteEl.hidden = !sc.note;
    }
    if (linkEl && SCENARIO_DEMO_HASH[key]) {
      linkEl.setAttribute("href", "demos.html" + SCENARIO_DEMO_HASH[key]);
    }

    const subSwitch = document.getElementById("track-a-subswitch");
    if (subSwitch) subSwitch.hidden = currentTrack !== "A";
  }

  function renderScrubber() {
    const sc = window.AR_SCENARIOS[currentScenarioKey()];
    const wrap = document.getElementById("wf-scrubber");
    if (!wrap) return;
    const activeIdx = theater ? theater.getStep() : 0;

    wrap.innerHTML = sc.nodes.map(function (n, i) {
      const cls = ["scrub-btn"];
      if (i === activeIdx) cls.push("is-active");
      if (n.gate) cls.push("is-gate");
      if (n.skipped) cls.push("is-skipped");
      return '<button type="button" class="' + cls.join(" ") + '" data-scrub-idx="' + i + '">' +
        "<span>" + (i + 1) + ". " + pickText(n.short) + "</span>" +
        '<span class="scrub-progress" data-scrub-bar="' + i + '"></span>' +
        "</button>";
    }).join("");

    // Cache DOM references to avoid per-frame querySelectorAll in updateScrubberProgress
    scrubberItems = [];
    wrap.querySelectorAll("[data-scrub-idx]").forEach(function (btn) {
      const idx = parseInt(btn.getAttribute("data-scrub-idx"), 10);
      const bar = btn.querySelector("[data-scrub-bar]");
      scrubberItems.push({ idx: idx, btn: btn, bar: bar });
      btn.addEventListener("click", function () {
        pausePlayback();
        if (theater) theater.goTo(idx);
      });
    });
  }

  function updateScrubberProgress(activeIdx, progress) {
    for (let i = 0; i < scrubberItems.length; i++) {
      const item = scrubberItems[i];
      item.btn.classList.toggle("is-active", item.idx === activeIdx);
      if (item.bar) {
        const scale = item.idx < activeIdx ? 1 : (item.idx === activeIdx ? Math.max(0, Math.min(1, progress)) : 0);
        item.bar.style.transform = "scaleX(" + scale.toFixed(3) + ")";
      }
    }
  }

  function renderInspector(stepIdx) {
    const sc = window.AR_SCENARIOS[currentScenarioKey()];
    const step = sc.steps[stepIdx];
    const node = sc.nodes[stepIdx];
    if (!step) return;

    const counter = document.getElementById("wf-step-counter");
    if (counter) counter.textContent = (stepIdx + 1) + " / " + sc.steps.length;

    const stepId = document.getElementById("ins-step-id");
    if (stepId) stepId.textContent = step.id;

    const permEl = document.getElementById("ins-perm");
    if (permEl) {
      const permMap = {
        ro:   { key: "perm_ro",   cls: "perm-ro" },
        rw:   { key: "perm_rw",   cls: "perm-rw" },
        gate: { key: "perm_gate", cls: "perm-gate" },
        ctrl: { key: "perm_ctrl", cls: "perm-ctrl" },
        skip: { key: "perm_skip", cls: "perm-ctrl" }
      };
      const meta = permMap[step.perm] || permMap.ctrl;
      permEl.className = "perm-badge " + meta.cls;
      permEl.textContent = t(meta.key);
    }

    const titleEl = document.getElementById("ins-title");
    if (titleEl) titleEl.textContent = pickText(step.title);

    const vendorsEl = document.getElementById("ins-vendors");
    if (vendorsEl && theater) {
      vendorsEl.innerHTML = node.vendors.map(function (vKey) {
        const entry = theater.VENDOR_LABELS[vKey];
        const lbl = entry ? pickText(entry) : vKey;
        return '<span class="v-chip"><i class="mark mark-' + vKey + '" aria-hidden="true"></i>' + lbl + "</span>";
      }).join("");
    }

    const sumEl = document.getElementById("ins-summary");
    if (sumEl) sumEl.textContent = pickText(step.summary);

    const ruleEl = document.getElementById("ins-rule");
    if (ruleEl) ruleEl.textContent = pickText(step.rule);

    const fileEl = document.getElementById("ins-file");
    if (fileEl) fileEl.textContent = step.file;

    const stEl = document.getElementById("ins-status");
    if (stEl) {
      stEl.textContent = pickText(step.status);
      stEl.className = "artifact-status " + (step.statusKind || "st-pass");
    }

    const codeEl = document.getElementById("ins-code");
    if (codeEl) codeEl.textContent = step.code;
  }

  const ICON_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  const ICON_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';

  function updatePlayButtonUI() {
    if (!theater) return;
    const btn = document.getElementById("wf-play-toggle");
    const icon = document.getElementById("wf-play-icon");
    const label = document.getElementById("wf-play-label");
    const playing = theater.isPlaying();
    if (btn) btn.setAttribute("aria-pressed", playing ? "true" : "false");
    if (icon) icon.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    if (label) label.textContent = playing ? t("ctrl_pause") : t("ctrl_play");
  }

  function selectTrack(track, scrollToWorkflow) {
    currentTrack = track;
    document.querySelectorAll(".track-tab").forEach(function (tab) {
      const active = tab.getAttribute("data-track") === track;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    const panel = document.getElementById("wf-tabpanel");
    if (panel) panel.setAttribute("aria-labelledby", "tab-track-" + track);
    renderScenarioHeader();
    renderScrubber();
    if (theater) {
      theater.setScenario(currentScenarioKey());
    }
    if (scrollToWorkflow) {
      const sec = document.getElementById("workflow");
      if (sec) sec.scrollIntoView({ behavior: "smooth" });
    }
  }

  function init() {
    heroCtrl = window.AR_CANVAS.createHeroHub();

    let lastRenderedStep = -1;
    theater = window.AR_CANVAS.createWorkflowTheater(
      function (idx, progress, progressOnly) {
        updateScrubberProgress(idx, progress);
        if (!progressOnly || idx !== lastRenderedStep) {
          lastRenderedStep = idx;
          renderInspector(idx);
        }
      },
      function () {
        updatePlayButtonUI();
      }
    );

    window.AR_TRACK_DEMOS.init();

    // Language buttons
    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentLang = btn.getAttribute("data-lang-btn");
        localStorage.setItem("ar_lang", currentLang);
        applyI18n();
        syncThemeBtn();
      });
    });

    function syncThemeBtn() {
      const tbtn = document.getElementById("theme-toggle");
      if (!tbtn) return;
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      tbtn.setAttribute("aria-pressed", dark ? "true" : "false");
      const lbl = currentLang === "ko"
        ? (dark ? "라이트 모드로 전환" : "다크 모드로 전환")
        : (dark ? "Switch to light mode" : "Switch to dark mode");
      tbtn.setAttribute("aria-label", lbl);
      tbtn.setAttribute("title", lbl);
    }

    const themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        if (next === "dark") document.documentElement.setAttribute("data-theme", "dark");
        else document.documentElement.removeAttribute("data-theme");
        try { localStorage.setItem("ar_theme", next); } catch (e) {}
        syncThemeBtn();
      });
    }
    syncThemeBtn();

    // Track tabs
    document.querySelectorAll(".track-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        selectTrack(tab.getAttribute("data-track"), false);
      });
    });

    // Track A sub-scenario switch
    document.querySelectorAll("[data-scenario-a]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentTrackASub = btn.getAttribute("data-scenario-a");
        document.querySelectorAll("[data-scenario-a]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        renderScenarioHeader();
        renderScrubber();
        if (theater) theater.setScenario(currentScenarioKey());
      });
    });

    // Playback controls
    const playBtn = document.getElementById("wf-play-toggle");
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        theater.setPlaying(!theater.isPlaying());
        updatePlayButtonUI();
      });
    }
    const prevBtn = document.getElementById("wf-prev");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        pausePlayback();
        theater.prev();
      });
    }
    const nextBtn = document.getElementById("wf-next");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        pausePlayback();
        theater.next();
      });
    }

    const speedBtn = document.getElementById("wf-speed");
    if (speedBtn) {
      speedBtn.textContent = SPEEDS[speedIdx] + "x";
      speedBtn.addEventListener("click", function () {
        speedIdx = (speedIdx + 1) % SPEEDS.length;
        const s = SPEEDS[speedIdx];
        theater.setSpeed(s);
        speedBtn.textContent = s + "x";
      });
    }

    // Copy buttons with real fallback & failure feedback
    document.querySelectorAll("[data-copy-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = document.getElementById(btn.getAttribute("data-copy-target"));
        if (!target) return;
        const text = target.textContent.trim();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            showToast(t("copied_toast"));
          }).catch(function () {
            showToast(execCommandCopy(text) ? t("copied_toast") : t("copy_fail_toast"));
          });
        } else {
          showToast(execCommandCopy(text) ? t("copied_toast") : t("copy_fail_toast"));
        }
      });
    });

    applyI18n();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

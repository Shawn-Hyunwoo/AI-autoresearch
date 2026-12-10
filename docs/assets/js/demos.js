/* Controller for docs/demos.html: bilingual toggle synced with index.html, hash deep-linking + scroll, run details */

(function () {
  let currentLang = detectInitialLang();
  const initialHashMatch = findHashRunId();
  let selectedId = initialHashMatch || window.AR_DEMOS_RUNS[0].id;

  function detectInitialLang() {
    const saved = localStorage.getItem("ar_lang");
    if (saved === "ko" || saved === "en") return saved;
    return "en";
  }

  function findHashRunId() {
    const hash = (window.location.hash || "").replace(/^#/, "");
    const found = window.AR_DEMOS_RUNS.find(function (r) { return r.id === hash; });
    return found ? found.id : null;
  }

  function t(key) {
    const dict = window.AR_DEMOS_I18N[currentLang] || window.AR_DEMOS_I18N.en;
    return dict[key] || window.AR_DEMOS_I18N.en[key] || key;
  }

  function pick(val) {
    if (typeof val === "string") return val;
    if (!val) return "";
    return val[currentLang] || val.en || "";
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyI18n() {
    document.documentElement.lang = currentLang;
    document.title = t("page_title");

    document.querySelectorAll("[data-demo-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-demo-i18n"));
    });

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang-btn") === currentLang ? "true" : "false");
    });

    renderOverview();
    renderTabs();
    renderDetail();
  }

  function scrollToDetailSection(smooth) {
    const sec = document.getElementById("run-detail");
    if (sec) sec.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }

  function selectRun(id, scrollToDetail) {
    if (!window.AR_DEMOS_RUNS.some(function (r) { return r.id === id; })) return;
    selectedId = id;
    if (history.replaceState) {
      history.replaceState(null, "", "#" + id);
    }
    renderOverview();
    renderTabs();
    renderDetail();
    if (scrollToDetail) {
      scrollToDetailSection(true);
    }
  }

  function renderOverview() {
    const tbody = document.getElementById("demos-overview-body");
    if (!tbody) return;
    tbody.innerHTML = window.AR_DEMOS_RUNS.map(function (r) {
      const selCls = r.id === selectedId ? "is-selected" : "";
      const fatalTxt = esc(pick(r.fatalSummary));
      const chkTxt = esc(pick(r.checkerSummary));
      const costTxt = r.calls.total + " / " + esc(pick(r.elapsed));

      return '<tr class="' + selCls + '" data-ov-id="' + esc(r.id) + '" tabindex="0">' +
        '<td><div class="ov-run-name"><strong>' + esc(pick(r.shortLabel)) + "</strong>" +
        '<span class="ov-run-branch mono">' + esc(r.branch) + "</span></div></td>" +
        "<td>" + esc(pick(r.overviewResult)) + "</td>" +
        '<td class="ov-nowrap">' + fatalTxt + "</td>" +
        '<td class="ov-nowrap">' + chkTxt + "</td>" +
        '<td class="ov-nowrap">' + costTxt + "</td>" +
        '<td class="ov-act-cell"><span class="ov-inspect">' + esc(t("ov_inspect")) + "</span></td>" +
        "</tr>";
    }).join("");

    tbody.querySelectorAll("[data-ov-id]").forEach(function (tr) {
      tr.addEventListener("click", function () {
        selectRun(tr.getAttribute("data-ov-id"), true);
      });
      tr.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectRun(tr.getAttribute("data-ov-id"), true);
        }
      });
    });
  }

  function renderTabs() {
    const wrap = document.getElementById("demos-tabs");
    if (!wrap) return;
    wrap.innerHTML = window.AR_DEMOS_RUNS.map(function (r) {
      const active = r.id === selectedId;
      const cls = ["run-tab"];
      if (active) cls.push("is-active");
      return '<button type="button" id="run-tab-' + esc(r.id) + '" class="' + cls.join(" ") + '" role="tab" aria-selected="' +
        (active ? "true" : "false") + '" aria-controls="demos-detail-panel" data-run-tab="' + esc(r.id) + '">' +
        '<span class="tab-code mono">' + esc(r.code) + "</span>" +
        "<span>" + esc(pick(r.shortLabel)) + "</span>" +
        "</button>";
    }).join("");

    wrap.querySelectorAll("[data-run-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectRun(btn.getAttribute("data-run-tab"), false);
      });
    });
  }

  function renderDetail() {
    const panel = document.getElementById("demos-detail-panel");
    if (!panel) return;
    const r = window.AR_DEMOS_RUNS.find(function (x) { return x.id === selectedId; }) || window.AR_DEMOS_RUNS[0];
    panel.setAttribute("aria-labelledby", "run-tab-" + r.id);

    const cols = pick(r.tableCols);
    const numCols = cols.map(function (_, ci) {
      if (ci === 0) return false;
      const vals = r.tableRows.map(function (row) { return String(pick(row.cells[ci]) || "").trim(); });
      return vals.length > 0 && vals.every(function (v) {
        return v === "-" || /^[-+~<>]?\$?\d[\d.,]*(?:%|x|ms|s|m|\s*ms)?$/i.test(v);
      });
    });
    const thead = "<thead><tr>" + cols.map(function (c, ci) {
      return '<th' + (numCols[ci] ? ' class="num-col"' : "") + ">" + esc(c) + "</th>";
    }).join("") + "</tr></thead>";
    const tbody = "<tbody>" + r.tableRows.map(function (row) {
      let trCls = "";
      if (row.highlight === "pass" || row.highlight === true) trCls = ' class="row-highlight"';
      else if (row.highlight === "warn") trCls = ' class="row-warn"';
      return "<tr" + trCls + ">" + row.cells.map(function (cell, ci) {
        return "<td" + (numCols[ci] ? ' class="num-col"' : "") + ">" + esc(pick(cell)) + "</td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody>";

    const auditsHtml = r.audits.map(function (a) {
      const itemCls = a.kind === "fatal" ? "is-fatal" : (a.kind === "clean" ? "is-clean" : "");
      const badgeCls = a.kind === "fatal" ? "av-accepted" : (a.kind === "clean" ? "av-clean" : "av-check");
      return '<li class="audit-item ' + itemCls + '">' +
        '<div class="audit-item-head">' +
          '<span class="audit-who">' + esc(a.who) + "</span>" +
          '<span class="audit-verdict ' + badgeCls + '">' + esc(pick(a.badge)) + "</span>" +
        "</div>" +
        "<p>" + esc(pick(a.text)) + "</p>" +
        "</li>";
    }).join("");

    const noteHtml = r.tableNote
      ? '<p class="table-note">' + esc(pick(r.tableNote)) + "</p>"
      : "";

    const artifactHtml = window.AR_DEMOS_ARTIFACTS && window.AR_DEMOS_ARTIFACTS.render
      ? window.AR_DEMOS_ARTIFACTS.render(r, currentLang)
      : "";

    panel.innerHTML =
      '<div class="rp-header">' +
        "<div>" +
          '<div class="rp-badges">' +
            '<span class="branch-tag mono">' + esc(r.branch) + "</span>" +
          "</div>" +
          '<h3 class="rp-title">' + esc(pick(r.title)) + "</h3>" +
          '<p class="rp-question">' + esc(pick(r.question)) + "</p>" +
        "</div>" +
        '<div class="rp-links">' +
          '<a class="rp-link rp-link-primary" href="' + esc(r.links.diff) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_diff")) + "</a>" +
          '<a class="rp-link" href="' + esc(r.links.report) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_report")) + "</a>" +
          '<a class="rp-link" href="' + esc(r.links.audit) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_audit")) + "</a>" +
          '<a class="rp-link" href="' + esc(r.links.raw) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_raw")) + "</a>" +
          '<a class="rp-link" href="' + esc(r.links.checker) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_checker")) + "</a>" +
          (r.links.questions ? '<a class="rp-link" href="' + esc(r.links.questions) + '" target="_blank" rel="noopener noreferrer">' + esc(t("btn_questions")) + "</a>" : "") +
        "</div>" +
      "</div>" +

      '<div class="rp-telemetry">' +
        '<div class="tel-card"><span class="tel-lbl">' + esc(t("lbl_calls")) + '</span><span class="tel-val">' + r.calls.total + '</span><span class="tel-sub">' + esc(r.calls.detail) + "</span></div>" +
        '<div class="tel-card"><span class="tel-lbl">' + esc(t("lbl_elapsed")) + '</span><span class="tel-val">' + esc(pick(r.elapsed)) + '</span><span class="tel-sub mono">' + esc(t("lbl_run_id")) + ": " + esc(r.runId) + "</span></div>" +
        '<div class="tel-card"><span class="tel-lbl">' + esc(t("lbl_fatal")) + '</span><span class="tel-val">' + esc(pick(r.fatalSummary)) + "</span></div>" +
        '<div class="tel-card"><span class="tel-lbl">' + esc(t("lbl_checker")) + '</span><span class="tel-val">' + esc(pick(r.checkerSummary)) + "</span></div>" +
      "</div>" +

      (r.rolesLine
        ? '<div class="rp-roles"><span class="rp-roles-lbl">' + esc(t("lbl_roles")) + ":</span> <span>" + esc(pick(r.rolesLine)) + "</span></div>"
        : "") +

      '<div class="rp-verdict">' +
        '<span class="rp-verdict-lbl">' + esc(t("lbl_verdict")) + "</span>" +
        "<p>" + esc(pick(r.verdict)) + "</p>" +
      "</div>" +

      artifactHtml +

      '<div class="rp-grid">' +
        "<div>" +
          '<div class="rp-block-head">' +
            "<h4>" + esc(t("lbl_results_table")) + "</h4>" +
            '<span class="rp-source mono">' + esc(r.tableSource) + "</span>" +
          "</div>" +
          '<div class="metrics-table-wrap"><table class="metrics-table">' + thead + tbody + "</table></div>" +
          noteHtml +
        "</div>" +
        "<div>" +
          '<div class="rp-block-head"><h4>' + esc(t("lbl_audit_block")) + "</h4></div>" +
          '<ul class="audit-list">' + auditsHtml + "</ul>" +
        "</div>" +
      "</div>";

    if (window.AR_DEMOS_ARTIFACTS && window.AR_DEMOS_ARTIFACTS.bind) {
      window.AR_DEMOS_ARTIFACTS.bind(panel, currentLang);
    }
  }

  function init() {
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

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentLang = btn.getAttribute("data-lang-btn");
        localStorage.setItem("ar_lang", currentLang);
        applyI18n();
        syncThemeBtn();
      });
    });
    syncThemeBtn();

    window.addEventListener("hashchange", function () {
      const id = findHashRunId();
      if (id) {
        selectedId = id;
        renderOverview();
        renderTabs();
        renderDetail();
        scrollToDetailSection(true);
      }
    });

    applyI18n();

    // When arriving from index.html#track-*, scroll straight to the selected detail panel
    if (initialHashMatch) {
      requestAnimationFrame(function () {
        scrollToDetailSection(false);
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

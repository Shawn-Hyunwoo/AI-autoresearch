/* Auto-playing animated mini-visualizations for Section 2 (Tracks A, B, C, D) */

(function () {
  const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let currentLang = "en";

  function setupCanvas(id, renderFn) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    let visible = false;

    const obs = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    }, { threshold: 0.05 });
    obs.observe(canvas);

    function loop(now) {
      requestAnimationFrame(loop);
      if (!visible) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(10, Math.round(rect.width));
      const h = Math.max(10, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      renderFn(ctx, w, h, REDUCED_MOTION ? 2.5 : now * 0.001);
    }
    requestAnimationFrame(loop);
  }

  /* Track A: General Monte Carlo RMSE mean +- SE bars + Final Holdout sweep */
  function renderTrackA(ctx, w, h, t) {
    const cycle = t % 6.0;
    const isFinal = cycle > 3.6;
    const isKo = currentLang === "ko";

    const bars = [
      {
        label: "STD_MC@d16",
        val: 0.0184, fin: 0.0189, se: 0.0009, color: "#64748B",
        seeds:    [0.0175, 0.0192, 0.0181, 0.0188, 0.0184],
        finSeeds: [0.0179, 0.0198, 0.0186, 0.0194, 0.0188]
      },
      {
        label: "D1_A@d16",
        val: 0.0061, fin: 0.0064, se: 0.0004, color: "#34D399",
        seeds:    [0.0057, 0.0065, 0.0060, 0.0064, 0.0059],
        finSeeds: [0.0059, 0.0069, 0.0062, 0.0067, 0.0063]
      },
      {
        label: "D1_A@d64",
        val: 0.0211, fin: 0.0216, se: 0.0012, color: "#F59E0B",
        seeds:    [0.0199, 0.0223, 0.0207, 0.0218, 0.0208],
        finSeeds: [0.0203, 0.0228, 0.0212, 0.0222, 0.0215]
      }
    ];

    ctx.font = "600 10.5px 'JetBrains Mono', 'Noto Sans KR', monospace";
    ctx.fillStyle = isFinal ? "#34D399" : "#38BDF8";
    ctx.textAlign = "left";
    const headTxt = isKo
      ? (isFinal ? "최종 미사용 시험 (시드 1000..1004, AI 호출 0회) | RMSE 낮을수록 우수" : "본 실험 (5시드 평균 +- 오차) | RMSE 낮을수록 우수")
      : (isFinal ? "FINAL HOLDOUT (seeds 1000..1004, 0 AI calls) | RMSE lower=better" : "MAIN LOOP (5 seeds, mean +- SE) | RMSE lower=better");
    ctx.fillText(headTxt, 14, 22, w - 28);

    const baseX = w < 380 ? 86 : 102;
    const maxW = Math.max(80, w - baseX - 58);
    const reveal = Math.min(1, (cycle % 3.6) / 1.1);
    const maxScore = 0.025;

    bars.forEach(function (b, i) {
      const y = 48 + i * 48;
      const score = isFinal ? b.fin : b.val;
      const norm = Math.max(0.08, Math.min(1, score / maxScore));
      const bw = maxW * norm * reveal;

      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText(b.label, baseX - 10, y + 14, baseX - 16);

      // Track background
      ctx.fillStyle = "#121B2E";
      ctx.fillRect(baseX, y, maxW, 20);

      // Bar fill
      ctx.fillStyle = b.color + (isFinal ? "CC" : "99");
      ctx.fillRect(baseX, y, bw, 20);

      // Clamped error bar (never pokes left into labels)
      const sePx = maxW * (b.se / maxScore) * reveal;
      const errL = Math.max(baseX, baseX + bw - sePx);
      const errR = Math.min(baseX + maxW, baseX + bw + sePx);
      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(errL, y + 10);
      ctx.lineTo(errR, y + 10);
      ctx.moveTo(errL, y + 6);
      ctx.lineTo(errL, y + 14);
      ctx.moveTo(errR, y + 6);
      ctx.lineTo(errR, y + 14);
      ctx.stroke();

      // Seed dots (distinct holdout seeds during final phase)
      const seedArr = isFinal ? b.finSeeds : b.seeds;
      seedArr.forEach(function (s, si) {
        if (si / 5 <= reveal) {
          const sx = baseX + maxW * Math.min(1, s / maxScore);
          ctx.fillStyle = isFinal ? "#A7F3D0" : "#FFFFFF";
          ctx.beginPath();
          ctx.arc(sx, y + 27, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.fillStyle = "#F1F5F9";
      ctx.textAlign = "left";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.fillText(score.toFixed(4), baseX + maxW + 8, y + 14, 48);
    });
  }

  /* Track B: Alternating old <-> new benchmark rounds & median lines */
  function renderTrackB(ctx, w, h, t) {
    const cycle = t % 6.0;
    const shown = Math.min(10, Math.floor((cycle / 4.2) * 10) + 1);
    const isKo = currentLang === "ko";
    const compact = w < 420;

    ctx.font = "600 10.5px 'JetBrains Mono', 'Noto Sans KR', monospace";
    ctx.fillStyle = "#34D399";
    ctx.textAlign = "left";
    const leftHead = isKo
      ? "교대 측정: 기존 <-> 신규 (-38.1%)"
      : (compact ? "ALT: old <-> new (-38.1%)" : "ALTERNATING: old <-> new (-38.1%)");
    ctx.fillText(leftHead, 14, 20, compact ? w - 28 : w * 0.62);

    ctx.textAlign = "right";
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
    ctx.fillText(isKo ? "정확도 오차 <= 1e-12 통과" : "guard <= 1e-12 PASS", w - 14, compact ? 34 : 20, w - 28);

    const padL = 52, padR = 18, top = compact ? 48 : 38, bot = h - 28;
    const chartW = Math.max(100, w - padL - padR);
    const chartH = bot - top;

    const oldY = top + chartH * 0.24;
    const newY = top + chartH * 0.70;

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.beginPath(); ctx.moveTo(padL, oldY); ctx.lineTo(w - padR, oldY); ctx.stroke();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
    ctx.beginPath(); ctx.moveTo(padL, newY); ctx.lineTo(w - padR, newY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "500 10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#94A3B8";
    ctx.textAlign = "right";
    ctx.fillText("42.8ms", padL - 6, oldY + 3, padL - 10);
    ctx.fillStyle = "#34D399";
    ctx.fillText("26.4ms", padL - 6, newY + 3, padL - 10);

    const jitterOld = [-3, 4, -2, 3, -1];
    const jitterNew = [2, -3, 1, -2, 2];

    for (let i = 0; i < shown; i++) {
      const round = Math.floor(i / 2);
      const swapped = round % 2 === 1;
      const isNew = swapped ? (i % 2 === 0) : (i % 2 === 1);
      const x = padL + 10 + (i / 9) * (chartW - 20);
      const y = isNew ? (newY + jitterNew[round]) : (oldY + jitterOld[round]);

      ctx.fillStyle = isNew ? "#34D399" : "#94A3B8";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "600 9px 'JetBrains Mono', 'Noto Sans KR', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = isNew ? "#6EE7B7" : "#64748B";
      ctx.fillText(isKo ? (isNew ? "신규" : "기존") : (isNew ? "NEW" : "OLD"), x, bot + 14);
    }
  }

  /* Track C: 4-category counterexample scatter (Round 1 fail -> Round 2 pass) */
  function renderTrackC(ctx, w, h, t) {
    const cycle = t % 6.4;
    const round2 = cycle >= 3.2;
    const localT = cycle % 3.2;
    const isKo = currentLang === "ko";

    ctx.font = "600 10.5px 'JetBrains Mono', 'Noto Sans KR', monospace";
    ctx.fillStyle = round2 ? "#34D399" : "#FBBF24";
    ctx.textAlign = "left";
    const headTxt = isKo
      ? (round2 ? "2라운드: 2,400회 탐색, 반례 0건, 상한 정밀도 통과" : "1라운드: 4범주 탐색 -> 특이점 반례 발견!")
      : (round2 ? "ROUND 2: 2,400 probes, 0 counterexamples, tight bound" : "ROUND 1: 4-category hunt -> singular counterexample!");
    ctx.fillText(headTxt, 14, 22, w - 28);

    const boxX = 16, boxY = 34, boxW = w - 32, boxH = h - 48;
    const midX = boxX + boxW / 2;
    const midY = boxY + boxH / 2;

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.beginPath();
    ctx.moveTo(midX, boxY); ctx.lineTo(midX, boxY + boxH);
    ctx.moveTo(boxX, midY); ctx.lineTo(boxX + boxW, midY);
    ctx.stroke();

    const quads = [
      { name: isKo ? "극단값" : "extreme",   ox: boxX, oy: boxY, color: "#38BDF8" },
      { name: isKo ? "특이점" : "singular",  ox: midX, oy: boxY, color: "#F59E0B" },
      { name: isKo ? "등호 조건" : "equality", ox: boxX, oy: midY, color: "#A5B4FC" },
      { name: isKo ? "일반 사례" : "typical",  ox: midX, oy: midY, color: "#34D399" }
    ];

    const dotsPerQuad = Math.min(12, Math.floor(localT * 6) + 2);
    quads.forEach(function (q, qi) {
      ctx.font = "600 9.5px 'JetBrains Mono', 'Noto Sans KR', monospace";
      ctx.fillStyle = "#94A3B8";
      ctx.textAlign = "left";
      ctx.fillText(q.name, q.ox + 8, q.oy + 14, boxW / 2 - 14);

      for (let d = 0; d < dotsPerQuad; d++) {
        const rx = ((Math.sin((qi + 1) * 31.7 + d * 12.3) + 1) * 0.5);
        const ry = ((Math.cos((qi + 2) * 19.1 + d * 7.9) + 1) * 0.5);
        const px = q.ox + 16 + rx * (boxW / 2 - 28);
        const py = q.oy + 22 + ry * (boxH / 2 - 30);

        const isCounterEx = !round2 && qi === 1 && d === 6;
        ctx.beginPath();
        ctx.arc(px, py, isCounterEx ? 5.5 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = isCounterEx ? "#F87171" : q.color;
        ctx.fill();

        if (isCounterEx) {
          ctx.beginPath();
          ctx.arc(px, py, 9 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(248, 113, 113, 0.8)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    });
  }

  /* Track D: Claim-by-claim matrix C1..C4 + author questions */
  function renderTrackD(ctx, w, h, t) {
    const cycle = t % 6.0;
    const activeRows = Math.min(4, Math.floor(cycle / 1.1) + 1);
    const isKo = currentLang === "ko";

    ctx.font = "600 10.5px 'JetBrains Mono', 'Noto Sans KR', monospace";
    ctx.fillStyle = "#A5B4FC";
    ctx.textAlign = "left";
    ctx.fillText(
      isKo ? "주장별 재현 판정표 (경향 및 자릿수 규모)" : "CLAIM VERIFICATION MATRIX (trend & scale)",
      14, 22, w - 28
    );

    const rows = [
      { id: "C1", loc: "Fig 1a",  trend: "OK", scale: "OK", en: "REPRODUCED",      ko: "재현됨",          color: "#34D399" },
      { id: "C2", loc: "Fig 1d",  trend: "OK", scale: "OK", en: "REPRO (REDUCED)", ko: "재현 (규모 축소)", color: "#38BDF8" },
      { id: "C3", loc: "Sec 6.2", trend: "--", scale: "--", en: "SKIPPED",         ko: "사용자 제외",      color: "#64748B" },
      { id: "C4", loc: "Fig 1",   trend: "NO", scale: "NO", en: "ASK AUTHORS",     ko: "저자 질문",        color: "#F87171" }
    ];

    const colLoc = 48;
    const colT = Math.max(104, Math.round(w * 0.31));
    const colS = Math.max(150, Math.round(w * 0.45));
    const verdictMaxW = Math.max(76, w - colS - 54);

    rows.forEach(function (r, i) {
      const y = 38 + i * 36;
      const done = i < activeRows;
      ctx.fillStyle = done ? "#121B2E" : "rgba(18, 27, 46, 0.4)";
      ctx.fillRect(14, y, w - 28, 28);
      ctx.strokeStyle = done ? r.color + "66" : "#1E293B";
      ctx.lineWidth = 1;
      ctx.strokeRect(14, y, w - 28, 28);

      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = done ? "#F8FAFC" : "#475569";
      ctx.textAlign = "left";
      ctx.fillText(r.id, 22, y + 18);

      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillStyle = done ? "#94A3B8" : "#334155";
      ctx.fillText(r.loc, colLoc, y + 18, colT - colLoc - 6);

      if (done) {
        const tLabel = isKo ? (r.trend === "OK" ? "경향:O" : (r.trend === "NO" ? "경향:X" : "경향:-")) : ("T:" + r.trend);
        const sLabel = isKo ? (r.scale === "OK" ? "규모:O" : (r.scale === "NO" ? "규모:X" : "규모:-")) : ("S:" + r.scale);

        ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
        ctx.fillStyle = r.trend === "OK" ? "#34D399" : (r.trend === "NO" ? "#F87171" : "#64748B");
        ctx.fillText(tLabel, colT, y + 18, colS - colT - 4);

        ctx.fillStyle = r.scale === "OK" ? "#34D399" : (r.scale === "NO" ? "#F87171" : "#64748B");
        ctx.fillText(sLabel, colS, y + 18, 44);

        ctx.textAlign = "right";
        ctx.fillStyle = r.color;
        ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
        ctx.fillText(isKo ? r.ko : r.en, w - 20, y + 18, verdictMaxW);
      }
    });
  }

  window.AR_TRACK_DEMOS = {
    init: function () {
      setupCanvas("demo-canvas-a", renderTrackA);
      setupCanvas("demo-canvas-b", renderTrackB);
      setupCanvas("demo-canvas-c", renderTrackC);
      setupCanvas("demo-canvas-d", renderTrackD);
    },
    setLang: function (newLang) {
      currentLang = newLang;
    }
  };
})();

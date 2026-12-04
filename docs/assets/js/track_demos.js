/* Auto-playing mini-visualizations for Section 2 (Tracks A, B, C, D)
   All numbers are grounded directly in the 5 published runs in AI-autoresearch-demos. */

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

  // Drawn on the dark figure panel. One accent per chart: green marks the verified
  // or winning item, amber and red only where a verdict says so, the rest is neutral.
  const INK = "#E9EEEB";
  const MUTED = "#A3AFA9";
  const FAINT = "#7B8882";
  const LINE = "rgba(233, 238, 235, 0.14)";
  const TRACK = "#1D2623";
  const PASS = "#5CC596";
  const WARN = "#DEB05B";
  const FAIL = "#E68176";
  const SANS = "'Pretendard Variable', Pretendard, sans-serif";
  const MONO = "'JetBrains Mono', 'Pretendard Variable', monospace";

  function drawHead(ctx, text, x, y, maxW) {
    ctx.font = "500 12px " + SANS;
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.fillText(text, x, y, maxW);
  }

  /* Track A: Real mc_variance unseen final holdout (main regime, normalized RMSE, log-scaled bars) */
  function renderTrackA(ctx, w, h, t) {
    const cycle = t % 6.0;
    const isFinal = cycle > 3.2;
    const isKo = currentLang === "ko";

    const bars = [
      { label: "BASE_1 (MC)",   val: 0.977,  color: FAINT },
      { label: "BASE_6_RQMC",   val: 0.0075, color: PASS },
      { label: "D1_B_sobol",    val: 0.111,  color: MUTED },
      { label: "D2_A (prop 2)", val: 0.0549, color: MUTED }
    ];

    drawHead(ctx, isKo
      ? (isFinal ? "실제 실행 (mc_variance): 최종 미사용 main, 낮을수록 우수, 로그축" : "실제 실행 (mc_variance): 3시드 평가, 신규 제안 2종 탈락")
      : (isFinal ? "Real run (mc_variance): unseen main RMSE, lower is better, log scale" : "Real run (mc_variance): 3 seeds, both proposals lost"),
      16, 26, w - 32);

    const baseX = w < 380 ? 104 : 120;
    const maxW = Math.max(76, w - baseX - 72);
    const reveal = Math.min(1, (cycle % 3.2) / 0.95);

    // Log scale from 0.003 to 1.2 so 0.00754 vs 0.977 is legible
    const minLog = Math.log10(0.003);
    const maxLog = Math.log10(1.2);

    bars.forEach(function (b, i) {
      const y = 48 + i * 40;
      const norm = Math.max(0.08, Math.min(1, (Math.log10(b.val) - minLog) / (maxLog - minLog)));

      ctx.fillStyle = MUTED;
      ctx.font = "400 11px " + MONO;
      ctx.textAlign = "right";
      ctx.fillText(b.label, baseX - 12, y + 14, baseX - 20);

      ctx.fillStyle = TRACK;
      ctx.fillRect(baseX, y, maxW, 20);
      ctx.fillStyle = b.color;
      ctx.fillRect(baseX, y, maxW * norm * reveal, 20);

      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.fillText(b.val < 0.1 ? b.val.toFixed(4) : b.val.toFixed(3), baseX + maxW + 8, y + 14, 56);
    });
  }

  /* Track B: Real spmv_speedup 6-round direct alternating confirmation (log10 y-axis: 462.456 -> 1.531 ms) */
  function renderTrackB(ctx, w, h, t) {
    const cycle = t % 6.0;
    const shown = Math.min(12, Math.floor((cycle / 4.2) * 12) + 1);
    const isKo = currentLang === "ko";
    const compact = w < 420;

    drawHead(ctx, isKo
      ? "실제 실행 (6회 교대, 로그축): 462.5 -> 1.53 ms"
      : (compact ? "6 rounds, log scale: 462.5 -> 1.53 ms" : "Real run, 6 rounds, log scale: 462.5 -> 1.53 ms"),
      16, 26, compact ? w - 32 : w * 0.62);

    ctx.textAlign = "right";
    ctx.fillStyle = PASS;
    ctx.font = "500 12px " + SANS;
    ctx.fillText(isKo ? "99.669% 단축 (약 302배)" : "99.669% faster (~302x)", w - 16, compact ? 44 : 26, w - 32);

    const padL = 64, padR = 16, top = compact ? 60 : 48, bot = h - 32;
    const chartW = Math.max(100, w - padL - padR);
    const chartH = bot - top;

    // Explicit log10 axis from 1 ms to 1000 ms so 462.456 ms vs 1.531 ms is mathematically exact
    const logMin = Math.log10(1.0);
    const logMax = Math.log10(1000.0);
    function yForMs(ms) {
      const f = (Math.log10(ms) - logMin) / (logMax - logMin);
      return bot - f * chartH;
    }

    [1000, 100, 10, 1].forEach(function (tick) {
      const ty = yForMs(tick);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, ty); ctx.lineTo(w - padR, ty); ctx.stroke();
      ctx.font = "400 11px " + MONO;
      ctx.fillStyle = FAINT;
      ctx.textAlign = "right";
      ctx.fillText(tick + " ms", padL - 8, ty + 4, padL - 12);
    });

    // Exact 6-round measurements from 04_main/B_confirm.json
    const realOld = [465.782, 461.865, 463.210, 456.883, 463.048, 458.353];
    const realNew = [1.492, 1.596, 1.500, 1.544, 1.549, 1.518];

    for (let i = 0; i < shown; i++) {
      const round = Math.floor(i / 2);
      const swapped = round % 2 === 1;
      const isNew = swapped ? (i % 2 === 0) : (i % 2 === 1);
      const x = padL + 12 + (i / 11) * (chartW - 24);
      const y = yForMs(isNew ? realNew[round] : realOld[round]);

      ctx.fillStyle = isNew ? PASS : MUTED;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();

      if (i % 2 === 0 || !compact) {
        ctx.font = "400 11px " + SANS;
        ctx.textAlign = "center";
        ctx.fillStyle = isNew ? INK : FAINT;
        ctx.fillText(isKo ? (isNew ? "신" : "구") : (isNew ? "new" : "old"), x, bot + 20);
      }
    }
  }

  /* Track C: Real logdet_gap_bound 4-category probes (R1: 833 probes, 2 logic flaws -> R2: 266 probes, 0 counterexamples) */
  function renderTrackC(ctx, w, h, t) {
    const cycle = t % 6.4;
    const round2 = cycle >= 3.2;
    const localT = cycle % 3.2;
    const isKo = currentLang === "ko";

    drawHead(ctx, isKo
      ? (round2 ? "실제 2차: 266건 반례 0건, logic_sound=true (tightness 주의)" : "실제 1차: 833건 반례 0건, 논리 허점 2건 보완 요구")
      : (round2 ? "Round 2: 266 probes, 0 counterexamples, logic sound (tightness note)" : "Round 1: 833 probes, 0 counterexamples, 2 logic flaws caught"),
      16, 26, w - 32);

    const boxX = 16, boxY = 40, boxW = w - 32, boxH = h - 56;
    const midX = boxX + boxW / 2;
    const midY = boxY + boxH / 2;

    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.beginPath();
    ctx.moveTo(midX, boxY); ctx.lineTo(midX, boxY + boxH);
    ctx.moveTo(boxX, midY); ctx.lineTo(boxX + boxW, midY);
    ctx.stroke();

    const cnt = round2 ? [42, 119, 42, 63] : [112, 308, 322, 91];
    const quads = [
      { name: (isKo ? "극단값" : "extreme") + " (" + cnt[0] + ")",   ox: boxX, oy: boxY },
      { name: (isKo ? "특이점" : "singular") + " (" + cnt[1] + ")",  ox: midX, oy: boxY },
      { name: (isKo ? "등호 조건" : "equality") + " (" + cnt[2] + ")", ox: boxX, oy: midY },
      { name: (isKo ? "일반 사례" : "typical") + " (" + cnt[3] + ")", ox: midX, oy: midY }
    ];

    const dotsPerQuad = Math.min(10, Math.floor(localT * 5) + 2);
    quads.forEach(function (q, qi) {
      ctx.font = "400 11px " + SANS;
      ctx.fillStyle = MUTED;
      ctx.textAlign = "left";
      ctx.fillText(q.name, q.ox + 12, q.oy + 18, boxW / 2 - 20);

      for (let d = 0; d < dotsPerQuad; d++) {
        const rx = ((Math.sin((qi + 1) * 31.7 + d * 12.3) + 1) * 0.5);
        const ry = ((Math.cos((qi + 2) * 19.1 + d * 7.9) + 1) * 0.5);
        const px = q.ox + 16 + rx * (boxW / 2 - 32);
        const py = q.oy + 30 + ry * (boxH / 2 - 42);

        const isFlaw = !round2 && ((qi === 0 && d === 4) || (qi === 1 && d === 6));
        ctx.beginPath();
        ctx.arc(px, py, isFlaw ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = isFlaw ? WARN : (round2 ? PASS : FAINT);
        ctx.fill();

        if (isFlaw) {
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.strokeStyle = WARN;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    });
  }

  /* Track D: Real hutchpp_repro C1..C8 verdicts (7/8 reproduced, C5 author questions, 2 fatal audit scopes) */
  function renderTrackD(ctx, w, h, t) {
    const cycle = t % 6.0;
    const activeRows = Math.min(5, Math.floor(cycle / 0.9) + 1);
    const isKo = currentLang === "ko";

    drawHead(ctx,
      isKo ? "실제 실행 (Hutch++ C1~C8): 7/8 재현, C5 저자 질문" : "Real run (Hutch++ C1-C8): 7/8 reproduced, C5 ask authors",
      16, 26, w - 32);

    const rows = [
      { id: "C1",    loc: "exact",  trend: "OK", scale: "OK", en: "Reproduced",           ko: "재현됨",          color: PASS },
      { id: "C3,C7", loc: "200 tr", trend: "OK", scale: "OK", en: "Reproduced",           ko: "재현됨",          color: PASS },
      { id: "C2,C6", loc: "30 tr",  trend: "OK", scale: "OK", en: "Reproduced (reduced)", ko: "재현 (30회 축소)", color: MUTED },
      { id: "C4,C8", loc: "Audit",  trend: "!",  scale: "OK", en: "2 fatal scoped",       ko: "감사 2건 범위축소", color: WARN },
      { id: "C5",    loc: "c=0.5",  trend: "NO", scale: "OK", en: "Ask authors",          ko: "미재현 (저자질문)", color: FAIL }
    ];

    const colLoc = 72;
    const colT = Math.max(128, Math.round(w * 0.34));
    const colS = Math.max(176, Math.round(w * 0.46));
    const verdictMaxW = Math.max(84, w - colS - 64);

    rows.forEach(function (r, i) {
      const y = 44 + i * 32;
      const done = i < activeRows;

      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(16, y + 0.5); ctx.lineTo(w - 16, y + 0.5); ctx.stroke();

      ctx.font = "500 11px " + MONO;
      ctx.fillStyle = done ? INK : FAINT;
      ctx.textAlign = "left";
      ctx.fillText(r.id, 16, y + 20, colLoc - 20);

      ctx.font = "400 11px " + MONO;
      ctx.fillStyle = done ? MUTED : FAINT;
      ctx.fillText(r.loc, colLoc, y + 20, colT - colLoc - 4);

      if (done) {
        const tLabel = isKo
          ? (r.trend === "OK" ? "경향:O" : (r.trend === "NO" ? "경향:X" : "중간:!"))
          : ("T:" + r.trend);
        const sLabel = isKo ? "규모:O" : ("S:" + r.scale);

        ctx.fillStyle = r.trend === "OK" ? MUTED : (r.trend === "NO" ? FAIL : WARN);
        ctx.fillText(tLabel, colT, y + 20, colS - colT - 4);

        ctx.fillStyle = MUTED;
        ctx.fillText(sLabel, colS, y + 20, 48);

        ctx.textAlign = "right";
        ctx.fillStyle = r.color;
        ctx.font = "500 12px " + SANS;
        ctx.fillText(isKo ? r.ko : r.en, w - 16, y + 20, verdictMaxW);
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

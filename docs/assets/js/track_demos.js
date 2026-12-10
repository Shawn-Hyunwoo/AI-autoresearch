/* Grounded mini-visualizations for Section 2 (Tracks A, B, C, D).
   Each chart propagates cleanly to its complete real-run state, holds for reading, then resets. */

(function () {
  const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DRAW_SEC = 1.6;
  const HOLD_SEC = 4.4;
  const CYCLE_SEC = DRAW_SEC + HOLD_SEC;
  let currentLang = "en";
  const redrawers = [];

  function easeOut(t) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  }

  function setupCanvas(id, renderFn) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    let visible = false;
    let origin = null;

    function drawFrame(prog) {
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
      renderFn(ctx, w, h, prog);
    }

    const obs = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && origin === null) origin = performance.now();
    }, { threshold: 0.05 });
    obs.observe(canvas);

    function loop(now) {
      requestAnimationFrame(loop);
      if (!visible) return;
      if (REDUCED_MOTION) {
        drawFrame(1);
        return;
      }
      if (origin === null) origin = now;
      const elapsed = ((now - origin) * 0.001) % CYCLE_SEC;
      const prog = elapsed < DRAW_SEC ? (elapsed / DRAW_SEC) : 1;
      drawFrame(prog);
    }

    redrawers.push(function () { drawFrame(1); });
    drawFrame(1);
    requestAnimationFrame(loop);
  }

  const INK = "#E9EEEB";
  const MUTED = "#AAB6B0";
  const FAINT = "#8E9B95";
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
  function renderTrackA(ctx, w, h, prog) {
    const isKo = currentLang === "ko";
    const bars = [
      { label: isKo ? "단순 MC" : "Plain MC",             val: 0.977,  color: FAINT },
      { label: "Sobol + OLS",                              val: 0.0075, color: PASS },
      { label: isKo ? "반사 궤도 (제안 1)" : "Reflection orbit", val: 0.111,  color: MUTED },
      { label: isKo ? "교차 적합 OMP" : "Cross-fit OMP",     val: 0.0549, color: MUTED }
    ];

    drawHead(ctx, isKo
      ? "실제 실행 (몬테카를로): 최종 미사용 main RMSE, 낮을수록 우수 (로그축)"
      : "Real run (Monte Carlo): unseen main RMSE, lower is better (log scale)",
      16, 26, w - 32);

    const baseX = w < 380 ? 112 : 132;
    const maxW = Math.max(76, w - baseX - 72);
    const minLog = Math.log10(0.003);
    const maxLog = Math.log10(1.2);

    bars.forEach(function (b, i) {
      const y = 48 + i * 40;
      const norm = Math.max(0.08, Math.min(1, (Math.log10(b.val) - minLog) / (maxLog - minLog)));

      ctx.fillStyle = b.color === PASS ? INK : MUTED;
      ctx.font = "400 12px " + SANS;
      ctx.textAlign = "right";
      ctx.fillText(b.label, baseX - 12, y + 14, baseX - 20);

      ctx.fillStyle = TRACK;
      ctx.fillRect(baseX, y, maxW, 20);
      ctx.fillStyle = b.color;
      ctx.fillRect(baseX, y, maxW * norm * easeOut(prog), 20);

      ctx.fillStyle = b.color === PASS ? PASS : INK;
      ctx.font = "400 12px " + MONO;
      ctx.textAlign = "left";
      ctx.fillText(b.val < 0.1 ? b.val.toFixed(4) : b.val.toFixed(3), baseX + maxW + 8, y + 14, 60);
    });
  }

  /* Track B: Real spmv_speedup 6-round direct alternating confirmation (log10 y-axis: 462.456 -> 1.531 ms) */
  function renderTrackB(ctx, w, h, prog) {
    const isKo = currentLang === "ko";
    const compact = w < 420;
    const shown = Math.max(1, Math.round(prog * 12));

    drawHead(ctx, isKo
      ? "실제 실행 (6회 교대, 로그축): 462.5 -> 1.53 ms"
      : (compact ? "6 rounds, log scale: 462.5 -> 1.53 ms" : "Real run, 6 rounds, log scale: 462.5 -> 1.53 ms"),
      16, 26, compact ? w - 32 : w * 0.62);

    ctx.textAlign = "right";
    ctx.fillStyle = PASS;
    ctx.font = "500 12px " + SANS;
    ctx.fillText(isKo ? "99.669% 단축 (약 302배)" : "99.669% faster (~302x)", w - 16, compact ? 44 : 26, w - 32);

    const padL = 68, padR = 16, top = compact ? 60 : 48, bot = h - 32;
    const chartW = Math.max(100, w - padL - padR);
    const chartH = bot - top;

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
      ctx.font = "400 12px " + MONO;
      ctx.fillStyle = FAINT;
      ctx.textAlign = "right";
      ctx.fillText(tick + " ms", padL - 8, ty + 4, padL - 12);
    });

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
        ctx.font = "400 12px " + SANS;
        ctx.textAlign = "center";
        ctx.fillStyle = isNew ? INK : FAINT;
        ctx.fillText(isKo ? (isNew ? "신" : "구") : (isNew ? "new" : "old"), x, bot + 20);
      }
    }
  }

  /* Track C: Real logdet_gap_bound 4-category probes (final Round 2: 266 probes, 0 counterexamples; R1 caught 2 flaws) */
  function renderTrackC(ctx, w, h, prog) {
    const isKo = currentLang === "ko";

    drawHead(ctx, isKo
      ? "실제 2차 최종: 266건 반례 0건, logic_sound=true (1차 2건 보완)"
      : "Final round: 266 probes, 0 counterexamples, logic sound (2 R1 flaws fixed)",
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

    const cnt = [42, 119, 42, 63];
    const quads = [
      { name: (isKo ? "극단값" : "extreme") + " (" + cnt[0] + ")",    ox: boxX, oy: boxY },
      { name: (isKo ? "특이점" : "singular") + " (" + cnt[1] + ")",   ox: midX, oy: boxY },
      { name: (isKo ? "등호 조건" : "equality") + " (" + cnt[2] + ")", ox: boxX, oy: midY },
      { name: (isKo ? "일반 사례" : "typical") + " (" + cnt[3] + ")",  ox: midX, oy: midY }
    ];

    const dotsPerQuad = Math.max(2, Math.round(prog * 10));
    quads.forEach(function (q, qi) {
      ctx.font = "400 12px " + SANS;
      ctx.fillStyle = MUTED;
      ctx.textAlign = "left";
      ctx.fillText(q.name, q.ox + 12, q.oy + 20, boxW / 2 - 20);

      for (let d = 0; d < dotsPerQuad; d++) {
        const rx = ((Math.sin((qi + 1) * 31.7 + d * 12.3) + 1) * 0.5);
        const ry = ((Math.cos((qi + 2) * 19.1 + d * 7.9) + 1) * 0.5);
        const px = q.ox + 16 + rx * (boxW / 2 - 32);
        const py = q.oy + 32 + ry * (boxH / 2 - 44);

        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = PASS;
        ctx.fill();
      }
    });
  }

  /* Track D: Real hutchpp_repro C1..C8 verdicts (all 5 summary rows shown cleanly) */
  function renderTrackD(ctx, w, h, prog) {
    const isKo = currentLang === "ko";
    const activeRows = Math.max(1, Math.round(prog * 5));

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
    const colS = Math.max(180, Math.round(w * 0.47));
    const verdictMaxW = Math.max(88, w - colS - 64);

    rows.forEach(function (r, i) {
      const y = 44 + i * 32;
      const done = i < activeRows;

      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(16, y + 0.5); ctx.lineTo(w - 16, y + 0.5); ctx.stroke();

      ctx.font = "500 12px " + MONO;
      ctx.fillStyle = done ? INK : FAINT;
      ctx.textAlign = "left";
      ctx.fillText(r.id, 16, y + 21, colLoc - 20);

      ctx.font = "400 12px " + MONO;
      ctx.fillStyle = done ? MUTED : FAINT;
      ctx.fillText(r.loc, colLoc, y + 21, colT - colLoc - 4);

      if (done) {
        const tLabel = isKo
          ? (r.trend === "OK" ? "경향:O" : (r.trend === "NO" ? "경향:X" : "중간:!"))
          : ("T:" + r.trend);
        const sLabel = isKo ? "규모:O" : ("S:" + r.scale);

        ctx.fillStyle = r.trend === "OK" ? MUTED : (r.trend === "NO" ? FAIL : WARN);
        ctx.fillText(tLabel, colT, y + 21, colS - colT - 4);

        ctx.fillStyle = MUTED;
        ctx.fillText(sLabel, colS, y + 21, 52);

        ctx.textAlign = "right";
        ctx.fillStyle = r.color;
        ctx.font = "500 12px " + SANS;
        ctx.fillText(isKo ? r.ko : r.en, w - 16, y + 21, verdictMaxW);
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
      redrawers.forEach(function (fn) { fn(); });
    }
  };
})();

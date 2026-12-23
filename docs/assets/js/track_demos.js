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
      { label: isKo ? "단순 몬테카를로" : "Plain Monte Carlo",             val: 0.977,  color: FAINT },
      { label: isKo ? "기존 방법 최고" : "Best existing",                              val: 0.0075, color: PASS },
      { label: isKo ? "새 제안 1" : "New proposal 1", val: 0.111,  color: MUTED },
      { label: isKo ? "새 제안 2" : "New proposal 2",     val: 0.0549, color: MUTED }
    ];

    drawHead(ctx, isKo
      ? "실제 실행: 처음 보는 문제의 오차, 낮을수록 좋음 (로그 눈금)"
      : "Real run: error on unseen problems, lower is better (log scale)",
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

  /* Track C: Real logdet_gap_bound probes per input type (final round: 266 probes, 0 counterexamples) */
  function renderTrackC(ctx, w, h, prog) {
    const isKo = currentLang === "ko";
    const bars = [
      { label: isKo ? "극단값" : "Extreme values",     n: 42 },
      { label: isKo ? "특이점" : "Singular points",    n: 119 },
      { label: isKo ? "등호 근처" : "Near equality",   n: 42 },
      { label: isKo ? "평범한 값" : "Typical values",  n: 63 }
    ];

    drawHead(ctx, isKo
      ? "실제 실행: 입력 266개를 시험해 반례 0건"
      : "Real run: 266 inputs tested, 0 counterexamples",
      16, 26, w - 32);

    const baseX = w < 380 ? 112 : 132;
    const maxW = Math.max(76, w - baseX - 60);
    bars.forEach(function (b, i) {
      const y = 48 + i * 40;
      ctx.fillStyle = MUTED;
      ctx.font = "400 12px " + SANS;
      ctx.textAlign = "right";
      ctx.fillText(b.label, baseX - 12, y + 14, baseX - 20);

      ctx.fillStyle = TRACK;
      ctx.fillRect(baseX, y, maxW, 20);
      ctx.fillStyle = PASS;
      ctx.fillRect(baseX, y, maxW * (b.n / 119) * easeOut(prog), 20);

      ctx.fillStyle = INK;
      ctx.font = "400 12px " + MONO;
      ctx.textAlign = "left";
      ctx.fillText(String(b.n), baseX + maxW + 8, y + 14, 48);
    });
  }

  /* Track D: Real hutchpp_repro C1..C8 verdicts */
  function renderTrackD(ctx, w, h, prog) {
    const isKo = currentLang === "ko";
    drawHead(ctx,
      isKo ? "실제 실행 (Hutch++ 논문): 주장 8개 중 7개 재현" : "Real run (Hutch++ paper): 7 of 8 claims reproduced",
      16, 26, w - 32);

    const rows = [
      { id: "C1, C3, C7", en: "Reproduced",                             ko: "재현됨",                         color: PASS },
      { id: "C2, C6",     en: "Reproduced with fewer trials",           ko: "반복 횟수를 줄여 재현됨",        color: PASS },
      { id: "C4, C8",     en: "Reproduced, scope narrowed by audit",    ko: "재현됨, 감사 뒤 결론 범위 축소", color: WARN },
      { id: "C5",         en: "Not reproduced, question for authors",   ko: "재현 안 됨, 저자에게 질문",      color: FAIL }
    ];
    const activeRows = Math.max(1, Math.round(prog * rows.length));

    rows.forEach(function (r, i) {
      const y = 44 + i * 40;
      const done = i < activeRows;
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(16, y + 0.5); ctx.lineTo(w - 16, y + 0.5); ctx.stroke();

      ctx.font = "500 12px " + MONO;
      ctx.fillStyle = done ? INK : FAINT;
      ctx.textAlign = "left";
      ctx.fillText(r.id, 16, y + 25, 84);
      if (done) {
        ctx.font = "500 12px " + SANS;
        ctx.fillStyle = r.color;
        ctx.fillText(isKo ? r.ko : r.en, 112, y + 25, w - 128);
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

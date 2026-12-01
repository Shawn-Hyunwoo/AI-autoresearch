/* Auto-playing high-DPI canvases:
   1. Hero Live Orchestrator Preview
   2. Section 1 Interactive 10-Step Workflow Theater
*/

(function () {
  const VENDOR_COLORS = {
    primary: "#A78BFA",
    rival: "#2DD4BF",
    claude: "#F59E0B",
    agy: "#38BDF8",
    codex: "#34D399",
    ctrl: "#818CF8",
    human: "#3B82F6"
  };

  const VENDOR_LABELS = {
    primary: { en: "Writer / Builder", ko: "작성 모델" },
    rival:   { en: "Critic / Auditor (other vendor)", ko: "검증 모델 (타사)" },
    claude:  { en: "Claude", ko: "Claude" },
    agy:     { en: "Gemini (agy)", ko: "Gemini (agy)" },
    codex:   { en: "Codex", ko: "Codex" },
    ctrl:    { en: "Controller", ko: "제어기" },
    human:   { en: "Human", ko: "사람" }
  };

  const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pickText(val, lang) {
    if (typeof val === "string") return val;
    if (!val) return "";
    return val[lang] || val.en || "";
  }

  function fitCanvas(canvas) {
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
    return { ctx, w, h };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawDiamond(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /* =========================================================================
     1. HERO LIVE ORCHESTRATOR CANVAS
     ========================================================================= */
  function createHeroCanvas() {
    const canvas = document.getElementById("hero-canvas");
    const badgeEl = document.getElementById("hero-phase-badge");
    const feedEl = document.getElementById("hero-feed");
    if (!canvas) return { setLang: function () {} };

    let lang = "en";
    let visible = true;
    let startTs = null;
    let lastPhaseIdx = 0;

    const PHASES = [
      {
        badge: { en: "Phase 1: Literature Survey", ko: "Phase 1: 문헌 교차 조사" },
        links: [["claude", "ctrl"], ["agy", "ctrl"], ["codex", "ctrl"]],
        tag: "PASS", tagClass: "tag-pass",
        msg: { en: "arXiv & Crossref API verified 11/12 citations", ko: "arXiv, Crossref API 인용 11/12건 실존 확인" }
      },
      {
        badge: { en: "Phase 2: Cross-Vendor Debate", ko: "Phase 2: 타사 모델 1:1 토론" },
        links: [["claude", "codex"], ["agy", "claude"], ["codex", "ctrl"]],
        tag: "INFO", tagClass: "tag-info",
        msg: { en: "Proposer vs rival Critic: 2 kept, 3 dropped", ko: "제안 대 타사 비평: 후보 2건 채택, 3건 탈락" }
      },
      {
        badge: { en: "Gate 2: Approval & SHA-256 Lock", ko: "Gate 2: 승인 및 SHA-256 잠금" },
        links: [["human", "ctrl"], ["ctrl", "hidden"]],
        tag: "GATE", tagClass: "tag-gate",
        msg: { en: "evaluation/ locked read-only; hidden/ isolated", ko: "채점 코드 읽기 전용 잠금, 정답 폴더 분리 완료" }
      },
      {
        badge: { en: "Phase 4: Keep / Discard Loop", ko: "Phase 4: 본 실험 채택 / 되돌림" },
        links: [["claude", "ctrl"], ["ctrl", "hidden"]],
        tag: "PASS", tagClass: "tag-pass",
        msg: { en: "A3 passed 5/5 seeds -> committed; A2 discarded", ko: "A3 전 시드 통과해 커밋, A2 조건 미달로 되돌림" }
      },
      {
        badge: { en: "Phase 5: Cross-Vendor Audit", ko: "Phase 5: 타사 모델 10항목 감사" },
        links: [["agy", "ctrl"], ["codex", "ctrl"], ["ctrl", "human"]],
        tag: "PASS", tagClass: "tag-pass",
        msg: { en: "10/10 checks passed, 0 fatal, 42/42 numbers matched", ko: "10항목 감사 통과, 치명적 결함 0건, 보고서 수치 42/42 일치" }
      }
    ];

    // Pre-seed 3 log entries so the feed box is balanced immediately on page load
    let feedHistory = [PHASES[0], PHASES[4], PHASES[3]];

    function pushFeed(phase) {
      feedHistory.unshift(phase);
      if (feedHistory.length > 3) feedHistory.length = 3;
      renderFeed();
    }

    function renderFeed() {
      if (!feedEl) return;
      feedEl.innerHTML = feedHistory.map(function (p, i) {
        const msg = pickText(p.msg, lang);
        return '<div class="feed-row ' + (i === 0 ? "is-new" : "") + '">' +
          '<span class="feed-tag ' + p.tagClass + '">' + p.tag + "</span>" +
          '<span class="feed-msg">' + msg + "</span>" +
          "</div>";
      }).join("");
    }

    if (badgeEl) badgeEl.textContent = pickText(PHASES[0].badge, lang);
    renderFeed();

    const observer = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    }, { threshold: 0.05 });
    observer.observe(canvas);

    function draw(now) {
      requestAnimationFrame(draw);
      if (!visible) return;
      if (startTs === null) startTs = now;

      const t = (now - startTs) * 0.001;
      const phaseDuration = 3.2;
      const phaseIdx = Math.floor(t / phaseDuration) % PHASES.length;
      const phaseT = (t % phaseDuration) / phaseDuration;
      const phase = PHASES[phaseIdx];

      if (phaseIdx !== lastPhaseIdx) {
        lastPhaseIdx = phaseIdx;
        if (badgeEl) badgeEl.textContent = pickText(phase.badge, lang);
        pushFeed(phase);
      }

      const { ctx, w, h } = fitCanvas(canvas);
      ctx.clearRect(0, 0, w, h);

      // Subtle blueprint grid inside dark hero canvas
      ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
      ctx.lineWidth = 1;
      for (let gx = 24; gx < w; gx += 28) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 24; gy < h; gy += 28) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const nodes = {
        ctrl:   { x: w * 0.50, y: h * 0.57, r: 25, color: VENDOR_COLORS.ctrl,   label: { en: "Controller", ko: "제어기" },     labelPos: "bottom" },
        claude: { x: w * 0.16, y: h * 0.41, r: 20, color: VENDOR_COLORS.claude, label: { en: "Claude", ko: "Claude" },         labelPos: "bottom" },
        agy:    { x: w * 0.50, y: h * 0.20, r: 20, color: VENDOR_COLORS.agy,    label: { en: "Gemini (agy)", ko: "Gemini (agy)" }, labelPos: "top" },
        codex:  { x: w * 0.84, y: h * 0.41, r: 20, color: VENDOR_COLORS.codex,  label: { en: "Codex", ko: "Codex" },           labelPos: "bottom" },
        human:  { x: w * 0.22, y: h * 0.80, r: 18, color: VENDOR_COLORS.human,  label: { en: "Human", ko: "사람" },            labelPos: "bottom", diamond: true },
        hidden: { x: w * 0.78, y: h * 0.80, r: 17, color: "#F87171",            label: { en: "Locked Eval", ko: "잠긴 채점" }, labelPos: "bottom", vault: true }
      };

      const basePairs = [
        ["claude", "ctrl"], ["agy", "ctrl"], ["codex", "ctrl"],
        ["human", "ctrl"], ["ctrl", "hidden"],
        ["claude", "agy"], ["agy", "codex"], ["claude", "codex"]
      ];

      function edgeControl(k1, k2) {
        if ((k1 === "claude" && k2 === "codex") || (k1 === "codex" && k2 === "claude")) {
          return { cx: w * 0.50, cy: h * 0.34 };
        }
        return null;
      }

      function traceEdge(k1, k2) {
        const a = nodes[k1], b = nodes[k2];
        const cp = edgeControl(k1, k2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        if (cp) ctx.quadraticCurveTo(cp.cx, cp.cy, b.x, b.y);
        else ctx.lineTo(b.x, b.y);
      }

      function sampleEdge(k1, k2, p) {
        const a = nodes[k1], b = nodes[k2];
        const cp = edgeControl(k1, k2);
        if (!cp) return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) };
        const u = 1 - p;
        return {
          x: u * u * a.x + 2 * u * p * cp.cx + p * p * b.x,
          y: u * u * a.y + 2 * u * p * cp.cy + p * p * b.y
        };
      }

      // Draw resting edges
      basePairs.forEach(function (pair) {
        traceEdge(pair[0], pair[1]);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash(pair[1] === "hidden" ? [4, 4] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Draw active phase links + glowing packets
      const activeSet = new Set();
      phase.links.forEach(function (pair, idx) {
        const a = nodes[pair[0]];
        activeSet.add(pair[0]);
        activeSet.add(pair[1]);

        traceEdge(pair[0], pair[1]);
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;

        if (!REDUCED_MOTION) {
          const prog = (phaseT * 1.45 + idx * 0.24) % 1;
          const pt = sampleEdge(pair[0], pair[1], prog);
          const grad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 11);
          grad.addColorStop(0, "#FFFFFF");
          grad.addColorStop(0.35, a.color);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw nodes
      Object.keys(nodes).forEach(function (key) {
        const n = nodes[key];
        const active = activeSet.has(key);

        if (active) {
          const pulse = REDUCED_MOTION ? 0.4 : (0.5 + 0.5 * Math.sin(t * 5));
          const halo = ctx.createRadialGradient(n.x, n.y, n.r * 0.4, n.x, n.y, n.r + 14 + pulse * 6);
          halo.addColorStop(0, n.color + "55");
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 20, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = "#0F172A";
        ctx.strokeStyle = active ? n.color : "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = active ? 2.2 : 1.4;

        if (n.diamond) {
          drawDiamond(ctx, n.x, n.y, n.r);
          ctx.fill();
          ctx.stroke();
        } else if (n.vault) {
          roundRect(ctx, n.x - 27, n.y - 16, 54, 32, 7);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Inner dot
        ctx.fillStyle = active ? n.color : "#64748B";
        ctx.beginPath();
        ctx.arc(n.x, n.y, key === "ctrl" ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();

        // Localized node label with safe maxWidth
        ctx.textAlign = "center";
        ctx.font = "600 12px 'JetBrains Mono', 'Noto Sans KR', monospace";
        ctx.fillStyle = active ? "#F8FAFC" : "#CBD5E1";
        const labelY = n.labelPos === "top" ? (n.y - n.r - 11) : (n.y + n.r + 16);
        const maxLabelW = key === "agy" ? w * 0.48 : w * 0.30;
        ctx.fillText(pickText(n.label, lang), n.x, labelY, maxLabelW);
      });
    }

    requestAnimationFrame(draw);

    return {
      setLang: function (newLang) {
        lang = newLang;
        if (badgeEl) badgeEl.textContent = pickText(PHASES[lastPhaseIdx].badge, lang);
        renderFeed();
      }
    };
  }

  /* =========================================================================
     2. INTERACTIVE 10-STEP WORKFLOW THEATER CANVAS
     ========================================================================= */
  function createWorkflowTheater(onStepChange, onPlayStateChange) {
    const canvas = document.getElementById("wf-canvas");
    if (!canvas) return null;

    let scenarioKey = "A_mc";
    let lang = "en";
    let stepIndex = 0;
    let playing = !REDUCED_MOTION;
    let speed = 1;
    let stepElapsed = 0;
    const BASE_DURATION = 4.6;
    let lastTs = performance.now();
    let visible = true;
    let hoverIdx = -1;
    let nodeBoxes = [];

    const observer = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    }, { threshold: 0.05 });
    observer.observe(canvas);

    function getScenario() {
      return window.AR_SCENARIOS[scenarioKey];
    }

    function computeLayout(w, h) {
      const compact = w < 460;
      const outerMargin = compact ? 10 : 16;
      const minGap = compact ? 8 : 14;
      const maxBoxW = (w - outerMargin * 2 - minGap * 4) / 5;
      const boxW = Math.min(112, Math.max(46, Math.floor(maxBoxW)));
      const padX = Math.max(Math.ceil(boxW / 2) + outerMargin, Math.round(w * 0.095));
      const colStep = (w - padX * 2) / 4;
      const row1Y = h * 0.22;
      const row2Y = h * 0.54;
      const positions = [];
      for (let i = 0; i < 5; i++) {
        positions.push({ x: padX + colStep * i, y: row1Y });
      }
      for (let i = 0; i < 5; i++) {
        positions.push({ x: padX + colStep * i, y: row2Y });
      }
      const boxH = compact ? 50 : 54;
      const dr = Math.min(25, Math.max(18, Math.floor(boxW * 0.34)));
      return { positions, row1Y, row2Y, colStep, boxW, boxH, dr, compact };
    }

    function drawTriBoxes(ctx, innerL, innerW, cy, t, items, animated) {
      const gap = innerW < 360 ? 6 : 10;
      const segW = (innerW - gap * 2) / 3;
      const fontPx = innerW < 360 ? 9.5 : 10.5;
      items.forEach(function (item, i) {
        const bx = innerL + i * (segW + gap);
        roundRect(ctx, bx, cy - 13, segW, 26, 6);
        ctx.fillStyle = "rgba(30, 41, 59, 0.72)";
        ctx.fill();
        ctx.strokeStyle = item[1] + "88";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (animated && !REDUCED_MOTION) {
          const px = lerp(bx + 8, bx + segW - 8, (t * 0.85 + i * 0.28) % 1);
          ctx.fillStyle = item[1];
          ctx.beginPath();
          ctx.arc(px, cy + 10, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = item[1];
        ctx.textAlign = "center";
        ctx.font = "600 " + fontPx + "px 'JetBrains Mono', 'Noto Sans KR', monospace";
        ctx.fillText(item[0], bx + segW / 2, cy + 3.5, segW - 8);
      });
    }

    function drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t) {
      const compact = innerW < 360;
      const leftTxt = lang === "ko" ? "제안 모델" : (compact ? "Proposer" : "Proposer (Writer)");
      const rightTxt = lang === "ko" ? "비평 모델" : (compact ? "Critic" : "Critic (Auditor)");
      const labelW = Math.min(126, innerW * 0.33);
      const lx = innerL + labelW + 8;
      const rx = innerR - labelW - 8;

      ctx.beginPath();
      ctx.moveTo(lx, cy);
      ctx.lineTo(rx, cy);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      const ping = REDUCED_MOTION ? 0.5 : (0.5 - 0.5 * Math.cos(t * 3.8));
      const bx = lerp(lx, rx, ping);
      ctx.fillStyle = ping < 0.5 ? VENDOR_COLORS.primary : VENDOR_COLORS.rival;
      ctx.beginPath();
      ctx.arc(bx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "600 " + (compact ? 9.5 : 10.5) + "px 'JetBrains Mono', 'Noto Sans KR', monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = VENDOR_COLORS.primary;
      ctx.fillText(leftTxt, lx - 8, cy + 4, labelW);
      ctx.textAlign = "left";
      ctx.fillStyle = VENDOR_COLORS.rival;
      ctx.fillText(rightTxt, rx + 8, cy + 4, labelW);
    }

    function drawMicroStage(ctx, w, h, stepIdx, t, sc) {
      const bandY = h * 0.75;
      const bandH = h * 0.21;
      const bandX = 14;
      const bandW = w - 28;
      const innerL = bandX + 12;
      const innerR = bandX + bandW - 12;
      const innerW = innerR - innerL;
      const headY = bandY + 20;
      const cy = bandY + bandH * 0.67;

      ctx.save();
      roundRect(ctx, bandX, bandY, bandW, bandH, 10);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fill();
      ctx.strokeStyle = "rgba(51, 65, 85, 0.85)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();

      ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
      ctx.fillStyle = "#64748B";
      ctx.textAlign = "left";
      ctx.fillText(lang === "ko" ? "단계 실시간 상태" : "STAGE TELEMETRY", innerL, headY, innerW * 0.42);

      const prog = Math.min(1, stepElapsed / (BASE_DURATION / speed));

      function drawRightStatus(text, color) {
        ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
        ctx.fillStyle = color;
        ctx.textAlign = "right";
        ctx.fillText(text, innerR, headY, innerW * 0.56);
      }

      if (stepIdx === 2) {
        // Phase 1: Track-specific survey or PDF extraction
        if (sc.track === "B") {
          drawRightStatus(lang === "ko" ? "저장소 단독 조사" : "REPO SCAN + SURVEY", "#34D399");
          const items = lang === "ko"
            ? [["코드 스캔", VENDOR_COLORS.primary], ["병목 분석", VENDOR_COLORS.ctrl], ["01_recon.md", "#34D399"]]
            : [["Repo Scan", VENDOR_COLORS.primary], ["Hotspot Profile", VENDOR_COLORS.ctrl], ["01_recon.md", "#34D399"]];
          drawTriBoxes(ctx, innerL, innerW, cy, t, items, true);
        } else if (sc.track === "D") {
          drawRightStatus(lang === "ko" ? "주장 4건 원문 대조" : "4 CLAIMS VERIFIED", "#34D399");
          const items = lang === "ko"
            ? [["주장 추출", VENDOR_COLORS.primary], ["타사 원문 대조", VENDOR_COLORS.rival], ["01_claims.json", "#34D399"]]
            : [["Primary Reader", VENDOR_COLORS.primary], ["Cross-Reader", VENDOR_COLORS.rival], ["01_claims.json", "#34D399"]];
          drawTriBoxes(ctx, innerL, innerW, cy, t, items, true);
        } else {
          drawRightStatus(lang === "ko" ? "arXiv / DOI API 확인" : "DOI / arXiv API OK", "#34D399");
          const items = lang === "ko"
            ? [["설정된 CLI", VENDOR_COLORS.primary], ["병렬 문헌 조사", VENDOR_COLORS.rival], ["인용 API 검증", "#34D399"]]
            : [["Configured CLIs", VENDOR_COLORS.primary], ["Parallel Survey", VENDOR_COLORS.rival], ["Citation API", "#34D399"]];
          drawTriBoxes(ctx, innerL, innerW, cy, t, items, true);
        }
      } else if (stepIdx === 3) {
        // Track D: Claim selection | Track C: Conditional known-theorem gate | Track A & B: Debate
        if (sc.track === "D") {
          drawRightStatus(lang === "ko" ? "사람 주장 선택" : "HUMAN CLAIM PICK", "#93C5FD");
          const claims = [["C1", true], ["C2", true], ["C3", false], ["C4", true]];
          const gap = innerW < 360 ? 6 : 10;
          const segW = Math.min(110, (innerW - gap * 3) / 4);
          const totalW = segW * 4 + gap * 3;
          const startX = bandX + (bandW - totalW) / 2;
          claims.forEach(function (c, i) {
            const bx = startX + i * (segW + gap);
            roundRect(ctx, bx, cy - 13, segW, 26, 6);
            ctx.fillStyle = c[1] ? "rgba(59, 130, 246, 0.24)" : "rgba(100, 116, 139, 0.16)";
            ctx.fill();
            ctx.strokeStyle = c[1] ? "#60A5FA" : "#475569";
            ctx.stroke();
            ctx.fillStyle = c[1] ? "#E0F2FE" : "#64748B";
            ctx.textAlign = "center";
            ctx.font = "600 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
            const suffix = lang === "ko" ? (c[1] ? " 선택" : " 제외") : (c[1] ? " OK" : " SKIP");
            ctx.fillText(c[0] + suffix, bx + segW / 2, cy + 4, segW - 6);
          });
        } else if (sc.track === "C") {
          drawRightStatus(lang === "ko" ? "기존 정리 중복 점검" : "KNOWN-RESULT GATE", "#93C5FD");
          const items = lang === "ko"
            ? [["조사 결과 확인", VENDOR_COLORS.ctrl], ["새 변형 판정", "#34D399"], ["토론으로 진행", "#93C5FD"]]
            : [["Check 01_recon", VENDOR_COLORS.ctrl], ["Open Variant", "#34D399"], ["Continue -> P2", "#93C5FD"]];
          drawTriBoxes(ctx, innerL, innerW, cy, t, items, false);
        } else {
          drawRightStatus(lang === "ko" ? "1:1 타사 모델 토론" : "1:1 CROSS-VENDOR DEBATE", "#93C5FD");
          drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t);
        }
      } else if (stepIdx === 4 && sc.track === "C") {
        // Track C Phase 2 Debate sits at step index 4
        drawRightStatus(lang === "ko" ? "1:1 정리 변형 토론" : "1:1 THEOREM DEBATE", "#93C5FD");
        drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t);
      } else if (stepIdx === 5) {
        if (sc.track === "C") {
          // Track C skips Phase 3 pilot & lock_eval
          drawRightStatus(lang === "ko" ? "트랙 C 생략" : "SKIPPED IN TRACK C", "#FBBF24");
          roundRect(ctx, innerL, cy - 13, innerW, 26, 6);
          ctx.fillStyle = "rgba(30, 41, 59, 0.55)";
          ctx.fill();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = "#475569";
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#CBD5E1";
          ctx.textAlign = "center";
          ctx.font = "500 10px 'JetBrains Mono', 'Noto Sans KR', monospace";
          const note = lang === "ko"
            ? "파일럿 잠금 생략: Phase 4 반례 탐색기와 5대 규칙으로 검증"
            : "No Phase 3 lock: Phase 4 hunter + 5 verdict rules verify each round";
          ctx.fillText(note, bandX + bandW / 2, cy + 4, innerW - 14);
        } else {
          // Gate 2: SHA-256 Lock Sweep
          const lockedTxt = lang === "ko" ? "SHA-256 잠금 완료 (읽기 전용)" : "SHA-256 LOCKED (read-only)";
          const waitTxt = lang === "ko" ? "채점 파일 해시 검증 중..." : "Verifying evaluation/ hashes...";
          drawRightStatus(prog > 0.72 ? lockedTxt : waitTxt, "#93C5FD");
          roundRect(ctx, innerL, cy - 6, innerW, 12, 6);
          ctx.fillStyle = "#1E293B";
          ctx.fill();
          roundRect(ctx, innerL, cy - 6, Math.max(8, innerW * prog), 12, 6);
          ctx.fillStyle = "#3B82F6";
          ctx.fill();
        }
      } else if (stepIdx === 6) {
        // Main Loop
        let statusLbl, boxes;
        if (sc.track === "C") {
          statusLbl = lang === "ko" ? "증명 <-> 반박 반복" : "PROVER <-> REFUTER";
          boxes = lang === "ko"
            ? ["증명 작성", "4범주 반례 탐색", "반례 0건 통과"]
            : ["Prover proof", "4-probe hunt", "0 counterexamples"];
        } else if (sc.track === "D") {
          statusLbl = lang === "ko" ? "주장별 시드 재현" : "CLAIM REPRO LOOP";
          boxes = lang === "ko"
            ? ["논문 설정 실행", "다중 시드 채점", "경향/규모 판정"]
            : ["Paper settings", "Multi-seed score", "Trend & scale"];
        } else {
          statusLbl = lang === "ko" ? "자율 반복 루프" : "ITERATIVE LOOP";
          boxes = lang === "ko"
            ? ["코드 수정", "제어기 채점", "채택 / 되돌림"]
            : ["Agent edits code", "Controller scores", "Keep / Discard"];
        }
        drawRightStatus(statusLbl, "#34D399");
        const gap = innerW < 360 ? 6 : 10;
        const segW = (innerW - gap * 2) / 3;
        const subStep = Math.floor((t * 1.4) % 3);
        const fontPx = innerW < 360 ? 9.5 : 10.5;
        boxes.forEach(function (lbl, i) {
          const bx = innerL + i * (segW + gap);
          const on = subStep === i;
          roundRect(ctx, bx, cy - 13, segW, 26, 6);
          ctx.fillStyle = on
            ? (i === 2 ? "rgba(16, 185, 129, 0.22)" : "rgba(59, 130, 246, 0.22)")
            : "rgba(30, 41, 59, 0.65)";
          ctx.fill();
          ctx.strokeStyle = on ? (i === 2 ? "#34D399" : "#60A5FA") : "#334155";
          ctx.stroke();
          ctx.fillStyle = on ? "#F8FAFC" : "#94A3B8";
          ctx.textAlign = "center";
          ctx.font = "500 " + fontPx + "px 'JetBrains Mono', 'Noto Sans KR', monospace";
          ctx.fillText(lbl, bx + segW / 2, cy + 4, segW - 8);
        });
      } else if (stepIdx === 8) {
        // Phase 5: 10 Audit Check LEDs
        const lit = Math.min(10, Math.floor(prog * 12) + 1);
        drawRightStatus(lang === "ko" ? (lit + "/10 감사 항목") : (lit + "/10 AUDIT CHECKS"), "#34D399");
        const r = innerW < 300 ? 7 : 8;
        const step = (innerW - r * 2 - 4) / 9;
        for (let i = 0; i < 10; i++) {
          const cx = innerL + r + 2 + i * step;
          const ok = i < lit;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = ok ? "rgba(16, 185, 129, 0.28)" : "#1E293B";
          ctx.fill();
          ctx.strokeStyle = ok ? "#34D399" : "#475569";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = ok ? "#34D399" : "#64748B";
          ctx.textAlign = "center";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.fillText(String(i + 1), cx, cy + 3.2);
        }
      } else {
        // Generic progress bar for remaining stages
        const isGate = sc.nodes[stepIdx].gate;
        drawRightStatus(pickText(sc.steps[stepIdx].status, lang), isGate ? "#93C5FD" : "#CBD5E1");
        roundRect(ctx, innerL, cy - 5, innerW, 10, 5);
        ctx.fillStyle = "#1E293B";
        ctx.fill();
        roundRect(ctx, innerL, cy - 5, Math.max(8, innerW * prog), 10, 5);
        ctx.fillStyle = isGate ? "#3B82F6" : "#34D399";
        ctx.fill();
      }

      ctx.restore();
    }

    function drawFrame(now) {
      requestAnimationFrame(drawFrame);
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      const sc = getScenario();
      const duration = BASE_DURATION / speed;

      if (visible && playing) {
        stepElapsed += dt;
        if (stepElapsed >= duration) {
          stepElapsed = 0;
          stepIndex = (stepIndex + 1) % sc.steps.length;
          onStepChange(stepIndex, 0);
        } else {
          onStepChange(stepIndex, stepElapsed / duration, true);
        }
      }

      if (!visible) return;

      const { ctx, w, h } = fitCanvas(canvas);
      ctx.clearRect(0, 0, w, h);

      // Subtle grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
      ctx.lineWidth = 1;
      for (let gx = 28; gx < w; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 28; gy < h; gy += 32) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const layout = computeLayout(w, h);
      const pos = layout.positions;
      const t = now * 0.001;

      // Draw connections 0->1->2->3->4 -> S-curve -> 5->6->7->8->9
      for (let i = 0; i < 9; i++) {
        const a = pos[i], b = pos[i + 1];
        const passed = i < stepIndex;
        const activeEdge = i === stepIndex - 1;

        ctx.beginPath();
        if (i === 4) {
          const midY = (a.y + b.y) * 0.5;
          ctx.moveTo(a.x, a.y + 24);
          ctx.bezierCurveTo(a.x, midY, b.x, midY, b.x, b.y - 24);
        } else {
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }

        ctx.strokeStyle = activeEdge
          ? "#60A5FA"
          : (passed ? "rgba(52, 211, 153, 0.52)" : "rgba(100, 116, 139, 0.28)");
        ctx.lineWidth = activeEdge ? 2.6 : 1.7;
        ctx.stroke();

        // Traveling glowing packet into active node
        if (activeEdge && !REDUCED_MOTION) {
          const p = (t * 1.15) % 1;
          let px, py;
          if (i === 4) {
            const midY = (a.y + b.y) * 0.5;
            const y0 = a.y + 24, y3 = b.y - 24;
            const u = 1 - p;
            px = u * u * u * a.x + 3 * u * u * p * a.x + 3 * u * p * p * b.x + p * p * p * b.x;
            py = u * u * u * y0 + 3 * u * u * p * midY + 3 * u * p * p * midY + p * p * p * y3;
          } else {
            px = lerp(a.x, b.x, p);
            py = lerp(a.y, b.y, p);
          }
          const g = ctx.createRadialGradient(px, py, 1, px, py, 10);
          g.addColorStop(0, "#FFFFFF");
          g.addColorStop(0.4, "#60A5FA");
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Self-loop arc under Main Loop (node 6)
      const loopNode = pos[6];
      ctx.beginPath();
      ctx.arc(loopNode.x, loopNode.y + 20, Math.min(26, layout.boxW * 0.34), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = stepIndex === 6 ? "#34D399" : "rgba(100, 116, 139, 0.35)";
      ctx.lineWidth = stepIndex === 6 ? 2.2 : 1.3;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw all 10 nodes & cache hit boxes
      nodeBoxes = [];
      const boxW = layout.boxW;
      const boxH = layout.boxH;
      const dr = layout.dr;
      const compact = layout.compact;

      sc.nodes.forEach(function (node, i) {
        const p = pos[i];
        const isActive = i === stepIndex;
        const isDone = i < stepIndex;
        const isHover = i === hoverIdx;
        const isSkipped = Boolean(node.skipped);
        const shortTxt = pickText(node.short, lang);
        const subTxt = pickText(node.sub, lang);

        const hitW = Math.max(boxW, 44);
        nodeBoxes.push({ idx: i, x: p.x - hitW / 2, y: p.y - boxH / 2, w: hitW, h: boxH });

        // Active glow
        if (isActive) {
          const glowR = boxW * 0.65 + (REDUCED_MOTION ? 0 : Math.sin(t * 4.5) * 4);
          const glow = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, glowR);
          glow.addColorStop(0, node.gate ? "rgba(59, 130, 246, 0.42)" : "rgba(52, 211, 153, 0.34)");
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (node.gate) {
          drawDiamond(ctx, p.x, p.y, dr);
          ctx.fillStyle = isActive ? "#1D4ED8" : (isDone ? "#0F294E" : "#0F172A");
          ctx.fill();
          ctx.strokeStyle = isActive ? "#93C5FD" : (isHover ? "#60A5FA" : "#3B82F6");
          ctx.lineWidth = isActive ? 2.4 : 1.7;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.font = "700 " + (compact ? 9.5 : 10.5) + "px 'JetBrains Mono', 'Noto Sans KR', monospace";
          ctx.fillStyle = "#F8FAFC";
          ctx.fillText(shortTxt, p.x, p.y + 3.5, dr * 1.7);

          ctx.font = "500 " + (compact ? 9 : 10) + "px 'Inter', 'Noto Sans KR', sans-serif";
          ctx.fillStyle = isActive ? "#93C5FD" : "#94A3B8";
          ctx.fillText(subTxt, p.x, p.y + dr + 13, layout.colStep - 4);
        } else {
          roundRect(ctx, p.x - boxW / 2, p.y - boxH / 2, boxW, boxH, 9);
          ctx.fillStyle = isActive ? "#16233E" : "#0F172A";
          ctx.fill();
          ctx.strokeStyle = isSkipped
            ? "rgba(100, 116, 139, 0.35)"
            : (isActive ? "#34D399" : (isDone ? "rgba(52, 211, 153, 0.55)" : (isHover ? "#94A3B8" : "#334155")));
          ctx.lineWidth = isActive ? 2.2 : 1.4;
          if (isSkipped) ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Top role dots on node
          const vCount = node.vendors.length;
          const dotGap = compact ? 8 : 10;
          node.vendors.forEach(function (vKey, vi) {
            const vx = p.x - ((vCount - 1) * dotGap) / 2 + vi * dotGap;
            const vy = p.y - boxH / 2 + 8.5;
            ctx.beginPath();
            ctx.arc(vx, vy, compact ? 2.6 : 3, 0, Math.PI * 2);
            ctx.fillStyle = VENDOR_COLORS[vKey] || "#94A3B8";
            ctx.fill();
          });

          ctx.textAlign = "center";
          ctx.font = "700 " + (compact ? 10 : 11.5) + "px 'Space Grotesk', 'Noto Sans KR', sans-serif";
          ctx.fillStyle = isSkipped ? "#64748B" : (isActive ? "#FFFFFF" : "#E2E8F0");
          ctx.fillText(shortTxt, p.x, p.y + 4, boxW - 8);

          ctx.font = "500 " + (compact ? 8.5 : 9.5) + "px 'JetBrains Mono', 'Noto Sans KR', monospace";
          ctx.fillStyle = isActive ? "#6EE7B7" : "#64748B";
          ctx.fillText(subTxt, p.x, p.y + 17, boxW - 8);
        }
      });

      // Bottom animated stage telemetry strip
      drawMicroStage(ctx, w, h, stepIndex, t, sc);
    }

    function hitTest(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      for (let i = 0; i < nodeBoxes.length; i++) {
        const b = nodeBoxes[i];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          return b.idx;
        }
      }
      return -1;
    }

    canvas.addEventListener("mousemove", function (e) {
      hoverIdx = hitTest(e.clientX, e.clientY);
      canvas.style.cursor = hoverIdx >= 0 ? "pointer" : "default";
    });
    canvas.addEventListener("mouseleave", function () { hoverIdx = -1; });
    canvas.addEventListener("click", function (e) {
      const idx = hitTest(e.clientX, e.clientY);
      if (idx >= 0) {
        stepIndex = idx;
        stepElapsed = 0;
        if (playing) {
          playing = false;
          if (onPlayStateChange) onPlayStateChange(false);
        }
        onStepChange(stepIndex, 0);
      }
    });

    requestAnimationFrame(drawFrame);

    return {
      setScenario: function (key) {
        scenarioKey = key;
        stepIndex = 0;
        stepElapsed = 0;
        onStepChange(0, 0);
      },
      setLang: function (newLang) {
        lang = newLang;
      },
      goTo: function (idx) {
        const len = getScenario().steps.length;
        stepIndex = ((idx % len) + len) % len;
        stepElapsed = 0;
        onStepChange(stepIndex, 0);
      },
      next: function () { this.goTo(stepIndex + 1); },
      prev: function () { this.goTo(stepIndex - 1); },
      setPlaying: function (flag) { playing = flag; },
      isPlaying: function () { return playing; },
      setSpeed: function (s) { speed = s; },
      getStep: function () { return stepIndex; },
      getScenarioKey: function () { return scenarioKey; },
      VENDOR_COLORS: VENDOR_COLORS,
      VENDOR_LABELS: VENDOR_LABELS
    };
  }

  window.AR_CANVAS = {
    createHeroCanvas: createHeroCanvas,
    createWorkflowTheater: createWorkflowTheater
  };
})();

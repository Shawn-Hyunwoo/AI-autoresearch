/* 1. Hero hub figure (DOM): the controller between three models, locked scoring and a human
   2. Workflow walkthrough canvas: 10 stages with a per-stage detail strip
*/

(function () {
  // Colours for drawing on the dark figure panel. Brightness shows progress;
  // green is used only where something was verified.
  const INK = "#E9EEEB";
  const MUTED = "#AAB6B0";
  const FAINT = "#8E9B95";
  const LINE = "rgba(233, 238, 235, 0.16)";
  const LINE_HI = "rgba(233, 238, 235, 0.40)";
  const FILL = "#171F1C";
  const FILL_ON = "#222C29";
  const TRACK = "#262F2C";
  const PASS = "#5CC596";
  const WARN = "#DEB05B";

  const SANS = "'Pretendard Variable', Pretendard, sans-serif";
  const MONO = "'JetBrains Mono', 'Pretendard Variable', monospace";

  const VENDOR_LABELS = {
    primary: { en: "Writer / builder", ko: "작성 모델" },
    rival:   { en: "Critic / auditor (other vendor)", ko: "검증 모델 (타사)" },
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

  // Role mark, same shapes as the .mark classes in main.css
  function drawMark(ctx, role, x, y, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (role === "rival") {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (role === "ctrl") {
      ctx.fillRect(x - 3, y - 3, 6, 6);
    } else if (role === "human") {
      drawDiamond(ctx, x, y, 4);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /* =========================================================================
     1. HERO RUN RECORD
     Rows are the stages of the published Track A (Monte Carlo) run, columns
     are who acts. Models are named by role order (LLM 1 writes, LLM 2 checks)
     because any configured CLI can take either seat.
     ========================================================================= */
  function createHeroHub() {
    const stage = document.getElementById("hub-stage");
    const captionEl = document.getElementById("hub-caption");
    if (!stage) return { setLang: function () {} };

    // Each step: the spokes a message travels along, as [from, to]
    const STEPS = [
      { key: "hub_step_write", links: [["llm1", "ctrl"]] },
      { key: "hub_step_check", links: [["ctrl", "llm2"], ["ctrl", "llm3"]] },
      { key: "hub_step_score", links: [["ctrl", "lock"]] },
      { key: "hub_step_gate",  links: [["ctrl", "human"]] }
    ];
    const STEP_MS = 3000;
    const NODE_TO_STEP = { llm1: 0, llm2: 1, llm3: 1, lock: 2, human: 3, ctrl: 2 };

    let lang = "en";
    let step = 0;
    let timer = null;
    let visible = true;
    let hovering = false;

    const nodes = {};
    stage.querySelectorAll("[data-hub]").forEach(function (el) {
      const id = el.getAttribute("data-hub");
      nodes[id] = el;
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      function focusNode() {
        const next = NODE_TO_STEP[id];
        if (typeof next === "number") {
          step = next;
          render(true);
          schedule();
        }
      }
      el.addEventListener("mouseenter", function () { hovering = true; clearTimeout(timer); focusNode(); });
      el.addEventListener("mouseleave", function () { hovering = false; schedule(); });
      el.addEventListener("click", focusNode);
      el.addEventListener("focus", focusNode);
    });

    // Spokes and travelling dots are created from the node positions in the markup
    const svg = stage.querySelector(".hub-lines");
    const lines = {};
    const dots = {};
    Object.keys(nodes).forEach(function (id) {
      if (id === "ctrl") return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", parseFloat(nodes.ctrl.style.left));
      line.setAttribute("y1", parseFloat(nodes.ctrl.style.top));
      line.setAttribute("x2", parseFloat(nodes[id].style.left));
      line.setAttribute("y2", parseFloat(nodes[id].style.top));
      svg.appendChild(line);
      lines[id] = line;
      const dot = document.createElement("i");
      dot.className = "hub-dot";
      dot.setAttribute("aria-hidden", "true");
      stage.appendChild(dot);
      dots[id] = dot;
    });

    function render(animate) {
      const cur = STEPS[step];
      const on = {};
      cur.links.forEach(function (pair) { on[pair[0]] = true; on[pair[1]] = true; });
      Object.keys(nodes).forEach(function (id) {
        nodes[id].classList.toggle("is-on", !!on[id]);
        if (lines[id]) lines[id].classList.toggle("is-on", !!on[id]);
        if (dots[id]) dots[id].classList.remove("is-moving");
      });
      const dict = (window.AR_I18N && (window.AR_I18N[lang] || window.AR_I18N.en)) || {};
      if (captionEl) captionEl.textContent = dict[cur.key] || "";
      if (dict.hub_aria) stage.parentNode.setAttribute("aria-label", dict.hub_aria);

      if (!animate || REDUCED_MOTION) return;
      cur.links.forEach(function (pair) {
        const dot = dots[pair[0] === "ctrl" ? pair[1] : pair[0]];
        dot.style.left = nodes[pair[0]].style.left;
        dot.style.top = nodes[pair[0]].style.top;
        void dot.offsetWidth;
        dot.classList.add("is-moving");
        dot.style.left = nodes[pair[1]].style.left;
        dot.style.top = nodes[pair[1]].style.top;
      });
    }

    function schedule() {
      clearTimeout(timer);
      if (REDUCED_MOTION || !visible || hovering) return;
      timer = setTimeout(function () {
        step = (step + 1) % STEPS.length;
        render(true);
        schedule();
      }, STEP_MS);
    }

    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      schedule();
    }, { threshold: 0.2 }).observe(stage);

    render(true);
    schedule();

    return {
      setLang: function (newLang) {
        lang = newLang;
        render(false);
      }
    };
  }

  /* =========================================================================
     2. WORKFLOW WALKTHROUGH CANVAS
     ========================================================================= */
  function createWorkflowTheater(onStepChange, onPlayStateChange) {
    const canvas = document.getElementById("wf-canvas");
    if (!canvas) return null;

    let scenarioKey = "B";
    let lang = "en";
    let stepIndex = 0;
    let playing = false;   // 읽는 도중 넘어가지 않게 재생을 눌러야 자동으로 넘긴다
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
      const boxW = Math.min(116, Math.max(46, Math.floor(maxBoxW)));
      const padX = Math.max(Math.ceil(boxW / 2) + outerMargin, Math.round(w * 0.095));
      const colStep = (w - padX * 2) / 4;
      const row1Y = h * 0.17;
      const row2Y = h * 0.47;
      const positions = [];
      for (let i = 0; i < 5; i++) {
        positions.push({ x: padX + colStep * i, y: row1Y });
      }
      for (let i = 0; i < 5; i++) {
        positions.push({ x: padX + colStep * i, y: row2Y });
      }
      const boxH = 56;
      const dr = Math.min(26, Math.max(18, Math.floor(boxW * 0.34)));
      return { positions, row1Y, row2Y, colStep, boxW, boxH, dr, compact };
    }

    // Three labelled boxes side by side; items are [text, isOutput]
    function drawTriBoxes(ctx, innerL, innerW, cy, t, items, animated) {
      const gap = innerW < 360 ? 6 : 12;
      const segW = (innerW - gap * 2) / 3;
      items.forEach(function (item, i) {
        const bx = innerL + i * (segW + gap);
        roundRect(ctx, bx, cy - 14, segW, 28, 4);
        ctx.fillStyle = FILL;
        ctx.fill();
        ctx.strokeStyle = item[1] ? LINE_HI : LINE;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (animated && !REDUCED_MOTION) {
          const px = lerp(bx + 8, bx + segW - 8, (t * 0.85 + i * 0.28) % 1);
          ctx.fillStyle = MUTED;
          ctx.fillRect(px - 1, cy + 11, 2, 2);
        }

        ctx.fillStyle = item[1] ? INK : MUTED;
        ctx.textAlign = "center";
        ctx.font = "500 11px " + (item[1] ? MONO : SANS);
        ctx.fillText(item[0], bx + segW / 2, cy + 4, segW - 8);
      });
    }

    function drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t) {
      const compact = innerW < 360;
      const leftTxt = lang === "ko" ? "제안 모델" : (compact ? "Proposer" : "Proposer (writer)");
      const rightTxt = lang === "ko" ? "비평 모델" : (compact ? "Critic" : "Critic (auditor)");
      const labelW = Math.min(132, innerW * 0.33);
      const lx = innerL + labelW + 8;
      const rx = innerR - labelW - 8;

      ctx.beginPath();
      ctx.moveTo(lx, cy);
      ctx.lineTo(rx, cy);
      ctx.strokeStyle = LINE_HI;
      ctx.lineWidth = 1;
      ctx.stroke();

      drawMark(ctx, "primary", lx, cy, INK);
      ctx.fillStyle = FILL;
      ctx.beginPath();
      ctx.arc(rx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      drawMark(ctx, "rival", rx, cy, INK);

      const ping = REDUCED_MOTION ? 0.5 : (0.5 - 0.5 * Math.cos(t * 3.8));
      ctx.fillStyle = INK;
      ctx.fillRect(lerp(lx + 8, rx - 8, ping) - 1.5, cy - 1.5, 3, 3);

      ctx.font = "500 11px " + SANS;
      ctx.fillStyle = MUTED;
      ctx.textAlign = "right";
      ctx.fillText(leftTxt, lx - 12, cy + 4, labelW);
      ctx.textAlign = "left";
      ctx.fillText(rightTxt, rx + 12, cy + 4, labelW);
    }

    function drawBar(ctx, x, cy, w, prog, color) {
      roundRect(ctx, x, cy - 3, w, 6, 3);
      ctx.fillStyle = TRACK;
      ctx.fill();
      roundRect(ctx, x, cy - 3, Math.max(6, w * prog), 6, 3);
      ctx.fillStyle = color;
      ctx.fill();
    }

    // Detail strip under the pipeline: what the current stage is doing
    function drawMicroStage(ctx, w, h, stepIdx, t, sc) {
      const bandY = h * 0.72;
      const innerL = 20;
      const innerR = w - 20;
      const innerW = innerR - innerL;
      const headY = bandY + 28;
      const cy = bandY + (h - bandY) * 0.66;

      ctx.beginPath();
      ctx.moveTo(0, bandY);
      ctx.lineTo(w, bandY);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = "500 12px " + SANS;
      ctx.fillStyle = FAINT;
      ctx.textAlign = "left";
      ctx.fillText(lang === "ko" ? "현재 단계 동작" : "Current stage", innerL, headY, innerW * 0.4);

      // When paused (or at step start after click), keep bar filled cleanly rather than empty
      const prog = playing ? Math.min(1, stepElapsed / (BASE_DURATION / speed)) : 1;

      function drawRightStatus(text, color) {
        ctx.font = "500 12px " + SANS;
        ctx.fillStyle = color || INK;
        ctx.textAlign = "right";
        ctx.fillText(text, innerR, headY, innerW * 0.58);
      }

      if (stepIdx === 2) {
        // Phase 1: Track-specific survey or PDF extraction
        if (sc.track === "B") {
          drawRightStatus(lang === "ko" ? "저장소 단독 조사" : "Repo scan and survey");
          drawTriBoxes(ctx, innerL, innerW, cy, t, lang === "ko"
            ? [["코드 스캔", false], ["병목 분석", false], ["01_recon.md", true]]
            : [["Repo scan", false], ["Hotspot profile", false], ["01_recon.md", true]], true);
        } else if (sc.track === "D") {
          drawRightStatus(lang === "ko" ? "주장 8건 원문 대조" : "8 claims checked");
          drawTriBoxes(ctx, innerL, innerW, cy, t, lang === "ko"
            ? [["주장 추출", false], ["타사 원문 대조", false], ["01_claims.json", true]]
            : [["Primary reader", false], ["Cross-reader", false], ["01_claims.json", true]], true);
        } else {
          drawRightStatus(lang === "ko" ? "arXiv / DOI API 확인" : "DOI / arXiv API ok");
          drawTriBoxes(ctx, innerL, innerW, cy, t, lang === "ko"
            ? [["설정된 CLI", false], ["병렬 문헌 조사", false], ["인용 API 검증", false]]
            : [["Configured CLIs", false], ["Parallel survey", false], ["Citation API", false]], true);
        }
      } else if (stepIdx === 3) {
        // Track D: Claim selection | Track C: Conditional known-theorem gate | Track A & B: Debate
        if (sc.track === "D") {
          drawRightStatus(lang === "ko" ? "사람 주장 선택 (전체 8건)" : "Human pick: all 8 claims");
          const claims = ["C1-C2", "C3-C4", "C5-C6", "C7-C8"];
          const gap = innerW < 360 ? 6 : 12;
          const segW = Math.min(116, (innerW - gap * 3) / 4);
          const startX = innerL + (innerW - (segW * 4 + gap * 3)) / 2;
          claims.forEach(function (c, i) {
            const bx = startX + i * (segW + gap);
            roundRect(ctx, bx, cy - 14, segW, 28, 4);
            ctx.fillStyle = FILL_ON;
            ctx.fill();
            ctx.strokeStyle = LINE_HI;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = INK;
            ctx.textAlign = "center";
            ctx.font = "500 11px " + MONO;
            ctx.fillText(c + (lang === "ko" ? " 선택" : " ok"), bx + segW / 2, cy + 4, segW - 6);
          });
        } else if (sc.track === "C") {
          drawRightStatus(lang === "ko" ? "기존 정리 중복 점검" : "Known-result gate");
          drawTriBoxes(ctx, innerL, innerW, cy, t, lang === "ko"
            ? [["조사 결과 확인", false], ["새 변형 판정", false], ["토론으로 진행", false]]
            : [["Check 01_recon", false], ["Open variant", false], ["Continue to P2", false]], false);
        } else {
          drawRightStatus(lang === "ko" ? "1:1 타사 모델 토론" : "1:1 cross-vendor debate");
          drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t);
        }
      } else if (stepIdx === 4 && sc.track === "C") {
        // Track C Phase 2 Debate sits at step index 4
        drawRightStatus(lang === "ko" ? "1:1 정리 변형 토론" : "1:1 theorem debate");
        drawDebatePingPong(ctx, innerL, innerR, innerW, cy, t);
      } else if (stepIdx === 5) {
        if (sc.track === "C") {
          // Track C skips Phase 3 pilot & lock_eval
          drawRightStatus(lang === "ko" ? "트랙 C 생략" : "Skipped in Track C", WARN);
          roundRect(ctx, innerL, cy - 14, innerW, 28, 4);
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = LINE_HI;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = MUTED;
          ctx.textAlign = "center";
          ctx.font = "400 11px " + SANS;
          const note = lang === "ko"
            ? "파일럿 잠금 생략: Phase 4 반례 탐색기와 5대 규칙으로 검증"
            : "No Phase 3 lock: Phase 4 hunter and 5 verdict rules verify each round";
          ctx.fillText(note, w / 2, cy + 4, innerW - 16);
        } else {
          // Gate 2: SHA-256 lock sweep, green once the hashes are verified
          const locked = prog > 0.72;
          const lockedTxt = lang === "ko" ? "SHA-256 잠금 완료 (읽기 전용)" : "SHA-256 locked (read-only)";
          const waitTxt = lang === "ko" ? "채점 파일 해시 검증 중" : "Verifying evaluation/ hashes";
          drawRightStatus(locked ? lockedTxt : waitTxt, locked ? PASS : INK);
          drawBar(ctx, innerL, cy, innerW, prog, locked ? PASS : MUTED);
        }
      } else if (stepIdx === 6) {
        // Main Loop
        let statusLbl, boxes;
        if (sc.track === "C") {
          statusLbl = lang === "ko" ? "증명 <-> 반박 반복" : "Prover <-> refuter";
          boxes = lang === "ko"
            ? ["증명 작성", "4범주 반례 탐색", "반례 0건 통과"]
            : ["Prover proof", "4-probe hunt", "0 counterexamples"];
        } else if (sc.track === "D") {
          statusLbl = lang === "ko" ? "주장별 시드 재현" : "Claim repro loop";
          boxes = lang === "ko"
            ? ["논문 설정 실행", "다중 시드 채점", "경향/규모 판정"]
            : ["Paper settings", "Multi-seed score", "Trend and scale"];
        } else {
          statusLbl = lang === "ko" ? "자율 반복 루프" : "Iterative loop";
          boxes = lang === "ko"
            ? ["코드 수정", "제어기 채점", "채택 / 되돌림"]
            : ["Agent edits code", "Controller scores", "Keep / discard"];
        }
        drawRightStatus(statusLbl);
        const gap = innerW < 360 ? 6 : 12;
        const segW = (innerW - gap * 2) / 3;
        const subStep = Math.floor((t * 1.4) % 3);
        boxes.forEach(function (lbl, i) {
          const bx = innerL + i * (segW + gap);
          const on = subStep === i;
          roundRect(ctx, bx, cy - 14, segW, 28, 4);
          ctx.fillStyle = on ? FILL_ON : FILL;
          ctx.fill();
          ctx.strokeStyle = on ? INK : LINE;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = on ? INK : MUTED;
          ctx.textAlign = "center";
          ctx.font = "500 11px " + SANS;
          ctx.fillText(lbl, bx + segW / 2, cy + 4, segW - 8);
        });
      } else if (stepIdx === 8) {
        // Phase 5: audit checks tick off (9 common for B/C, 9+1 for Track A and Track D)
        const totalChecks = (sc.track === "A" || sc.track === "D") ? 10 : 9;
        const lit = playing ? Math.min(totalChecks, Math.floor(prog * (totalChecks + 2)) + 1) : totalChecks;
        const auditLabel = lang === "ko" ? " 감사 항목" : " audit checks";
        drawRightStatus(lit + "/" + totalChecks + auditLabel);
        const r = innerW < 300 ? 8 : 10;
        const step = (innerW - r * 2 - 4) / (totalChecks - 1);
        for (let i = 0; i < totalChecks; i++) {
          const cx = innerL + r + 2 + i * step;
          const ok = i < lit;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = FILL;
          ctx.fill();
          ctx.strokeStyle = ok ? PASS : LINE;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = ok ? PASS : FAINT;
          ctx.textAlign = "center";
          ctx.font = "500 11px " + MONO;
          ctx.fillText(String(i + 1), cx, cy + 4);
        }
      } else {
        // Plain progress bar for the remaining stages
        drawRightStatus(pickText(sc.steps[stepIdx].status, lang));
        drawBar(ctx, innerL, cy, innerW, prog, MUTED);
      }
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

      const layout = computeLayout(w, h);
      const pos = layout.positions;
      const t = now * 0.001;

      // Connections 0->1->2->3->4, a turn down to the second row, then 5->6->7->8->9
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

        ctx.strokeStyle = (activeEdge || passed) ? LINE_HI : LINE;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Small marker travelling into the active stage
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
          ctx.fillStyle = INK;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }

      // Self-loop arc under the main loop (node 6)
      const loopNode = pos[6];
      ctx.beginPath();
      ctx.arc(loopNode.x, loopNode.y + 22, Math.min(26, layout.boxW * 0.34), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = stepIndex === 6 ? INK : LINE;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw all 10 nodes and cache hit boxes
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

        const stroke = isActive ? INK : ((isDone || isHover) ? LINE_HI : LINE);

        if (node.gate) {
          drawDiamond(ctx, p.x, p.y, dr);
          ctx.fillStyle = isActive ? FILL_ON : FILL;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = isActive ? 1.5 : 1;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.font = "600 11px " + SANS;
          ctx.fillStyle = isActive ? INK : MUTED;
          ctx.fillText(shortTxt, p.x, p.y + 4, dr * 1.7);

          ctx.font = "400 11px " + SANS;
          ctx.fillStyle = isActive ? INK : FAINT;
          ctx.fillText(subTxt, p.x, p.y + dr + 14, layout.colStep - 4);
        } else {
          roundRect(ctx, p.x - boxW / 2, p.y - boxH / 2, boxW, boxH, 8);
          ctx.fillStyle = isActive ? FILL_ON : FILL;
          ctx.fill();
          ctx.strokeStyle = isSkipped ? LINE : stroke;
          ctx.lineWidth = isActive ? 1.5 : 1;
          if (isSkipped) ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Role marks along the top edge of the stage
          const vCount = node.vendors.length;
          const dotGap = 12;
          node.vendors.forEach(function (vKey, vi) {
            const vx = p.x - ((vCount - 1) * dotGap) / 2 + vi * dotGap;
            drawMark(ctx, vKey, vx, p.y - boxH / 2 + 11, isSkipped ? FAINT : (isActive ? INK : MUTED));
          });

          ctx.textAlign = "center";
          ctx.font = "600 " + (compact ? 11 : 12) + "px " + SANS;
          ctx.fillStyle = isSkipped ? FAINT : (isActive ? INK : MUTED);
          ctx.fillText(shortTxt, p.x, p.y + 6, boxW - 8);

          ctx.font = "400 11px " + SANS;
          ctx.fillStyle = isActive ? MUTED : FAINT;
          ctx.fillText(subTxt, p.x, p.y + 20, boxW - 8);
        }
      });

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
      VENDOR_LABELS: VENDOR_LABELS
    };
  }

  window.AR_CANVAS = {
    createHeroHub: createHeroHub,
    createWorkflowTheater: createWorkflowTheater
  };
})();

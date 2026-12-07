/* Bilingual workflow walkthrough definitions grounded in the 5 published runs
   in AI-autoresearch-demos (Tracks A general, A quantum, B, C, and D).
   Every code block contains verbatim excerpts from the published run files. */

window.AR_SCENARIOS = {
  A_mc: {
    track: "A",
    tag: { en: "Track A, general (real run)", ko: "트랙 A / 일반 (실제 실행)" },
    question: {
      en: "At an identical evaluation budget (n_samples), across which regimes do variance-reduction methods beat plain Monte Carlo and scrambled Sobol' QMC, and where do they lose?",
      ko: "같은 함수 계산 예산에서 분산 감소 기법들은 기본 몬테카를로와 Sobol' 준몬테카를로 대비 어느 구간에서 유리하고 어느 구간에서 불리한가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Lit + API", ko: "교차 조사" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "1:1 critic", ko: "1:1 비평" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Harness", ko: "채점 구축" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "본 실험" }, sub: { en: "4 iters", ko: "4회 반복" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Final", ko: "최종시험" }, sub: { en: "Unseen set", ko: "미사용 세트" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "Audit+chk", ko: "감사/검토" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Gate 3", ko: "확인 3" }, sub: { en: "Branch", ko: "브랜치" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "ro", status: { en: "Spec fixed", ko: "계획서 확정" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "Draft research plan", ko: "연구 계획서 작성" },
        summary: {
          en: "Defines the research question, evaluation contract (guard and RMSE against exact analytic integrals), seed count (3), max iterations (4), and stage model assignments.",
          ko: "연구 질문, 평가 계약(통과 조건과 해석적 정확 적분 대비 RMSE), 시드 3개, 최대 반복 4회, 단계별 모델 배정을 계획서 하나에 담습니다."
        },
        rule: {
          en: "Before cloning, the controller validates CLI availability, model aliases, and startup cross-vendor separation across core check pairs.",
          ko: "복제 전에 CLI 설치 여부, 모델 별명, 핵심 검증 쌍의 타사 모델 분리 규칙을 먼저 점검합니다."
        },
        code: `track: "A"
language: "en"
evaluation_contract:
  guard: "All integral estimates are finite float64 values and never exceed the sample evaluation budget n_samples"
  metric: "RMSE against exact analytic integral (lower is better)"
  direction: "lower_is_better"
budget:
  max_iterations: 4
  run_limits: {codex: 4}
  seeds: 3
  seed_parallel: auto`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "Isolated", ko: "격리 복제" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 1: Approve plan and isolate clone", ko: "확인 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "After approving 00_spec.md and launching in tmux, the controller clones the repository outside the project tree, strips remotes, and creates a per-run Python venv.",
          ko: "계획서를 확정하고 tmux에서 실행하면 프로젝트 밖에 원격 연결이 없는 복제본과 실행 전용 가상환경을 만듭니다."
        },
        rule: {
          en: "Original branches stay untouched; run state and call counters persist in state.json outside the clone.",
          ko: "원본 브랜치는 건드리지 않으며 진행 상태와 호출 수는 복제본 밖 state.json에 기록됩니다."
        },
        code: `{
  "run_id": "2026-12-01_mc_variance",
  "base_commit": "24e627478...",
  "done": ["workspace", "recon", "ideation", "pilot", "gate_pilot", "track_A", "final_test_A", "audit"]
}`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "24/33 verified", ko: "인용 24/33 확인" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Repository scan and cross-vendor survey", ko: "저장소 점검 및 교차 문헌 조사" },
        summary: {
          en: "Read-only scan records project rules and packages while three vendors survey variance-reduction baselines separately. Live API lookups checked 33 citations (24 verified, 9 lookup failures logged).",
          ko: "읽기 전용으로 저장소 규칙과 환경을 점검하고 세 벤더가 분산 감소 문헌을 따로 조사했습니다. API 인용 조회 33건 중 24건이 확인되었고 9건의 조회 실패도 그대로 표에 남겼습니다."
        },
        rule: {
          en: "Unverified citations stay visibly marked in 01_recon.md. Newer Track A runs also execute a small empirical diagnostic probe right after survey to measure baseline failure modes before ideation.",
          ko: "확인이 실패한 인용은 01_recon.md 표에 그대로 표시합니다. 개편된 트랙 A는 조사 직후 소규모 사전 현상 진단으로 기준선 실패 원인을 먼저 실측합니다."
        },
        code: `# repo_scan (claude/sonnet/medium)
**Evaluation contract** (all in research_runs/2026-12-01_mc_variance/00_spec.md)
- Metric: RMSE against the exact analytic integral, lower is better.
- Guard: every estimate is a finite float64, and no method evaluates more than n_samples points.
- Fairness: all candidates and baselines (plain MC, scrambled Sobol, antithetic) use the same budget.`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "2 selected", ko: "2건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Cross-vendor 1:1 debate and selection", ko: "타사 모델 1:1 토론 및 후보 선별" },
        summary: {
          en: "Proposers debated critics across persistent sessions. Two candidates survived (D1_B reflection orbits and D2_A cross-fitted OMP) alongside 6 baselines (BASE_1 to BASE_6); 4 candidates were dropped.",
          ko: "제안 모델과 비평 모델이 1:1 토론을 벌여 기준선 6종(BASE_1~BASE_6)과 후보 2종(D1_B 반사 궤도, D2_A 교차 적합 OMP)을 선별했고 4건은 탈락했습니다."
        },
        rule: {
          en: "Each shortlisted candidate carries an explicit rejection rule before any main-loop code runs. Newer Track A runs also define a claim tree (utility, mechanism, operating boundary) during selection.",
          ko: "선별된 후보는 본 실험 전에 사전 기각 조건을 먼저 명시합니다. 개편된 트랙 A는 선별 시 주장 구조(효용, 메커니즘, 작동 경계)도 함께 확정합니다."
        },
        code: `{
  "sota_baselines": [
    { "id": "BASE_1", "name": "Plain i.i.d. Monte Carlo (plain_mc_integrate)" },
    { "id": "BASE_2", "name": "Scrambled Sobol' RQMC (scipy.stats.qmc.Sobol ...)" },
    { "id": "BASE_6", "name": "Pointwise-OLS Control Variates (MC and RQMC ...)" }
  ],
  "selected_candidates": [
    { "id": "D1_B", "title": "Antithetic orbits coded by Reed-Muller codes (...)" },
    { "id": "D2_A", "title": "Two-Scale Cross-Fitted OMP Control Variates (...)" }
  ]
}`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "Pilot pass", ko: "파일럿 통과" }, statusKind: "st-pass",
        file: "03_pilot/pilot_table.md",
        title: { en: "Scoring harness and pilot smoke run", ko: "채점 코드 구축 및 파일럿 확인" },
        summary: {
          en: "Builder creates prepare.py, metrics.py, and test_gate.py across 7 regimes, storing ground truths and unseen holdout sets outside the clone in hidden/. Another model summarizes the scoring code in 12 lines.",
          ko: "7개 구간 평가 코드를 만들고 정답과 미사용 최종 시험 세트는 복제본 밖 hidden/ 폴더에 둡니다. 다른 모델이 채점 코드 내용을 12줄로 요약했습니다."
        },
        rule: {
          en: "Pilot runs check that scoring and guards work end-to-end before locking; they are smoke checks, not rankings.",
          ko: "파일럿은 성능 순위가 아니라 채점 코드와 탈락 조건이 정상 작동하는지 확인하는 최소 동작 점검입니다."
        },
        code: `| case | 무엇인가 | status | guard_pass | primary_metric | wall_time_sec |
|---|---|---|---|---|---|
| BASE_1 | Plain i.i.d. Monte Carlo | ok | True | 1.003 | 0.4324 |
| BASE_2 | Scrambled Sobol' RQMC | ok | True | 0.01412 | 0.7078 |
| CTRL_D1_B | | ok | True | 1.333 | 0.4087 |
| CTRL_D2_A | | ok | True | 0.01578 | 10.14 |`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "31 files locked", ko: "31개 파일 잠금" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 2: Approve and lock scoring", ko: "확인 2: 채점 승인 및 해시 잠금" },
        summary: {
          en: "After reviewing the pilot table and scoring summary, approval locks all 31 evaluation files read-only and records their SHA-256 hashes in state.json.",
          ko: "파일럿 표와 채점 요약을 확인한 뒤 승인하면 평가 파일 31개를 읽기 전용으로 잠그고 SHA-256 해시를 state.json에 고정합니다."
        },
        rule: {
          en: "The controller re-verifies every hash before each score and again before writing the final report.",
          ko: "제어기가 매 채점과 최종 보고서 직전에 해시를 다시 대조해 변조가 있으면 즉시 중단합니다."
        },
        code: `"locks": {
  "repo/research_runs/2026-12-01_mc_variance/evaluation/metrics.py":
    "6f41bc66c27e6138dbdd489d08d027526d42b3514422aa6a1d6c071b190b78c3",
  "repo/research_runs/2026-12-01_mc_variance/evaluation/test_gate.py":
    "95f224b9058ba779fe7b1487615262404b652180f9328581f4c2d62ff157819e"
}`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "4/4 kept", ko: "4회 모두 채택" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Multi-seed main experiment loop", ko: "다중 시드 본 실험 반복" },
        summary: {
          en: "The experimenter ran 4 iterations (3 seeds each) across 7 regimes, expanding controls to BASE_6_RQMC (iter 3) and Sobol' base-point controls D1_B_sobol vs BASE_3_sobol (iter 4). All 4 iterations passed guard.",
          ko: "실험 모델이 7개 구간에서 4회(시드 3개)를 진행하며 3회차에 BASE_6_RQMC, 4회차에 Sobol' 표본 점 대조군(D1_B_sobol 대 BASE_3_sobol)을 추가했습니다. 4회 모두 guard를 통과했습니다."
        },
        rule: {
          en: "The controller executes and scores every seed outside the agent prompt, accumulating kept cases in comparison_all.md. Newer Track A runs (5+ iterations) split this loop into two acts with a rival Research Director mid-run review and pivot checkpoint.",
          ko: "제어기가 모든 시드를 직접 실행하고 채점해 comparison_all.md에 누적합니다. 개편된 트랙 A(최대 반복 5회 이상)는 1막 뒤 타사 연구 디렉터의 중간 리뷰와 피벗 또는 심화 확인을 거쳐 2막을 진행합니다."
        },
        code: `iter	commit	status	guard_pass	primary_metric	spread
A1:BASE_1	4c146f4f3	keep	True	0.97949587	0.01340317
A1:BASE_2	4c146f4f3	keep	True	0.01366549	0.00055662
A3:BASE_6_RQMC	3e9697a54	keep	True	0.00613881	0.00019324
A4:D1_B_sobol	3138ea94f	keep	True	0.07925993	0.00221303`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "78/78 guard pass", ko: "78/78 통과" }, statusKind: "st-pass",
        file: "04_main/final_test.md",
        title: { en: "Unseen final holdout re-score", ko: "미사용 최종 세트 재채점" },
        summary: {
          en: "With zero LLM calls, the controller swapped in hidden/final/inputs and re-scored all 78 cases on fresh seeds 1000..1002. BASE_6_RQMC led 6/7 regimes (BASE_3_sobol led osc_phase); both new proposals lost.",
          ko: "AI 호출 없이 숨겨 둔 최종 입력을 바꿔 끼워 78개 케이스를 새 시드(1000..1002)로 다시 쟀습니다. BASE_6_RQMC가 6개 구간, BASE_3_sobol이 진동 구간 1위였고 새 제안 2종은 기준선에 졌습니다."
        },
        rule: {
          en: "Headline numbers in 06_report.md come only from final_test.md, never from validation-set runs. Newer Track A runs also append paired 95% Student-t CIs against the best baseline per regime.",
          ko: "보고서 결론 수치는 검증 점수가 아니라 final_test.md 값만 사용합니다. 개편된 트랙 A는 구간별 최고 기준선 대비 짝지은 95% Student-t 신뢰구간 표도 자동 계산합니다."
        },
        code: `| Case | Val Mean | Final Mean | Final SE | Guard | Attempt |
| BASE_1 | 0.9795 | 0.9768 | 0.0253 | True | A1 |
| BASE_6_RQMC | 0.00614 | 0.00754 | 0.00015 | True | A3 |
| BASE_3_sobol@osc_phase | 0.2471 | 0.1536 | 0.00228 | True | A4 |
| D1_B_sobol | 0.0793 | 0.1110 | 0.00369 | True | A4 |
| D2_A | 0.0468 | 0.0549 | 0.00086 | True | A1 |`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 fatal, 6 fixes", ko: "치명 0건, 6건 교정" }, statusKind: "st-pass",
        file: "06_report.md",
        title: { en: "Cross-vendor audit and report check", ko: "타사 모델 교차 감사 및 수치 대조" },
        summary: {
          en: "Gemini and Codex audited the run in read-only mode (0 fatal, flagging oscillatory_sum basis overlap and runtime overhead). Gemini's checker then auto-patched 6 numeric and wording errors in the draft report.",
          ko: "Gemini와 Codex가 읽기 전용 감사를 수행해 치명 0건과 oscillatory_sum 기저 중첩, 시간 비용을 짚었고, 검토 모델이 초안 보고서의 수치와 서술 오기 6건을 자동 교정했습니다."
        },
        rule: {
          en: "Auditors and the report checker must come from different vendors than the writer and reporter.",
          ko: "감사 모델과 검토 모델은 실험 작성 및 보고 모델과 다른 회사로 분리됩니다."
        },
        code: `// 05_audit/fatal.json: { "items": [], "unformatted": [] }
// 06_report.md (검토 기록):
검토: agy/neon. 수치와 결론을 결과 파일과 대조해 고친 곳 6개.
- "All 76 final cases..." -> "All 78 final cases..."
- "between 13 and 1380 times" -> "between 3.8 and 1380 times"
- "RMSE of about 0.004" -> "RMSE of about 0.005"`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "Local branch", ko: "로컬 브랜치 생성" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 3: Sanitize and create branch", ko: "확인 3: 정리 및 로컬 브랜치 생성" },
        summary: {
          en: "After approving the report, the controller scrubbed local paths, squashed the run into one commit on autoresearch/2026-12-01_mc_variance, and skipped auto-push because no push remote was configured (20 calls, 95.3 min).",
          ko: "보고서 승인 후 로컬 경로를 지우고 단일 커밋 브랜치를 생성했습니다. push 원격을 지정하지 않아 자동 push는 건너뛰고 수동 확인 후 게시했습니다(20회 호출, 95.3분)."
        },
        rule: {
          en: "Auto-push runs only on verified private GitHub remotes; public remotes stop after creating the local branch.",
          ko: "비공개 GitHub 원격일 때만 자동 push하며 공개 저장소에서는 로컬 브랜치만 만들고 멈춥니다."
        },
        code: `{
  "status": "PUSHING",
  "base_commit": "24e627478...",
  "best_commit": "3138ea94f...",
  "calls": { "claude": 10, "agy": 7, "codex": 3 }
}`
      }
    ]
  },

  A_quantum: {
    track: "A",
    tag: { en: "Track A, quantum (real run)", ko: "트랙 A / 양자 (실제 실행)" },
    question: {
      en: "Under finite shots (256, 1024) and depolarizing noise (p=0.01), do variational quantum classifiers beat tuned classical kernel and Fourier surrogates?",
      ko: "유한 샷(256, 1024)과 탈분극 노이즈(p=0.01) 환경에서 변분 양자 분류기가 잘 튜닝된 고전 커널과 푸리에 대리 모델을 앞서는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Lit + API", ko: "교차 조사" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "1:1 critic", ko: "1:1 비평" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Harness", ko: "채점 구축" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "본 실험" }, sub: { en: "4 iters", ko: "4회 반복" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Final", ko: "최종시험" }, sub: { en: "Unseen set", ko: "미사용 세트" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "3 fatal", ko: "치명 3건" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Gate 3", ko: "확인 3" }, sub: { en: "Branch", ko: "브랜치" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "ro", status: { en: "Spec fixed", ko: "계획서 확정" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "Draft quantum evaluation spec", ko: "양자 분류 실험 계획서 작성" },
        summary: {
          en: "Sets accuracy as the primary metric, requires finite predictions, matching IDs, and quantum resource logs for every quantum candidate, with up to 4 iterations and 3 seeds.",
          ko: "분류 정확도를 주 지표로 정하고, 모든 양자 후보의 자원량 기록과 평가 ID 일치, 최대 4회 반복과 시드 3개를 계약으로 적습니다."
        },
        rule: {
          en: "Quantum candidates must be benchmarked against classical surrogates under the same data and shot rules.",
          ko: "양자 후보는 동일한 데이터와 샷 규칙 아래 고전 대리 모델과 나란히 비교해야 합니다."
        },
        code: `track: "A"
evaluation_contract:
  guard: "모든 예측 확률/라벨이 유한하고 평가 대상 id가 정답과 일치하며, 양자 후보는 resources.json(...)을 기록함"
  metric: "분류 정확도 accuracy (높을수록 우수)"
  direction: "higher_is_better"
budget:
  max_iterations: 4
  run_limits: {codex: 4}
  seeds: 3
  seed_parallel: auto`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "Isolated", ko: "격리 복제" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 1: Approve plan and isolate clone", ko: "확인 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "Clones the repository outside the project tree with a per-run venv inheriting numpy, scipy, qiskit, and pennylane.",
          ko: "프로젝트 밖에 원격 없는 복제본과 실행 전용 가상환경(numpy, scipy, qiskit, pennylane)을 구성합니다."
        },
        rule: {
          en: "Original repository branches remain untouched until final user approval.",
          ko: "원본 저장소 브랜치는 최종 승인 전까지 변경되지 않습니다."
        },
        code: `{
  "run_id": "2026-12-01_noisy_vqc",
  "base_commit": "54dc78b27...",
  "best_commit": "5873ba5e4..."
}`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "33/35 verified", ko: "인용 33/35 확인" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Three-vendor QML survey and pitfalls", ko: "3사 교차 문헌 조사 및 함정 정리" },
        summary: {
          en: "Surveys classical Fourier surrogates, quantum kernel bandwidth, and noise-induced barren plateaus. Live API lookups verified 33 of 35 citations (2 Crossref 429 failures logged).",
          ko: "고전 푸리에 대리 모델, 양자 커널 대역폭, 노이즈 불모 평원 문헌을 3사가 따로 조사했습니다. 인용 35건 중 33건이 확인되었고 429 조회 실패 2건도 그대로 표에 남겼습니다."
        },
        rule: {
          en: "Methodological pitfalls from 01_recon.md feed directly into ideation and evaluation design.",
          ko: "조사에서 정리한 방법론적 함정은 다음 토론과 채점 설계의 입력으로 전달됩니다."
        },
        code: `| arXiv:2206.11740 | 있음 | Classical surrogates for quantum learning models |
| arXiv:2403.07059 | 있음 | Better than classical? The subtle art of benchmarking QML |
| doi:10.1007/s42484-025-00273-5 | 조회 실패 (429) |
| doi:10.1038/s41467-021-22539-9 | 조회 실패 (429) |`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "3 selected", ko: "3건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Debate and candidate selection", ko: "1:1 비평 토론 및 후보 선별" },
        summary: {
          en: "Selected 3 candidates (D1_A Bell readout, D2_A classical group-sparse Fourier surrogate, D2_C parity-correlator classifier) against 8 baselines (BASE_1 to BASE_8); 3 proposals were dropped.",
          ko: "기준선 8종(BASE_1~BASE_8)에 맞설 후보 3종(D1_A Bell 측정, D2_A 고전 군-희소 푸리에, D2_C 패리티 상관 양자 분류기)을 선별했고 3종은 탈락했습니다."
        },
        rule: {
          en: "Matched classical controls are planned up front to test whether quantum circuits add real accuracy.",
          ko: "양자 회로가 실제로 기여하는지 가리기 위해 대응 고전 대조군을 함께 설계합니다."
        },
        code: `{
  "selected_candidates": [
    { "id": "D1_A", "title": "Bell-Pair Interferometric Readout (...)" },
    { "id": "D2_A", "title": "Phase-Invariant Group-Sparse 1-Bit Compressed Sensing Surrogate" },
    { "id": "D2_C", "title": "Single-Batch Walsh-Hadamard Parity-Correlator Quantum Classifier" }
  ]
}`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "Pilot pass (1 retry)", ko: "파일럿 통과 (1회 재시도)" }, statusKind: "st-pass",
        file: "03_pilot/pilot_table.md",
        title: { en: "Harness build and pilot check", ko: "채점 구축 및 파일럿 확인" },
        summary: {
          en: "After 1 builder timeout retry (logged in state.json), the harness built 12 regimes across 4 and 6 qubits with clean unseen final test labels isolated in hidden/final/. Scoring explainer summarized it in 15 lines.",
          ko: "builder 시간 초과로 1회 재시도한 뒤 4~6큐빗 12개 구간 채점기를 완성했습니다. 미사용 최종 정답은 hidden/final/에 분리했고 설명 모델이 15줄로 요약했습니다."
        },
        rule: {
          en: "Any retry or resume is recorded in state.json so the run history stays transparent.",
          ko: "재시도와 재개 이력은 state.json에 남아 실행 과정이 투명하게 추적됩니다."
        },
        code: `| case | 무엇인가 | status | guard_pass | primary_metric | wall_time_sec |
|---|---|---|---|---|---|
| BASE_1 | Analytic Bayes-Optimal Classifier | ok | True | 1 | 3.457e-05 |
| BASE_4 | Classical Random Fourier Features | ok | True | 0.69 | 0.02224 |
| BASE_7 | Bandwidth-Tuned Fidelity Quantum Kernel | ok | True | 0.61 | 0.1856 |
| BASE_8 | Projected Quantum Kernel (PQK) | ok | True | 0.74 | 0.2954 |`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "75 files locked", ko: "75개 파일 잠금" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 2: Approve and lock scoring", ko: "확인 2: 채점 승인 및 해시 잠금" },
        summary: {
          en: "Human approval locks 75 evaluation files read-only and stores their SHA-256 hashes in state.json before the main loop begins.",
          ko: "사람이 파일럿 표와 채점 요약을 승인하면 평가 파일 75개를 읽기 전용으로 잠그고 SHA-256 해시를 state.json에 저장합니다."
        },
        rule: {
          en: "Locked scoring files cannot be altered during main-loop iterations without triggering a hash halt.",
          ko: "잠긴 평가 파일은 본 실험 도중 바꿀 수 없으며 변경되면 즉시 중단됩니다."
        },
        code: `"locks": {
  "repo/research_runs/2026-12-01_noisy_vqc/evaluation/metrics.py":
    "b4e233c93f3affb53b710180596dcf25363b8f2c450096c49b990c276ec8e8ba",
  "repo/research_runs/2026-12-01_noisy_vqc/evaluation/test_gate.py":
    "81f177b90908921437cf97021707231331dea0da589f9ed949b7098b53156e08"
}`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "4/4 kept", ko: "4회 모두 채택" }, statusKind: "st-pass",
        file: "04_main/final_test.md",
        title: { en: "Main loop and ablation expansion", ko: "본 실험 및 대조군 확장" },
        summary: {
          en: "Across 4 iterations, the experimenter tested all candidates plus ablations (adding D2_C_all in iter 2 and D2_C_twin in iter 3). On 6-qubit validation, classical D2_A reached 0.990 vs D1_A 0.713 and D1_A_twin 0.743.",
          ko: "4회차에 걸쳐 후보와 대조군(2회차 D2_C_all, 3회차 D2_C_twin)을 검증했습니다. 6큐빗 검증에서 고전 D2_A가 0.990으로 D1_A(0.713)와 D1_A_twin(0.743)을 크게 앞섰습니다."
        },
        rule: {
          en: "Noisy diagnostic cases are scored and logged without blocking keep decisions. Newer Track A versions apply finite-shot and noise checks conditionally when the research claim targets NISQ or error mitigation, rather than forcing them on ideal-regime studies.",
          ko: "노이즈 진단 케이스는 채점해 표에 남기되 채택 조건에서는 제외합니다. 개편된 트랙 A는 NISQ나 오류 완화를 주장하는 연구에 조건부로 노이즈 검증을 적용합니다."
        },
        code: `// 6-qubit validation means from 04_main/final_test.md (Val Mean column):
| D2_A@n6      | Val 0.990 | Attempt A1 |
| D1_A_twin@n6 | Val 0.743 | Attempt A1 |
| D1_A@n6      | Val 0.713 | Attempt A1 |
| D2_C_all@n6  | Val 0.713 | Attempt A2 |`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "Classical led", ko: "고전 모델 우세" }, statusKind: "st-pass",
        file: "04_main/final_test.md",
        title: { en: "Unseen final holdout test", ko: "미사용 최종 평가" },
        summary: {
          en: "Controller re-scored every kept case on unseen final test sets (seeds 1000..1002). At n=6 (200 train, 1024 shots), classical D2_A scored 0.970, beating every tested quantum model.",
          ko: "미사용 최종 세트(시드 1000..1002)로 다시 잰 결과 6큐빗(학습 200, 1024샷)에서 고전 D2_A가 0.970으로 시험한 모든 양자 모델을 앞섰습니다."
        },
        rule: {
          en: "Negative quantum results are reported directly from controller-scored holdout tables.",
          ko: "양자 모델이 고전 기준선을 넘지 못한 부정적 결과도 채점표 그대로 보고합니다."
        },
        code: `| Case | Val Mean | Final Mean | Final SE | Guard | Attempt |
| D2_A@n6     | 0.99   | 0.97   | 0.0    | True | A1 |
| D1_A@n6     | 0.7133 | 0.7567 | 0.0120 | True | A1 |
| D2_C_all@n6 | 0.7133 | 0.7233 | 0.0233 | True | A2 |
| BASE_8@n6   | 0.7433 | 0.7067 | 0.0088 | True | A1 |
| BASE_7@n6   | 0.6033 | 0.68   | 0.0115 | True | A4 |`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "3 fatal accepted", ko: "치명 3건 인정" }, statusKind: "st-fail",
        file: "05_audit/fatal.json",
        title: { en: "Rival audit catches 3 fatal flaws", ko: "타사 감사 치명 결함 3건 적발" },
        summary: {
          en: "Gemini caught duplicate Pauli bases wasting 33% to 73% of shots in D1_A_local; Codex caught a mislabeled upper bound and generator-pairing prior in D2_C. The writer accepted all 3 and retracted both quantum claims; checker applied 1 fix.",
          ko: "Gemini가 D1_A_local의 중복 측정 샷 낭비(33~73%)를, Codex가 상한선 오표기와 D2_C 짝 사전정보를 지적했습니다. 작성 모델이 3건 모두 인정해 주장을 철회했고 검토 모델이 1건을 교정했습니다."
        },
        rule: {
          en: "Accepted fatal findings force the final report's conclusion to be rewritten accordingly. Newer Track A audits also verify that mechanism and operating-boundary claims from the claim tree are backed by ablations and final test numbers.",
          ko: "감사 치명 지적을 인정하면 최종 보고서 결론을 그에 맞춰 수정해야 합니다. 개편된 트랙 A 감사에는 주장 구조에 적은 메커니즘과 작동 경계 해석이 소거 실험과 최종 시험 수치로 뒷받침되는지 점검하는 항목이 추가됩니다."
        },
        code: `"items": [
  { "who": "auditor_01 (agy/neon)", "verdict": "인정",
    "text": "src/models/d1a_local_ablation.py:30-56 repeats identical local Pauli bases ... wasting 33% (n=4) and 73% (n=6) of shots" },
  { "who": "auditor_02 (codex/sol)", "verdict": "인정", "text": "... D1_A_twin upper bound / D2_C pairing prior (2 fatal)" }
]`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "Local branch", ko: "로컬 브랜치 생성" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 3: Review and create branch", ko: "확인 3: 확인 및 로컬 브랜치 생성" },
        summary: {
          en: "Completion notice surfaced all 3 fatal findings and verdicts before the conclusion. After approval, the controller created the local branch (auto-push skipped because no push remote was configured; 20 calls, 61.8 min).",
          ko: "완료 알림 맨 앞에 치명 지적 3건과 인정 결과를 띄웠고, 승인 후 로컬 브랜치를 생성했습니다(push 원격 미지정으로 자동 push 생략, 20회 호출, 61.8분)."
        },
        rule: {
          en: "Fatal audit summaries appear above conclusions so caveats cannot be missed.",
          ko: "완료 알림에서 치명 감사 요약이 결론보다 먼저 보여 한계를 놓치지 않게 합니다."
        },
        code: `{
  "status": "PUSHING",
  "retries": ["claude/opus builder"],
  "calls": { "claude": 10, "agy": 7, "codex": 3 }
}`
      }
    ]
  },

  B: {
    track: "B",
    tag: { en: "Track B, optimization (real run)", ko: "트랙 B / 최적화 (실제 실행)" },
    question: {
      en: "Can we reduce median runtime of diffuse() on CSR matrices (n=20,000, avg_degree=12, 10 steps) while keeping max_abs_err <= 1e-12 vs the original float64 reference?",
      ko: "중대규모 CSR 행렬(n=20,000, 평균 차수 12, 10스텝)의 diffuse() 실행 시간을 줄이면서 기존 float64 기준 대비 최대 오차 1e-12 이하를 유지할 수 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "2 vendors", ko: "2사 조사" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "3 ranked", ko: "3건 순위" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "455.1 ms", ko: "455.1 ms" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "최적화" }, sub: { en: "B0 -> B4", ko: "B0 -> B4" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Confirm", ko: "직접비교" }, sub: { en: "6 rounds", ko: "6회 교대" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "1 fatal", ko: "치명 1건" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Gate 3", ko: "확인 3" }, sub: { en: "Branch", ko: "브랜치" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "ro", status: { en: "Spec fixed", ko: "계획서 확정" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "Draft optimization contract", ko: "최적화 계획서 작성" },
        summary: {
          en: "Fixes the accuracy guard (max_abs_err <= 1e-12, no NaN/Inf, tests/test_spmv.py pass), metric (median ms), min improvement (2.0%), 3 alternating bench rounds, and max 4 iterations.",
          ko: "정확도 통과 조건(max_abs_err <= 1e-12, 테스트 통과), 중앙값 시간(ms), 최소 개선폭 2.0%, 교대 측정 3회, 최대 반복 4회를 정합니다."
        },
        rule: {
          en: "Keeping float64 precision and banning result caching are locked into the contract from the start.",
          ko: "float64 정밀도 유지와 결과 캐싱 금지를 처음부터 계약으로 고정합니다."
        },
        code: `track: "B"
evaluation_contract:
  guard: "기존 순수 파이썬 float64 기준 출력 대비 최대 절대 오차 max_abs_err <= 1e-12, NaN/Inf 없음, tests/test_spmv.py 통과"
  metric: "중대규모 CSR 행렬(예: n=20000, avg_degree=12, steps=10)에 대한 diffuse 실행 중앙값 시간(ms)"
  direction: "lower_is_better"
budget: { max_iterations: 4, run_limits: {codex: 3}, bench_rounds: 3 }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "Isolated", ko: "격리 복제" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 1: Approve plan and clone repo", ko: "확인 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "Clones the baseline commit (cfa16a408) outside the project folder and prepares the isolated Python environment with numpy and scipy.",
          ko: "원본 기준 커밋(cfa16a408)을 바깥 폴더로 복제하고 numpy와 scipy가 포함된 실행 환경을 준비합니다."
        },
        rule: {
          en: "Discarded optimization attempts are reset cleanly to the last kept commit.",
          ko: "성능이 떨어지거나 조건에 못 미치는 시도는 직전 최고 커밋으로 깨끗이 되돌립니다."
        },
        code: `{
  "run_id": "2026-12-01_spmv_speedup",
  "base_commit": "cfa16a408...",
  "best_commit": "3b6ff5509..."
}`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "2 vendors", ko: "2사 조사 완료" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Two-vendor code and kernel survey", ko: "2개 벤더 코드 및 커널 조사" },
        summary: {
          en: "Claude scanned the repository and rules while Gemini surveyed CSR SpMV kernels (2 calls across 2 vendors, both read-only), noting CPU-only numpy/scipy constraints.",
          ko: "Claude가 저장소 규칙과 환경을, Gemini가 CSR SpMV 커널 기법을 각각 읽기 전용으로 조사했습니다(2벤더 2호출)."
        },
        rule: {
          en: "Survey models run read-only and cannot install packages or modify source files.",
          ko: "조사 단계는 읽기 전용으로 실행되어 패키지를 설치하거나 소스를 바꿀 수 없습니다."
        },
        code: `# repo_scan (claude/sonnet/medium)
- env.txt: Python 3.11.15, numpy==2.4.6, scipy==1.17.1, base commit cfa16a4.
- guard: 순수 파이썬 float64 기준 출력 대비 max_abs_err <= 1e-12, NaN/Inf 없음, tests/test_spmv.py 통과.
- spmv, diffuse의 시그니처와 float64 np.ndarray 반환을 유지한다.`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "3 ranked", ko: "3건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Debate and ordered candidate queue", ko: "비평 토론 및 순위별 후보 배정" },
        summary: {
          en: "Three candidates survived debate (D2_A zero-copy CSR kernel, D2_B NNZ-balanced multithreaded slicing, D1_C unscaled fused update); 3 flawed ideas were rejected.",
          ko: "토론을 거쳐 후보 3건(D2_A 무복사 CSR 커널, D2_B NNZ 균형 병렬 분할, D1_C 비스케일 갱신 합치기)이 순위대로 뽑혔고 3건은 기각되었습니다."
        },
        rule: {
          en: "Track B tries ranked candidates one per iteration before letting the worker explore further.",
          ko: "트랙 B는 선별된 후보를 유망한 순서대로 한 회차씩 먼저 시험한 뒤 추가 개선을 탐색합니다."
        },
        code: `"selected_candidates": [
  { "id": "D2_A", "title": "이산시간 상태공간 게이지 변환 기반 무복사 융합 csr_matvec 확산" },
  { "id": "D2_B", "title": "Zero-Copy indptr 뷰 슬라이싱과 NNZ-균형 이진 분할 멀티스레드 병렬 확산" },
  { "id": "D1_C", "title": "갱신식을 커널 출력에 합치기 (비스케일 CSR 기본 구현)" }
]`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "455.1 ms pilot", ko: "파일럿 455.1 ms" }, statusKind: "st-pass",
        file: "03_pilot/pilot_table.md",
        title: { en: "Benchmark harness and pilot smoke run", ko: "벤치마크 구축 및 파일럿 측정" },
        summary: {
          en: "Builder created 9 accuracy matrices, 1 separate warmup input, and 25 timing inputs (median 455.1 ms in pilot). A second model explained the harness in 03_pilot/scoring_explained.md (33 lines).",
          ko: "정확도 세트 9개, 별도 워밍업 1개, 속도 세트 25개를 구축해 파일럿에서 455.1 ms를 확인했습니다. 다른 모델이 채점 구성을 scoring_explained.md(33줄)로 정리했습니다."
        },
        rule: {
          en: "Reference float64 outputs are computed from the original pure-Python code and stored in hidden/.",
          ko: "기준 출력은 수정 전 순수 파이썬 코드로 미리 계산해 복제본 밖 hidden/에 둡니다."
        },
        code: `| case | 무엇인가 | status | guard_pass | primary_metric | wall_time_sec |
|---|---|---|---|---|---|
| current_code | 수정 전 코드 | ok | True | 455.1 | 18.05 |`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "84 files locked", ko: "84개 파일 잠금" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 2: Approve and lock benchmark", ko: "확인 2: 벤치마크 승인 및 잠금" },
        summary: {
          en: "Human approval locks run_bench.sh, metrics.py, and all 84 evaluation files read-only with SHA-256 hashes recorded in state.json.",
          ko: "승인하면 run_bench.sh, metrics.py 등 평가 파일 84개를 읽기 전용으로 잠그고 SHA-256 해시를 기록합니다."
        },
        rule: {
          en: "Only source code changes during Phase 4; the benchmark script stays frozen.",
          ko: "본 최적화 동안에는 소스 코드만 바꿀 수 있고 벤치마크 스크립트는 고정됩니다."
        },
        code: `"locks": {
  "repo/research_runs/2026-12-01_spmv_speedup/evaluation/metrics.py":
    "6ac608b48257e5bc884b9a08f8107bf35ed59f5f1e4a3cf91bab5f65e89ac137",
  "repo/research_runs/2026-12-01_spmv_speedup/evaluation/run_bench.sh":
    "3953cd9bf63e23b8369a16696338f0d4d10189e4a049eccd125df3bb4a5d75c4"
}`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "B0 -> B4", ko: "B0 -> B4 완료" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Alternating optimization loop", ko: "교대 측정 최적화 루프" },
        summary: {
          en: "Measured baseline B0 (466.794 ms), then kept B1 (2.678 ms, +99.42%), kept B2 (1.824 ms, +31.88%), discarded B3 (1.881 ms, -1.46% vs its paired baseline), and kept B4 (1.490 ms, +18.46%).",
          ko: "기준선 B0(466.794 ms) 뒤 B1(2.678 ms, +99.42%), B2(1.824 ms, +31.88%)를 채택하고 B3(1.881 ms, -1.46%)는 원복한 뒤 B4(1.490 ms, +18.46%)를 채택했습니다."
        },
        rule: {
          en: "Each iteration alternates candidate and best commits across 3 rounds to reduce order drift.",
          ko: "매 회차 후보 커밋과 직전 최고 커밋을 3라운드 번갈아 재 측정 순서 편향을 줄입니다."
        },
        code: `iter	commit	status	guard_pass	primary_metric	delta_pct
B0	baca61cea	keep	True	466.7937	None
B1	801c0f405	keep	True	2.6777	99.42
B2	ebaf4f19e	keep	True	1.8245	31.88
B3	-	discard	True	1.8812	-1.46
B4	3b6ff5509	keep	True	1.4903	18.46`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "99.669% faster", ko: "99.669% 단축" }, statusKind: "st-pass",
        file: "04_main/B_confirm.md",
        title: { en: "6-round direct confirmation", ko: "6회 교대 직접 확인" },
        summary: {
          en: "Controller checked out original (baca61cea) and final (3b6ff5509) commits alternately for 6 rounds with zero LLM calls: 462.456 ms -> 1.531 ms (99.669% faster, ~302x).",
          ko: "AI 호출 없이 원본 커밋(baca61cea)과 최종 커밋(3b6ff5509)을 6회 번갈아 직접 측정해 462.456 ms에서 1.531 ms(99.669% 단축, 약 302배)를 확인했습니다."
        },
        rule: {
          en: "Direct confirmation prevents noise accumulation across sequential keep steps.",
          ko: "누적 채택 과정에서 잡음이 쌓이는 착시를 막기 위해 원본과 최종 코드를 직접 다시 비교합니다."
        },
        code: `| 코드 | 커밋 | 중앙값 시간(ms) | 측정값 (6회) | guard |
| 수정 전 | baca61cea | 462.456 | [465.78, 461.86, 463.21, 456.88, 463.05, 458.35] | True |
| 최종   | 3b6ff5509 | 1.531   | [1.492, 1.596, 1.500, 1.544, 1.549, 1.518] | True |
개선 폭 (좋아진 쪽이 양수): 99.66893617574189%`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "1 fatal accepted", ko: "치명 1건 인정" }, statusKind: "st-fail",
        file: "05_audit/fatal.json",
        title: { en: "Rival audit catches overflow edge case", ko: "타사 감사 오버플로 결함 적발" },
        summary: {
          en: "Codex caught a float64 overflow in (1-alpha)/alpha at tiny positive alpha missed by the test suite; the writer accepted it and scoped the guarantee. Checker logged 1 unapplied citation patch (0 applied).",
          ko: "Codex가 테스트가 놓친 극소 alpha에서의 (1-alpha)/alpha 오버플로를 잡아냈고 작성 모델이 이를 인정해 보장 범위를 좁혔습니다. 검토기는 미적용 수정안 1건을 로그에 남겼습니다."
        },
        rule: {
          en: "Code-level audits catch boundary bugs that fixed benchmark inputs miss.",
          ko: "고정 벤치마크 입력이 놓친 경계 조건 버그를 사후 코드 감사로 보완합니다."
        },
        code: `// 05_audit/fatal.json
"who": "auditor_02 (codex/sol)", "verdict": "인정",
"text": "src/spmv.py:49-68의 (1 - alpha) / alpha는 유효한 극소 양의 감쇠율에서 오버플로한다."
// 06_report.md (검토 기록):
검토: agy/neon. 수치와 결론을 결과 파일과 대조해 고친 곳 0개.
- 보고서에서 원문을 찾지 못해 고치지 않은 지적: "계획서의 기각 조건은..."`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "Local branch", ko: "로컬 브랜치 생성" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 3: Review and create branch", ko: "확인 3: 검토 및 로컬 브랜치 생성" },
        summary: {
          en: "After approval, the controller created the local branch autoresearch/2026-12-01_spmv_speedup without touching main and skipped auto-push because no push remote was configured (17 calls, 31.2 min).",
          ko: "승인 후 원본 main을 건드리지 않고 로컬 브랜치만 생성했습니다(push 원격 미지정으로 자동 push 생략, 17회 호출, 31.2분)."
        },
        rule: {
          en: "You inspect the diff on the new branch and decide whether to merge or publish.",
          ko: "새 브랜치의 diff를 먼저 확인한 뒤 필요할 때만 병합하거나 게시합니다."
        },
        code: `{
  "status": "PUSHING",
  "base_commit": "cfa16a408...",
  "best_commit": "3b6ff5509...",
  "calls": { "claude": 9, "agy": 6, "codex": 2 }
}`
      }
    ]
  },

  C: {
    track: "C",
    tag: { en: "Track C, theorem (real run)", ko: "트랙 C / 정리 증명 (실제 실행)" },
    question: {
      en: "For an n x n SPD matrix A with eigenvalues in [m, M], mean mu, and variance v, prove a tight non-asymptotic upper bound on the log-det Jensen gap G(A) = log(mu) - (1/n) log det(A).",
      ko: "고유값이 [m, M]에 있고 평균 mu와 분산 v를 아는 n x n 양정치 대칭행렬 A의 로그행렬식 젠센 격차 G(A)에 대해 엄밀한 비점근 상계를 증명할 수 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Lit + API", ko: "교차 조사" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "Known->var", ko: "기증명 분기" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "3 ranked", ko: "3건 선별" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "No pilot", ko: "파일럿 생략" }, sub: { en: "Track C", ko: "트랙 C" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Prove/ref", ko: "증명/반박" }, sub: { en: "2 rounds", ko: "2라운드" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 3", ko: "확인 3" }, sub: { en: "Tightness", ko: "이견 확인" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "Audit+chk", ko: "감사/검토" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Gate 4", ko: "확인 4" }, sub: { en: "Branch", ko: "브랜치" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "ro", status: { en: "Spec fixed", ko: "계획서 확정" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "Draft theorem proof spec", ko: "정리 증명 계획서 작성" },
        summary: {
          en: "Requires 0 numerical counterexamples across 4 probe categories, bound tightness as n doubles, up to 2 refutation rounds, prover claude/opus/high, refuter codex/sol/high, and a 4-call limit on Codex.",
          ko: "4범주 수치 반례 0건, 차원 배증 시 상한 정밀도 검사, 최대 2라운드, 증명 claude/opus/high, 반박 codex/sol/high, Codex 호출 상한 4회를 정합니다."
        },
        rule: {
          en: "Startup enforces different vendors for prover and refuter.",
          ko: "시작 시 증명 모델과 반박 모델을 반드시 서로 다른 회사로 분리합니다."
        },
        code: `track: "C"
language: "ko"
budget: { max_debate_rounds: 2, run_limits: {codex: 4} }
stages:
  phase4_track_c:
    prover:  {provider: claude, model: opus, effort: high}
    refuter: {provider: codex,  model: sol,  effort: high}`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "Isolated", ko: "격리 복제" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 1: Approve plan and clone repo", ko: "확인 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "Creates an isolated clone and CPU numpy/scipy environment for the counterexample hunter scripts.",
          ko: "반례 탐색 스크립트가 돌 격리 복제본과 CPU용 numpy/scipy 실행 환경을 준비합니다."
        },
        rule: {
          en: "Original repository files remain unchanged throughout proof and refutation rounds.",
          ko: "증명과 반박 라운드 내내 원본 저장소는 건드리지 않습니다."
        },
        code: `{
  "run_id": "2026-12-01_logdet_gap_bound",
  "base_commit": "9e631b1e7...",
  "done": ["workspace", "recon", "known_C", "ideation", "track_C", "audit"]
}`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "Already proven", ko: "이미 증명됨 판정" }, statusKind: "st-warn",
        file: "01_recon.md",
        title: { en: "Three-vendor literature survey", ko: "3사 교차 문헌 조사" },
        summary: {
          en: "Found that the continuous trace and variance bounds (B_mu, B_v) were already proven by Lah-Ribaric (1973), Bai-Golub (1997), and Sao (2026), while the finite-n integer-multiplicity regime on [m, M] remained open.",
          ko: "연속 상계 B_mu와 B_v는 Bai-Golub(1997) 등에서 이미 증명되었고, 구간 [m, M]의 유한 차원 n 정수 중복도 영역이 열린 문제임을 밝혀냈습니다."
        },
        rule: {
          en: "Track C checks known literature before proving so it does not re-prove an existing theorem.",
          ko: "이미 증명된 정리를 새 결과처럼 다시 증명하지 않도록 문헌 판정 절을 먼저 확인합니다."
        },
        code: `## 계획서의 정리는 이미 알려져 있는가

**이미 증명됨**

계획서의 1차 모멘트 상계 B_mu는 Lah-Ribaric(1973)에서,
2차 모멘트 상계 B_v는 Bai와 Golub(1997, 정리 2) 등에서 이미 증명되었다.`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "Known -> variant", ko: "변형 진행 승인" }, statusKind: "st-gate",
        file: "01_recon.md",
        title: { en: "Gate 2: Known-theorem checkpoint", ko: "확인 2: 기존 정리 확인 및 변형 분기" },
        summary: {
          en: "Because 01_recon.md ruled 'already proven', the controller paused at the known-theorem checkpoint for a human decision. Approving pivoted the run to the open finite-n [m, M] variant.",
          ko: "01_recon.md가 '이미 증명됨'으로 판정해 제어기가 기존 정리 확인 단계에서 멈췄습니다. 승인 후 열린 유한 차원 n [m, M] 변형으로 방향을 좁혀 진행했습니다."
        },
        rule: {
          en: "Stopping here saves compute; continuing passes the open variant scope directly into Phase 2.",
          ko: "여기서 멈추면 불필요한 비용을 아끼고, 계속하면 열린 변형 조건이 2단계 토론으로 전달됩니다."
        },
        code: `// 01_recon.md (70행, 열린 문제):
구간 [m, M] 제약 + 유한 차원 n 균등 가중치(1/n)에서의 정확한 최댓값과 양자화 격차
(np not in Z 이면서 mu - sqrt((n-1)v) < m)`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "3 selected", ko: "3건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Debate and theorem direction selection", ko: "증명 방향 토론 및 3건 선별" },
        summary: {
          en: "Selected 3 ranked theorem candidates (D2_A exact finite-n two-sided quantization bounds, D2_C rank-r outlier Hermite dual, D2_B antipodal symmetry bound) against 5 known bounds; 4 candidates were dropped.",
          ko: "기존 상계 5종을 기준으로 후보 3건(D2_A 유한 n 정밀 양자화 양측 경계, D2_C 랭크-r 이상치 분리, D2_B 대척 대칭 정교화)을 선별했고 4건은 탈락했습니다."
        },
        rule: {
          en: "Debating proof strategies before writing formulas avoids known dead ends and duplicate claims.",
          ko: "수식 전개 전에 증명 전략을 토론해 중복되거나 허약한 정리를 미리 걸러냅니다."
        },
        code: `"selected_candidates": [
  { "id": "D2_A", "title": "구간 [m, M] 제약 하 유한 차원 n 2차 모멘트 정밀 양자화 양측 경계 및 O(1/n) 양자화 격차 정리" },
  { "id": "D2_C", "title": "랭크-r 특이 이상치 분리를 통한 구간 이동 Hermite 쌍대 2차 모멘트 상계 정리" },
  { "id": "D2_B", "title": "대척 고유값 쌍 분산 분해와 유한 차원 n 스펙트럼 대칭 2차 모멘트 정교화 정리" }
]`
      },
      {
        id: "Phase 3", perm: "ctrl", status: { en: "Skipped (Track C)", ko: "생략 (트랙 C)" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "No scoring pilot needed", ko: "채점 파일럿 생략" },
        summary: {
          en: "Track C skips the data-scoring pilot and moves straight into adversarial proof and numerical counterexample rounds.",
          ko: "트랙 C는 데이터 채점 파일럿을 건너뛰고 바로 증명 대 반박 및 수치 반례 탐색 라운드로 들어갑니다."
        },
        rule: {
          en: "Proof soundness and numerical counterexample hunting replace dataset scoring.",
          ko: "데이터 채점 대신 논리 반박과 4범주 수치 반례 탐색이 검증 역할을 맡습니다."
        },
        code: `falsification:
  pilot_check: "Track C replaces the scoring pilot with the Phase 4 four-category numerical counterexample hunter and bound tightness check"`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "R1 flaw -> R2 sound", ko: "1차 허점 -> 2차 통과" }, statusKind: "st-pass",
        file: "04_main/round_2_verdict.json",
        title: { en: "2-round proof and 4-category counterexample hunt", ko: "2라운드 증명 및 4범주 반례 탐색" },
        summary: {
          en: "Round 1 ran 833 probes (112/308/322/91) with 0 counterexamples but caught 2 logic flaws (m -> 0 divergence and replication scaling). Round 2 proved both properties and passed formal proof validity across 266 probes (42/119/42/63).",
          ko: "1차에서 833건(112/308/322/91) 반례 0건과 논리 허점 2건을 잡아냈습니다. 2차에서 두 성질을 보강해 266건(42/119/42/63) 반례 0건과 논리 건전성 검증을 통과했습니다."
        },
        rule: {
          en: "The controller executes the refuter's counterexample script itself and checks all 4 required probe categories.",
          ko: "제어기가 반박 모델의 탐색 스크립트를 직접 실행하고 4개 범주 누락 여부를 확인합니다."
        },
        code: `// round_1_verdict.json: tested_cases=833 (112/308/322/91), logic_sound=false (2 fatal_flaws)
// round_2_verdict.json:
{
  "tested_cases": 266, "counterexamples_found": 0,
  "tightness_ok": false,
  "by_category": { "extreme": 42, "singular": 119, "equality": 42, "typical": 63 },
  "logic_sound": true, "scope_realistic": true, "non_trivial": true, "fatal_flaws": []
}`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "Tightness check", ko: "이견 확인 통과" }, statusKind: "st-gate",
        file: "04_main/round_2_verdict.json",
        title: { en: "Gate 3: Secondary-check disagreement gate", ko: "확인 3: 보조 검사 이견 확인" },
        summary: {
          en: "Because proof validity and 0 counterexamples passed while the automated bound-tightness check failed (B_n/G rises smoothly toward B_v/G = 1.1686 under replication), the controller paused for human approval to advance to audit.",
          ko: "논리 건전성과 반례 0건은 통과했지만 복제 배증 시 비율이 B_v/G=1.1686으로 수렴하며 미세 증가해 자동 상한 정밀도 검사가 미통과로 떴습니다. 사람 확인 후 감사로 넘겼습니다."
        },
        rule: {
          en: "When core proof checks pass but secondary flags fail, a human chooses whether to audit or discard.",
          ko: "핵심 논리와 반례 검사는 통과했으나 보조 항목에 이견이 남으면 사람이 진행 여부를 결정합니다."
        },
        code: `// 06_report.md (replicated (1,2,3,4)):
n =  8: B_n = 0.137791, B_n / G = 1.1315
n = 16: B_n = 0.138767, B_n / G = 1.1395
n = 32: B_n = 0.140377, B_n / G = 1.1527
n = 64: B_n = 0.141749, B_n / G = 1.1640 (bounded by B_v / G = 1.1686)`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 fatal, 5 fixes", ko: "치명 0건, 5곳 교정" }, statusKind: "st-pass",
        file: "06_report.md",
        title: { en: "Audit (call-limit fallback) and report check", ko: "감사 (호출 상한 폴백) 및 보고서 대조" },
        summary: {
          en: "Auditor 2 hit the spec call limit (Codex 4 calls) and fell back to Gemini (logged in state.json). Both audits found 0 fatal flaws and flagged the bound-tightness check as major; checker applied 5 fixes.",
          ko: "감사 2가 계획서 호출 상한(Codex 4회)에 걸려 Gemini로 대체 실행되었습니다(state.json 기록). 두 감사 모두 치명 0건과 상한 정밀도 중대 지적을 냈고 검토기가 5곳을 교정했습니다."
        },
        rule: {
          en: "Call limits and fallback transitions are persisted in state.json for post-run inspection.",
          ko: "호출 상한과 대체 모델 전환 이력은 state.json에 남아 사후에 확인할 수 있습니다."
        },
        code: `// state.json:
"exhausted": [], "calls": { "claude": 7, "agy": 7, "codex": 4 },
"fallbacks": ["codex/sol -> agy/neon"]
// 06_report.md (Report Verification Log):
Checker: agy/neon. Cross-checked numbers and conclusions against raw files (5 fix(es) applied).`
      },
      {
        id: "Gate 4", perm: "gate", status: { en: "Local branch", ko: "로컬 브랜치 생성" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 4: Review and create branch", ko: "확인 4: 검토 및 로컬 브랜치 생성" },
        summary: {
          en: "After report review, the controller created the local branch autoresearch/2026-12-01_logdet_gap_bound and skipped auto-push because no push remote was configured (18 calls, 58.2 min compute).",
          ko: "보고서 확인 후 로컬 브랜치를 생성했고 push 원격을 지정하지 않아 자동 push는 건너뛰었습니다(18회 호출, 계산 58.2분)."
        },
        rule: {
          en: "Human wait time at checkpoints is tracked separately from compute elapsed time.",
          ko: "확인 단계에서 사람을 기다린 시간은 계산 소요 시간과 분리해 기록합니다."
        },
        code: `{
  "status": "PUSHING",
  "base_commit": "9e631b1e7...",
  "calls": { "claude": 7, "agy": 7, "codex": 4 }
}`
      }
    ]
  },

  D: {
    track: "D",
    tag: { en: "Track D, reproduction (real run)", ko: "트랙 D / 논문 재현 (실제 실행)" },
    question: {
      en: "Reproduce all 8 empirical claims (C1 to C8) from Section 6.1 and Figure 1 of Hutch++ (Meyer et al., 2021; arXiv:2010.09649) at d=5000 across power-law spectra c in {2, 1.5, 1, 0.5}.",
      ko: "Hutch++ 논문(Meyer et al., 2021; arXiv:2010.09649) 6.1절과 그림 1의 합성 행렬(d=5000, c=2, 1.5, 1, 0.5) 주장 8개(C1~C8)를 재현할 수 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "Local PDF", ko: "로컬 PDF" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Claims", ko: "주장 추출" }, sub: { en: "2-model", ko: "교차 독해" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "C1..C8", ko: "주장 선택" }, gate: true, vendors: ["human"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "8 claims", ko: "8주장 점검" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 3", ko: "확인 3" }, sub: { en: "SHA lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Repro", ko: "재현 실행" }, sub: { en: "D1 -> D3", ko: "3회차" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Authors", ko: "저자 질문" }, sub: { en: "C5 note", ko: "C5 질문" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "2 fatal", ko: "치명 2건" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Gate 4", ko: "확인 4" }, sub: { en: "Branch", ko: "브랜치" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "ro", status: { en: "Local PDF", ko: "로컬 PDF 지정" }, statusKind: "st-pass",
        file: "00_spec.md",
        title: { en: "Draft reproduction spec", ko: "논문 재현 계획서 작성" },
        summary: {
          en: "Points to the local paper PDF inside the project folder and configures 3 seeds, up to 3 iterations, and per-claim trend and scale evaluation.",
          ko: "프로젝트 폴더 안의 로컬 논문 PDF를 지정하고 시드 3개, 최대 3회 반복, 주장별 경향과 크기 수준 판정을 설정합니다."
        },
        rule: {
          en: "Track D never scrapes papers from the web; the user places the local PDF in the project directory.",
          ko: "트랙 D는 웹에서 논문을 수집하지 않으며 사용자가 직접 넣은 로컬 PDF만 읽습니다."
        },
        code: `track: "D"
language: "ko"
evaluation_contract:
  guard: "Relative errors for all claims are finite float64 values evaluated under the same matrix-vector query budget (m)"
  metric: "Per-claim trend match (trend_ok) and order-of-magnitude scale match (scale_ok)"
budget: { max_iterations: 3, run_limits: {codex: 3}, seeds: 3, seed_parallel: auto }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "Isolated", ko: "격리 복제" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 1: Approve plan and clone repo", ko: "확인 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "Clones the repository outside the project tree, checks the local PDF path, and runs a read-only repository scan.",
          ko: "프로젝트 밖에 복제본을 만들고 로컬 PDF 경로를 확인한 뒤 읽기 전용 저장소 점검을 수행합니다."
        },
        rule: {
          en: "Original repository files stay untouched throughout reproduction.",
          ko: "재현 실험 내내 원본 저장소는 건드리지 않습니다."
        },
        code: `{
  "run_id": "2026-12-01_hutchpp_repro",
  "base_commit": "2226f5bc6...",
  "best_commit": "13fbbed72..."
}`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "8 claims", ko: "주장 8건 추출" }, statusKind: "st-pass",
        file: "01_claims_selected.json",
        title: { en: "Two-vendor paper claim extraction", ko: "2사 교차 논문 주장 추출" },
        summary: {
          en: "Extracted text via pdftotext (stored in 01_paper/paper.txt during this run and removed before public sharing; newer controller versions store it in git-excluded .ar_refs/paper/). Claude extracted 8 claims and Gemini cross-checked every field.",
          ko: "pdftotext로 본문을 추출한 뒤(당시 01_paper/paper.txt에 저장 후 공개 시 제거, 이후 버전은 git 제외 경로로 변경) Claude가 주장 8건을 뽑고 Gemini가 교차 확인했습니다."
        },
        rule: {
          en: "Startup enforces different vendors for the paper reader and cross-reader.",
          ko: "시작 시 논문 독해 모델과 교차 독해 모델을 서로 다른 회사로 분리합니다."
        },
        code: `{
  "id": "C1", "where": "6.1절 본문, 11쪽",
  "paper_value": "c=2: 0.63, c=0.5: 0.02",
  "missing": []
}
{
  "id": "C2", "where": "그림 1(a), 12쪽 (c=2, 빠른 감쇠)",
  "missing": ["m 격자(점 개수와 간격)", "m이 3이나 4로 나누어떨어지지 않을 때 열 수 반올림 규칙", ...]
}`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "All 8 selected", ko: "8건 모두 선택" }, statusKind: "st-gate",
        file: "01_claims_selected.json",
        title: { en: "Gate 2: Choose claims to reproduce", ko: "확인 2: 재현할 주장 선택" },
        summary: {
          en: "You review the extracted claims (C1..C8) and missing paper details in tmux, then press Enter to reproduce all 8 or pick a subset.",
          ko: "추출된 8개 주장과 논문에 빠진 세부 설정을 확인한 뒤 Enter로 전부 재현하거나 일부 주장만 고릅니다."
        },
        rule: {
          en: "Unselected claims are dropped before building metrics.py to save compute.",
          ko: "선택하지 않은 주장은 채점 코드 작성 전에 제외해 계산 비용을 줄입니다."
        },
        code: `C1: d=5000 거듭제곱 스펙트럼 ‖A‖_F/tr(A) (c=2: 0.63, c=0.5: 0.02)
C2..C5: 그림 1(a)-(d) c=2, 1.5, 1, 0.5 상대오차 순서와 격차
C6..C8: 로그-로그 기울기, Hutch++ < NA-Hutch++, c에 따른 이득 증가`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "Pilot pass (resumed)", ko: "파일럿 통과 (재개)" }, statusKind: "st-pass",
        file: "03_pilot/pilot_table.md",
        title: { en: "Pre-registered claim scorer and pilot", ko: "사전 판정 채점기 구축 및 파일럿" },
        summary: {
          en: "First pilot stopped cleanly with 0/8 guard passes due to a claim-path mismatch; after fixing the path bug and resuming, all 8 claims passed pilot guard and the explainer summarized metrics.py in 13 lines.",
          ko: "첫 파일럿은 경로 불일치로 0건 통과 후 안전 중단되었고, 경로 버그를 고쳐 재개한 뒤 8개 주장 모두 guard를 통과했습니다(채점 요약 13줄)."
        },
        rule: {
          en: "Trend and scale thresholds in metrics.py are locked before seeing full reproduction results.",
          ko: "경향과 크기 판정 기준은 전체 재현 결과를 보기 전에 미리 코드로 고정합니다."
        },
        code: `| case | status | guard_pass | primary_metric | wall_time_sec |
| C1 | ok | True | 0.6328 | 12.39 |
| C2 | ok | True | 2.828e-06 | 12.39 |
| C5 | ok | True | 0.3289 | 12.39 |
| C8 | ok | True | 8657 | 12.39 |`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "4 files locked", ko: "4개 파일 잠금" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 3: Approve and lock claim criteria", ko: "확인 3: 판정 기준 승인 및 잠금" },
        summary: {
          en: "Approving the pilot table and scoring summary locks the 4 evaluation files read-only and saves their SHA-256 hashes in state.json.",
          ko: "파일럿 표와 채점 요약을 승인하면 평가 파일 4개를 읽기 전용으로 잠그고 SHA-256 해시를 기록합니다."
        },
        rule: {
          en: "Locked criteria prevent moving the goalposts during reproduction retries.",
          ko: "판정 기준이 잠겨 있으므로 재현을 다시 시도할 때 기준을 임의로 늦출 수 없습니다."
        },
        code: `"locks": {
  "repo/research_runs/2026-12-01_hutchpp_repro/evaluation/metrics.py":
    "0ab9a4f328065e77f3c301ea6942b2b85e2e863030fef6a8e33f86b16e691a44",
  "repo/research_runs/2026-12-01_hutchpp_repro/evaluation/test_gate.py":
    "97d99af605338dbd6339a7c3e1a374b353bf153e8b137cda38657bebfcb9ddd0"
}`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "3 iters (D1-D3)", ko: "3회차 실행" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Multi-seed reproduction loop", ko: "다중 시드 재현 반복" },
        summary: {
          en: "D1 ran all 8 claims at d=5000 (30 trials, reproducing C1, C2, C6, C8); D2 scaled C3, C4, C5, C7 to full 200 trials; D3 re-checked C5 at 200 trials across 3 seeds.",
          ko: "D1에서 8개 주장을 d=5000(30회)으로 돌려 C1, C2, C6, C8을 재현했고, D2에서 C3, C4, C5, C7을 200회로 올린 뒤 D3에서 C5를 다시 검증했습니다."
        },
        rule: {
          en: "Every seed must match both trend and order-of-magnitude scale for a claim to count as reproduced.",
          ko: "3개 시드 모두에서 경향과 크기 수준이 일치해야 재현됨으로 판정합니다."
        },
        code: `iter	commit	status	guard_pass	primary_metric	spread
D1:C1	1593bdc69	keep	True	0.632532	1.48e-16
D1:C2	1593bdc69	keep	True	4.6709e-06	6.31e-07
D2:C3	b94223ea3	keep	True	5.5649e-05	1.86e-06
D3:C5	13fbbed72	keep	True	0.766920	0.033753`
      },
      {
        id: "Phase 4.5", perm: "ro", status: { en: "7/8 reproduced", ko: "8개 중 7개 재현" }, statusKind: "st-warn",
        file: "04_main/questions_for_authors.md",
        title: { en: "Claim verdicts and author questions", ko: "주장 판정 및 저자 질문 정리" },
        summary: {
          en: "Controller tallied 7/8 reproduced and 1 not reproduced (C5: scale matched at 0.767 vs ~0.79, but seed 1 hit NA/H = 3.13x and 3.44x vs the 3x rule). Claude (reporter model) then drafted targeted questions for the paper authors.",
          ko: "제어기가 8개 중 7개 재현, C5 미재현(시드 1에서 NA/H 3.13배, 3.44배)을 집계했고, 보고 모델(Claude)이 논문 저자에게 물을 핵심 질문을 정리했습니다."
        },
        rule: {
          en: "Unreproduced claims produce concrete setup questions rather than silent parameter tuning.",
          ko: "재현되지 않은 주장은 값을 억지로 맞추지 않고 누락 설정에 대한 저자 질문으로 남깁니다."
        },
        code: `**C5 (그림 1(d), c=0.5): 재현 안 됨**
- 저자에게 물을 것: (1) 그림 1에 쓴 m 값은 정확히 무엇이며, m=10처럼 4로 나누어떨어지지 않을 때 NA-Hutch++의 S, R, G 열 수는 몇 개씩이었습니까?
  (2) 그림 1(d)에서 가장 작은 m의 NA-Hutch++ 중앙 상대오차 값은 얼마였습니까?`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "2 fatal, 2 fixes", ko: "치명 2건, 2건 교정" }, statusKind: "st-fail",
        file: "05_audit/fatal.json",
        title: { en: "Audit catches endpoint-only blind spots", ko: "감사에서 끝점 편향 2건 적발" },
        summary: {
          en: "Codex caught 2 mid-budget reversals missed by endpoint-only metrics.py checks (C4 at m=24 across all 3 seeds; C8 at m=48 on seed 2). The writer accepted both and narrowed conclusions; Gemini's checker applied 2 fixes.",
          ko: "Codex가 끝점 검사만 통과해 놓친 중간 역전 2건(C4 m=24, C8 m=48)을 적발했고 작성 모델이 이를 수용해 결론 범위를 좁혔습니다. 검토기가 2건을 추가 교정했습니다."
        },
        rule: {
          en: "Track D adds a 10th audit check inspecting metrics.py criteria looseness and setting fidelity.",
          ko: "트랙 D에는 채점 기준의 느슨함과 논문 설정 충실도를 따지는 10번째 감사 항목이 추가됩니다."
        },
        code: `// 05_audit/fatal.json:
"who": "auditor_02 (codex/sol)", "verdict": "인정",
"text": "C4: evaluation/metrics.py:50-53은 끝점만 검사하며 ... m=24의 NA-Hutch++ 오차가 Hutchinson보다 커 선별 경향에 반한다."
// 06_report.md (Report Verification Log):
Checker: agy/neon. Cross-checked numbers and conclusions against raw files (2 fix(es) applied).`
      },
      {
        id: "Gate 4", perm: "gate", status: { en: "Local branch", ko: "로컬 브랜치 생성" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Gate 4: Review and create branch", ko: "확인 4: 검토 및 로컬 브랜치 생성" },
        summary: {
          en: "After approving the report and author questions, the controller created the local branch autoresearch/2026-12-01_hutchpp_repro and skipped auto-push because no push remote was configured (14 calls, 75.3 min compute).",
          ko: "보고서와 저자 질문을 확인한 뒤 로컬 브랜치를 생성했고 push 원격을 지정하지 않아 자동 push는 생략했습니다(14회 호출, 계산 75.3분)."
        },
        rule: {
          en: "Copyrighted paper PDFs and extracted text are excluded from public demo branches.",
          ko: "저작권이 있는 논문 PDF와 추출 전문은 공개 데모 브랜치에서 제외됩니다."
        },
        code: `{
  "status": "PUSHING",
  "base_commit": "2226f5bc6...",
  "best_commit": "13fbbed72...",
  "calls": { "claude": 9, "agy": 4, "codex": 1 }
}`
      }
    ]
  }
};

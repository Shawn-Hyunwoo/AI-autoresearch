/* Technically accurate, bilingual scenario definitions for the 10-step Workflow Demo.
   Each track matches actual run_research.py phase ordering and file schemas. */

window.AR_SCENARIOS = {
  A_mc: {
    track: "A",
    tag: { en: "TRACK A / GENERAL EXAMPLE", ko: "트랙 A / 일반 예시" },
    question: {
      en: "In high-dimensional smooth and oscillatory integrals, across which regimes does variance-reduced Monte Carlo outperform standard MC and Sobol QMC?",
      ko: "고차원 매끄러운 적분과 진동 적분에서 분산 감소 몬테카를로가 기본 추정량 및 Sobol 준몬테카를로보다 유리한 구간과 불리한 구간은 어디인가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Lit + DOI", ko: "교차 조사" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "1:1 Critic", ko: "1:1 비평" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Harness", ko: "채점 구축" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA Lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "본 실험" }, sub: { en: "Multi-Seed", ko: "다중 시드" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Final", ko: "최종시험" }, sub: { en: "Unseen Set", ko: "미사용 세트" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "10 Checks", ko: "10항목" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Output", ko: "반영" }, sub: { en: "Gate 3 Push", ko: "확인 3" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "gate", status: { en: "DRAFTED", ko: "초안 작성" }, statusKind: "st-gate",
        file: "00_spec.md",
        title: { en: "Interactive Research Plan", ko: "대화형 연구 계획서 확정" },
        summary: {
          en: "Defines the research question, evaluation contract (guard and RMSE metric), seed count, and stage-by-stage CLI assignments. Regimes and data splits are left to the pilot builder.",
          ko: "연구 질문, 평가 기준(통과 조건과 RMSE 지표), 시드 수, 단계별 모델 배정을 계획서 하나에 정리합니다. 세부 입력 구간과 데이터 분할은 파일럿 단계에서 정합니다."
        },
        rule: {
          en: "Before cloning, the controller validates CLI availability, model aliases, and cross-vendor separation for auditors and report checkers.",
          ko: "복제본을 만들기 전에 CLI 설치 여부, 모델 설정, 감사와 보고서 검토의 타사 모델 분리 규칙을 먼저 검증합니다."
        },
        code: `track: A
language: "en"
evaluation_contract:
  guard: "finite float64 within n_samples budget"
  metric: "RMSE vs exact integral (lower_is_better)"
budget: { max_iterations: 10, seeds: 5, seed_parallel: auto }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "APPROVED", ko: "승인 완료" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Checkpoint 1: Isolated Workspace", ko: "확인 단계 1: 격리 작업 공간 준비" },
        summary: {
          en: "Once you approve the spec and start the run in tmux, the controller clones your repository outside the project tree, strips remotes, and creates a per-run Python venv.",
          ko: "계획서를 확정하고 tmux에서 실행하면 프로젝트 바깥 폴더에 원격 연결을 끊은 복제본과 실행 전용 가상환경을 자동으로 구성합니다."
        },
        rule: {
          en: "Original branches are untouched, and progress plus call counters persist in state.json outside the clone for safe --resume.",
          ko: "원본 브랜치는 건드리지 않으며 진행 상태와 호출 횟수는 복제본 바깥 state.json에 남아 끊겨도 이어서 실행할 수 있습니다."
        },
        code: `[workspace] cloned main -> ~/autoresearch_runs/mc/2026-12-01_mc/repo
[workspace] origin remote removed (branch: autoresearch/2026-12-01_mc)
[workspace] env.txt recorded (python, commit, packages)`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "DOIs VERIFIED", ko: "인용 검증 완료" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Literature Survey & Citation Check", ko: "문헌 교차 조사 및 인용 실존 조회" },
        summary: {
          en: "Configured search vendors (up to 3) survey variance-reduction baselines independently in read-only mode. The controller checks every cited arXiv ID and DOI via live API lookups before synthesis.",
          ko: "배정한 벤더(최대 3곳)가 읽기 전용으로 분산 감소 문헌을 따로 조사합니다. 제어기가 arXiv, Crossref, DataCite API로 인용 번호를 직접 대조해 허위 인용을 걸러낸 뒤 합칩니다."
        },
        rule: {
          en: "Extracts SoTA Baselines, Known Approaches, and Methodological Pitfalls so later stages avoid weak or already-criticized setups.",
          ko: "최신 기준선, 이미 널리 알려진 접근법, 선행 연구의 방법론적 함정을 정리해 뒤 단계가 뻔한 함정을 밟지 않게 합니다."
        },
        code: `| Citation                  | Found By | API Lookup (Crossref / arXiv)         |
|---------------------------|----------|---------------------------------------|
| 10.1017/S0305004100031455 | 3/3      | OK - Hammersley & Morton (1956)       |
| 10.1007/978-0-387-21617-1 | 3/3      | OK - Glasserman MC Methods            |
| arXiv:2401.99999 (demo)   | 1/3      | DROPPED - 404 Not Found               |`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "2 SELECTED", ko: "2건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Cross-Vendor 1:1 Debate & Selection", ko: "타사 모델 1:1 토론 및 후보 선별" },
        summary: {
          en: "Lens-differentiated proposers debate critics across persistent sessions (default up to 2 rounds). Survivors carry explicit falsification rules and counter-controls.",
          ko: "서로 다른 관점을 맡은 제안 모델이 비평 모델과 기본 2회차 세션을 이어 1:1로 토론합니다. 살아남은 후보에는 실패 판정 조건과 반증용 대조 실험을 함께 적습니다."
        },
        rule: {
          en: "Reads past discarded ideas from lessons.md so runs do not repeat dead ends; halts cleanly if zero candidates pass.",
          ko: "같은 프로젝트의 이전 실패 기록(lessons.md)을 먼저 읽고 토론하며 통과 후보가 0개면 즉시 멈춥니다."
        },
        code: `{
  "selected_candidates": [{
    "id": "D1_A",
    "title": "Block-antithetic + linear control variate",
    "kill_if": "RMSE >= Sobol QMC across all d>=16 regimes"
  }]
}`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "PILOT PASS", ko: "파일럿 통과" }, statusKind: "st-pass",
        file: "evaluation/metrics.py",
        title: { en: "Scoring Harness & Plain-Language Audit", ko: "채점 코드 구축 및 쉬운 요약" },
        summary: {
          en: "Builds the evaluation harness and stores analytic ground truths plus unseen final test sets outside the clone in hidden/. Another model summarizes what the real scoring code does in under 20 lines.",
          ko: "채점 코드를 만들고 검증용과 최종 시험용 정답은 복제본 밖 hidden/ 폴더에 분리 저장합니다. 다른 회사 모델이 실제 채점 코드의 동작을 20줄 이내의 쉬운 말로 요약해 줍니다."
        },
        rule: {
          en: "Self-checks verify that valid outputs pass, intentionally corrupted outputs are rejected, and a baseline reproduces before human review.",
          ko: "정상 출력 통과, 고의 불량 출력 기각, 기준선 재현을 모두 통과해야 사람 확인 단계로 넘어갑니다."
        },
        code: `[prepare.py] wrote evaluation/inputs/{d4_smooth,d16_mixed,d64_osc}/
[prepare.py] wrote hidden/final/inputs/ (outside clone)
[test_gate]  valid=PASS  corrupted=REJECT  baseline=PASS
[explainer]  3-section plain-language summary (<=20 lines) ready`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "SHA-256 LOCKED", ko: "해시 잠금 완료" }, statusKind: "st-gate",
        file: "lock.json",
        title: { en: "Checkpoint 2: Approve & Lock Scoring", ko: "확인 단계 2: 채점 방식 승인 및 잠금" },
        summary: {
          en: "Inspect the pilot table and plain-language scoring summary in tmux or Slack. Press Enter or y to lock evaluation files read-only and record SHA-256 hashes, or type a question or revision.",
          ko: "tmux와 Slack에서 파일럿 표와 채점 요약을 확인합니다. Enter나 y로 승인하면 채점 파일을 읽기 전용으로 잠그고 SHA-256 해시를 기록하며, 문장을 입력하면 질문에 답하거나 코드를 수정합니다."
        },
        rule: {
          en: "The controller verifies every locked SHA-256 digest before every score and before the final report, halting on any mismatch.",
          ko: "매 채점과 보고서 작성 직전에 잠긴 파일의 해시를 대조해 한 글자라도 바뀌면 실행을 즉시 중단합니다."
        },
        code: `> Prompt: [Enter/y]=lock & continue | [text]=ask or revise | [q]=stop
> User input: <Enter>
[lock] evaluation/ locked read-only; hashes saved in state.json#locks`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "A3 KEPT", ko: "A3 채택" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Main Loop: Multi-Seed Keep / Discard", ko: "본 실험 루프: 다중 시드 채택 및 되돌림" },
        summary: {
          en: "Sweeps dimensions and integrands across multiple seeds (parallelized when seed_parallel is auto). Keeps passing commits, discards failed guards, and asks a rival auditor before stopping early.",
          ko: "여러 시드(seed_parallel 설정 시 자동 병렬)로 구간별 성능을 측정합니다. 통과하면 커밋하고 실패하면 되돌립니다. 종료를 요청하면 다른 회사 모델이 빠진 반증 대조 실험이 없는지 먼저 점검합니다."
        },
        rule: {
          en: "Premature stop requests on discarded iterations are ignored; crashes go to automated repair, and two consecutive failures escalate the model.",
          ko: "실패해 되돌린 회차의 종료 요청은 무시합니다. 단순 실행 오류는 자동 복구 단계로 넘기며 두 번 연속 실패하면 상위 모델로 전환합니다."
        },
        code: `iter               status  guard  metric   spread   summary
A1:STD_MC@d16      keep    True   0.0184   0.0009   standard MC baseline
A2:D1_A@d16        keep    True   0.0061   0.0004   block-antithetic + control
A3:D1_A@d64_osc    keep    True   0.0211   0.0012   failure regime logged
[done_check / rival] VERDICT: READY (falsification controls complete)`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "UNSEEN PASS", ko: "최종 시험 통과" }, statusKind: "st-pass",
        file: "04_main/final_test.md",
        title: { en: "Final Check: Unseen Holdout Re-Score", ko: "최종 확인: 미사용 데이터 재평가" },
        summary: {
          en: "With zero AI calls, the controller swaps in unseen final test inputs and re-scores kept cases with fresh seeds (1000+) to detect validation overfitting.",
          ko: "AI 모델을 호출하지 않고 제어기가 처음 보는 최종 평가 데이터와 새 시드(1000 이상)로 채택된 실험 항목만 다시 채점해 과적합 여부를 확인합니다."
        },
        rule: {
          en: "Report headline numbers come strictly from final_test.md; drops larger than 3x standard error are flagged during audit.",
          ko: "보고서 결론 수치는 최종 시험 표에서만 가져오며, 검증 대비 3배 표준오차 이상 하락하면 감사에서 과적합 징후로 지적합니다."
        },
        code: `| Case          | Val RMSE +- SE   | Final RMSE +- SE |
|---------------|------------------|------------------|
| STD_MC@d16    | 0.0184 +- 0.0009 | 0.0189 +- 0.0010 |
| D1_A@d16      | 0.0061 +- 0.0004 | 0.0064 +- 0.0005 |`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 FATAL", ko: "치명 결함 0건" }, statusKind: "st-pass",
        file: "05_audit/fatal.json",
        title: { en: "Cross-Vendor 10-Point Audit & Check", ko: "타사 모델 10항목 감사 및 수치 대조" },
        summary: {
          en: "Rival-vendor auditors inspect raw logs across 10 checks (including negative-regime disclosure, kill_if enforcement, and hidden/ access). Another model cross-checks report numbers against raw files.",
          ko: "본 실험에 참여하지 않은 다른 회사 모델이 10개 항목(불리한 구간 누락, 실패 조건 이행, 정답 유출 여부 등)을 감사합니다. 보고서 작성 뒤 다른 회사 검토 모델이 본문 수치를 원본 파일과 소수점 단위까지 대조합니다."
        },
        rule: {
          en: "Every fatal finding must be explicitly accepted or rebutted in the report, and the completion summary surfaces those verdicts before push approval.",
          ko: "치명적 결함은 보고서에서 인정이나 반박을 명시해야 하며 최종 승인 전 완료 알림 맨 앞에 함께 표시됩니다."
        },
        code: `[auditor 1 / rival] 10/10 checks complete -> fatal: []
[auditor 2 / rival] 10/10 checks complete -> fatal: []
[checker   / rival] 29/29 numbers matched raw files -> 06_report.md
[slack] completion summary + vendor cost report sent`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "BRANCH READY", ko: "브랜치 준비" }, statusKind: "st-gate",
        file: "autoresearch/2026-12-01_mc",
        title: { en: "Checkpoint 3: Approve Squash Branch", ko: "확인 단계 3: 단일 커밋 브랜치 반영" },
        summary: {
          en: "After reviewing the conclusion and audit summary, typing y sanitizes local paths and hostnames, scans for tokens or >50 MB files, and creates one clean branch in your original repository.",
          ko: "결론과 감사 결과를 확인한 뒤 y를 누르면 절대경로와 호스트명을 가리고 민감 정보나 대용량 파일 여부를 검사한 뒤 원본 저장소에 새 브랜치를 만듭니다."
        },
        rule: {
          en: "Auto-push runs only on verified private GitHub remotes; public repos receive a local branch only.",
          ko: "비공개 GitHub 원격으로 확인될 때만 자동 push하며 공개 저장소에는 로컬 브랜치만 생성합니다."
        },
        code: `[sanitize] paths & hostname masked -> <repo>, <run>, <env>, <host>
[pre-push scan] tokens/size<=50MB: CLEAN
[git] branch autoresearch/2026-12-01_mc created (1 squashed commit)`
      }
    ]
  },

  A_quantum: {
    track: "A",
    tag: { en: "TRACK A / QUANTUM EXAMPLE", ko: "트랙 A / 양자 예시" },
    question: {
      en: "Under finite shots and realistic depolarizing noise, where does a variational quantum classifier outperform classical kernel and tensor-network surrogates?",
      ko: "유한 샷과 현실적 노이즈 환경에서 변분 양자 분류기가 고전 커널 및 텐서망 대리 기준선보다 실제로 유리한 구간이 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Lit + DOI", ko: "교차 조사" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "1:1 Critic", ko: "1:1 비평" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Harness", ko: "채점 구축" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA Lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "본 실험" }, sub: { en: "Seeds + Noise", ko: "시드/노이즈" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Final", ko: "최종시험" }, sub: { en: "Unseen Set", ko: "미사용 세트" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "10 Checks", ko: "10항목" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Output", ko: "반영" }, sub: { en: "Gate 3 Push", ko: "확인 3" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "gate", status: { en: "DRAFTED", ko: "초안 작성" }, statusKind: "st-gate",
        file: "00_spec.md",
        title: { en: "Quantum-Aware Research Plan", ko: "양자 검증 항목 포함 계획서 확정" },
        summary: {
          en: "Configures Track A with classical surrogate baselines, circuit resource accounting, finite shots, and realistic noise logging alongside stage-by-stage CLI slots.",
          ko: "고전 대리 기준선, 회로 자원량 기록, 유한 샷과 노이즈 검증 조건, 단계별 모델 배정을 계획서에 정리합니다."
        },
        rule: {
          en: "Quantum candidates automatically trigger classical surrogate, resource count, and noisy-regime logging checks.",
          ko: "양자 방법 후보에는 고전 대리 모델 비교, 회로 자원량 기록, 노이즈 조건 검증 규칙이 자동으로 붙습니다."
        },
        code: `track: A
language: "en"
budget: { max_iterations: 12, seeds: 5, seed_parallel: auto }
stages:
  phase4_track_a: { experimenter: vendor_a/main }
  phase5_audit:   { auditors: [vendor_b/audit, vendor_c/audit] }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "APPROVED", ko: "승인 완료" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Checkpoint 1: Plan & Isolated Clone", ko: "확인 단계 1: 계획 승인 및 격리 복제" },
        summary: {
          en: "Clones your project outside the repository tree, strips remotes, creates an isolated venv, and records environment metadata.",
          ko: "프로젝트 바깥 실행 폴더에 원격 연결을 끊은 복제본과 실행 전용 가상환경을 준비하고 환경 정보를 기록합니다."
        },
        rule: {
          en: "An OS file lock ensures only one controller runs a given run_id at a time.",
          ko: "운영체제 파일 잠금으로 같은 실행이 중복 실행되는 것을 막습니다."
        },
        code: `[workspace] cloned main -> ~/autoresearch_runs/vqc/2026-12-01_vqc/repo
[workspace] origin remote removed (branch: autoresearch/2026-12-01_vqc)
[preflight] cross-vendor audit separation: OK`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "DOIs VERIFIED", ko: "인용 검증 완료" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Literature Survey & Citation Check", ko: "문헌 교차 조사 및 인용 실존 조회" },
        summary: {
          en: "Configured vendors (up to 3) survey VQC and classical-surrogate papers in read-only mode. The controller queries arXiv, Crossref, and DataCite APIs to drop fabricated citations.",
          ko: "배정한 벤더(최대 3곳)가 읽기 전용으로 선행 문헌을 조사합니다. 제어기가 arXiv, Crossref, DataCite API로 인용 번호를 직접 대조해 허위 인용을 걸러내고 방법론적 함정을 함께 정리합니다."
        },
        rule: {
          en: "Flags trivial benchmarks already criticized as classically simulable before ideas are proposed.",
          ko: "고전 방법으로 자명하게 풀린다고 비판받은 쉬운 설정을 사전에 정리해 아이디어 단계로 넘깁니다."
        },
        code: `| Citation                  | Found By | API Lookup (arXiv / Crossref)        |
|---------------------------|----------|--------------------------------------|
| arXiv:2408.12739          | 3/3      | OK - Classical surrogate benchmark   |
| 10.1103/PRXQuantum...     | 2/3      | OK - Noise-induced barren plateaus   |
| arXiv:2401.99999 (demo)   | 1/3      | DROPPED - 404 Not Found              |`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "2 SELECTED", ko: "2건 선별" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Cross-Vendor Debate & Falsification Rules", ko: "타사 모델 토론 및 반증 기준 설정" },
        summary: {
          en: "Requires a physical or mathematical rationale for using a quantum model over classical surrogates and attaches an explicit kill condition to each candidate.",
          ko: "고전 대리 모델 대신 양자 모델을 쓰는 근거를 따지고, 어떤 결과에서 후보를 버릴지 구체적인 반증 기준을 함께 적습니다."
        },
        rule: {
          en: "Proposals that repeat pitfalls flagged in Phase 1 are rejected during critique.",
          ko: "조사 단계에서 지적된 방법론적 함정을 그대로 밟는 제안은 비평에서 탈락시킵니다."
        },
        code: `{
  "sota_baselines": [
    { "id": "BASE_RBF", "kind": "classical_kernel" },
    { "id": "BASE_TN",  "kind": "tensor_network_surrogate" }
  ],
  "selected_candidates": [{
    "id": "D1_A", "title": "Data-reuploading local cost VQC",
    "kill_if": "loses to BASE_TN at p_depol=0.01 or >2x shots"
  }]
}`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "PILOT PASS", ko: "파일럿 통과" }, statusKind: "st-pass",
        file: "evaluation/metrics.py",
        title: { en: "Harness Build, Hidden Labels & Summary", ko: "채점 코드 구축, 정답 분리 및 요약" },
        summary: {
          en: "Writes the preparation and scoring scripts, places labels and unseen final holdout data outside the clone in hidden/, and summarizes the real scoring logic in under 20 lines.",
          ko: "채점 스크립트를 만들고 정답과 최종 시험 세트는 복제본 밖 hidden/에 분리합니다. 다른 회사 모델이 실제 채점 코드를 20줄 이내의 쉬운 말로 요약합니다."
        },
        rule: {
          en: "Automated checks confirm valid pass, corrupted rejection, and baseline reproduction before human review.",
          ko: "정상 출력 통과, 불량 출력 기각, 기준선 재현을 모두 통과해야 사람 확인으로 올라갑니다."
        },
        code: `[prepare.py] wrote evaluation/inputs/{clean,noise_0.01}/
[prepare.py] wrote hidden/final/inputs/ (outside clone)
[test_gate]  valid=PASS  corrupted=REJECT  baseline=PASS
[explainer]  3-section plain-language summary (<=20 lines) ready`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "SHA-256 LOCKED", ko: "해시 잠금 완료" }, statusKind: "st-gate",
        file: "lock.json",
        title: { en: "Checkpoint 2: Approve & Lock Scoring", ko: "확인 단계 2: 채점 승인 및 해시 잠금" },
        summary: {
          en: "Review the pilot table and plain-language scoring summary. Press Enter or y to lock evaluation files and record SHA-256 digests, or enter feedback to ask questions or revise.",
          ko: "파일럿 표와 채점 요약을 확인합니다. Enter나 y로 채점 파일을 잠그고 해시를 기록하며, 문장을 입력하면 질문에 답하거나 코드를 수정합니다."
        },
        rule: {
          en: "Every locked hash is checked before every score in Phase 4 and before the final report.",
          ko: "본 실험 매 채점과 보고서 작성 직전에 잠긴 파일의 해시를 대조합니다."
        },
        code: `> Prompt: [Enter/y]=lock & continue | [text]=ask or revise | [q]=stop
> User input: <Enter>
[lock] evaluation/ locked read-only; hashes saved in state.json#locks`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "A3 KEPT", ko: "A3 채택" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Main Loop: Resources, Noise & Done-Check", ko: "본 실험 루프: 자원량, 노이즈, 종료 점검" },
        summary: {
          en: "Logs circuit resources (qubits, depth, 2-qubit gates, shots) and noisy runs (_noisy) alongside classical surrogates. Before ending, a rival auditor checks whether any falsification control is missing.",
          ko: "고전 대리 모델과 나란히 회로 자원량(큐빗, 깊이, 2큐빗 게이트, 샷)과 노이즈 조건 결과를 기록합니다. 종료 요청 시 다른 회사 모델이 빠진 반증 대조 실험이 없는지 먼저 확인합니다."
        },
        rule: {
          en: "Noisy cases (_noisy) are scored and tabled transparently without rejecting clean commits; failed guards are reverted cleanly.",
          ko: "노이즈 결과는 투명하게 표에 남기되 통과 실패 시도는 되돌리며, 되돌린 회차의 종료 요청은 무시합니다."
        },
        code: `iter          status   guard  metric   spread   summary
A1:BASE_TN    keep     True   0.812    0.008    tensor-network surrogate
A2:D1_A       discard  False  0.741    0.019    barren plateau -> git reset
A3:D1_A       keep     True   0.858    0.006    local cost + resources.json
A3:D1_A_noisy keep     True   0.794    0.011    p_depol=0.01 (logged)
[done_check / rival] VERDICT: READY (controls & baselines complete)`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "UNSEEN PASS", ko: "최종 시험 통과" }, statusKind: "st-pass",
        file: "04_main/final_test.md",
        title: { en: "Final Check: Unseen Holdout Re-Score", ko: "최종 확인: 미사용 데이터 재평가" },
        summary: {
          en: "With zero AI calls, the controller replays selected kept cases on unseen final holdout inputs with fresh seeds (1000+) and tables validation vs final accuracy.",
          ko: "AI 모델을 호출하지 않고 제어기가 처음 보는 최종 평가 데이터와 새 시드로 채택된 실험 항목만 다시 채점해 검증 점수와 최종 점수를 나란히 기록합니다."
        },
        rule: {
          en: "Headline numbers must come from the unseen final table rather than validation feedback.",
          ko: "보고서 결론 수치는 이 미사용 최종 시험 표에서만 가져옵니다."
        },
        code: `| Case          | Val Mean +- SE | Final Holdout +- SE | Shift  |
|---------------|----------------|---------------------|--------|
| BASE_TN       | 0.812 +- 0.008 | 0.809 +- 0.009      | -0.003 |
| D1_A (clean)  | 0.858 +- 0.006 | 0.851 +- 0.007      | -0.007 |
| D1_A_noisy    | 0.794 +- 0.011 | 0.788 +- 0.012      | -0.006 |`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 FATAL", ko: "치명 결함 0건" }, statusKind: "st-pass",
        file: "05_audit/fatal.json",
        title: { en: "Cross-Vendor 10-Point Audit & Check", ko: "타사 모델 10항목 감사 및 수치 대조" },
        summary: {
          en: "Rival auditors inspect 10 failure modes (noise-free bias, classical preprocessing illusion, missing resources, 3x-SE holdout drops). Another model checks report numbers against raw files.",
          ko: "다른 회사 감사 모델이 무잡음 편향, 고전 전처리 착시, 자원량 누락, 최종 시험 급락 등 10개 항목을 감사합니다. 보고서 작성 뒤 다른 회사 검토 모델이 본문 수치를 원본 파일과 대조합니다."
        },
        rule: {
          en: "Completion alerts place any fatal audit finding and the reporter's verdict right above the conclusion.",
          ko: "치명적 결함이 발견되면 완료 알림에서 결론 바로 위에 인정이나 반박 판단을 함께 띄웁니다."
        },
        code: `[auditor 1 / rival] 10/10 checks complete -> fatal: []
[auditor 2 / rival] 10/10 checks complete -> fatal: []
[checker   / rival] 42/42 numbers matched raw files
[slack] completion summary + vendor cost report sent`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "BRANCH READY", ko: "브랜치 준비" }, statusKind: "st-gate",
        file: "autoresearch/2026-12-01_vqc",
        title: { en: "Checkpoint 3: Approve Clean Branch", ko: "확인 단계 3: 단일 커밋 브랜치 반영" },
        summary: {
          en: "After reviewing the conclusion and cost summary, typing y creates one sanitized commit on branch autoresearch/<run_id> in your original repo.",
          ko: "결론과 비용 요약을 확인한 뒤 y를 누르면 개인 경로와 호스트명을 가리고 민감 정보 검사 후 원본 저장소에 새 브랜치를 만듭니다."
        },
        rule: {
          en: "Auto-push runs only on private GitHub remotes; public repos receive a local branch only.",
          ko: "비공개 GitHub 원격으로 확인될 때만 자동 push하며 공개 저장소에는 로컬 브랜치만 만듭니다."
        },
        code: `[pre-push scan] paths/hostname/tokens/size<=50MB: CLEAN
[git] branch autoresearch/2026-12-01_vqc created (1 squashed commit)`
      }
    ]
  },

  B: {
    track: "B",
    tag: { en: "TRACK B / CODE OPTIMIZATION", ko: "트랙 B / 코드 최적화" },
    question: {
      en: "Can the sparse matrix-vector (SpMV) diffusion kernel be accelerated while keeping float64 error within 1e-12?",
      ko: "수치 오차 1e-12 이내를 지키면서 희소 행렬-벡터 곱(SpMV) 확산 커널을 크게 가속할 수 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Repo Scan", ko: "코드 조사" }, gate: false, vendors: ["primary"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "1:1 Critic", ko: "1:1 비평" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Bench Gate", ko: "벤치 구축" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA Lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Loop", ko: "본 최적화" }, sub: { en: "Old <-> New", ko: "교대 측정" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Confirm", ko: "최종비교" }, sub: { en: "2x Rounds", ko: "2배 라운드" }, gate: false, vendors: ["ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "10 Checks", ko: "10항목" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Output", ko: "반영" }, sub: { en: "Gate 3 Push", ko: "확인 3" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "gate", status: { en: "DRAFTED", ko: "초안 작성" }, statusKind: "st-gate",
        file: "00_spec.md",
        title: { en: "Optimization Contract & Accuracy Guard", ko: "최적화 목표 및 정확도 기준 확정" },
        summary: {
          en: "Sets median execution time as the target metric, enforces a strict float64 error limit (1e-12), and defines alternating benchmark rounds and minimum improvement threshold.",
          ko: "중앙값 실행 시간 단축 목표, 최대 절대 오차 1e-12 통과 조건, 교대 측정 횟수와 최소 개선 기준을 계획서에 정합니다."
        },
        rule: {
          en: "Any faster candidate that violates the accuracy guard is reverted automatically.",
          ko: "아무리 빨라져도 정확도 기준을 넘기면 제어기가 즉시 되돌립니다."
        },
        code: `track: B
language: "en"
evaluation_contract:
  guard: "max_abs_err <= 1e-12, unit tests pass"
  metric: "median diffuse runtime (ms, lower_is_better)"
  min_improvement_pct: 2.0
budget: { max_iterations: 4, bench_rounds: 3 }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "APPROVED", ko: "승인 완료" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Checkpoint 1: Isolated Clone", ko: "확인 단계 1: 격리 복제본 생성" },
        summary: {
          en: "Clones the repository outside the project tree so aggressive kernel rewrites never touch your working branch.",
          ko: "커널 수정 시도가 작업 중인 원본 브랜치에 영향을 주지 않도록 프로젝트 밖에 독립 복제본을 만듭니다."
        },
        rule: {
          en: "Artifacts live in a git-excluded path so rolling back failed commits never erases benchmark history.",
          ko: "산출물 폴더는 git에서 제외되어 실패 커밋을 되돌려도 벤치마크 기록이 지워지지 않습니다."
        },
        code: `[workspace] isolated clone ready (branch: autoresearch/2026-12-01_spmv)
[workspace] unit test baseline verified`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "SCANNED", ko: "조사 완료" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Repository Profile & Single Survey", ko: "저장소 코드 및 병목 조사" },
        summary: {
          en: "Read-only scan inspects CSR memory layout, existing tests, and hotspots. Track B runs a single focused survey without 3-vendor web fan-out.",
          ko: "읽기 전용으로 기존 희소 행렬 구조, 단위 테스트, 연산 병목을 파악합니다. 트랙 B는 다중 웹 교차 조사 없이 저장소 중심으로 빠르게 조사합니다."
        },
        rule: {
          en: "Read-only permissions prevent reconnaissance from editing source code prematurely.",
          ko: "조사 단계는 읽기 전용으로 실행되어 소스를 미리 건드리지 않습니다."
        },
        code: `[repo_scan] hotspot: src/spmv.py (pure-Python double loop)
[survey]    compiled CSR kernel + multi-threaded row slicing identified`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "3 RANKED", ko: "3건 순위화" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Optimization Candidate Debate", ko: "최적화 후보 토론 및 순위화" },
        summary: {
          en: "Proposers suggest compiled CSR kernels, row-balanced multi-threading, and buffer reuse; critics verify numerical stability and rank candidates.",
          ko: "컴파일된 희소 커널 교체, 행 분할 병렬화, 버퍼 재사용 등을 제안하면 비평 모델이 수치 안정성과 오버헤드를 따져 순위를 매깁니다."
        },
        rule: {
          en: "The controller assigns ranked candidates one per iteration and ignores early stop requests while queued candidates remain.",
          ko: "선별된 후보가 남아 있으면 에이전트가 일찍 종료를 요청해도 무시하고 남은 후보를 모두 시험합니다."
        },
        code: `[
  { "id": "D1_A", "title": "Zero-copy compiled CSR kernel + ping-pong buffers" },
  { "id": "D2_B", "title": "Balanced-nnz 4-thread row-block parallel SpMV" },
  { "id": "D1_C", "title": "Division-free exact summation order" }
]`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "PILOT B0 OK", ko: "기준선 통과" }, statusKind: "st-pass",
        file: "evaluation/run_bench.sh",
        title: { en: "Anti-Cache Benchmark Harness & Pilot", ko: "캐시 꼼수 차단 벤치마크 및 파일럿" },
        summary: {
          en: "Separates accuracy inputs from medium-large timing inputs. Warmup runs on a distinct matrix while each timed matrix is called once to block memoization shortcuts.",
          ko: "정확도 검증 세트와 중대규모 속도 세트를 분리합니다. 워밍업은 다른 행렬로 돌리고 측정 입력은 한 번씩만 호출해 결과 캐싱 꼼수를 막습니다."
        },
        rule: {
          en: "The unmodified baseline code must pass the accuracy guard during pilot before optimization begins.",
          ko: "수정 전 원래 코드가 파일럿 정확도 기준을 통과해야 본 최적화에 들어갑니다."
        },
        code: `[run_bench] warmup matrix != timed matrices (anti-memoization)
[B0 baseline] guard_pass=True  max_err=0.0  median_ms=466.79
[explainer]   3-section plain-language summary (<=20 lines) ready`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "SHA-256 LOCKED", ko: "해시 잠금 완료" }, statusKind: "st-gate",
        file: "lock.json",
        title: { en: "Checkpoint 2: Lock Benchmark Scripts", ko: "확인 단계 2: 벤치마크 스크립트 잠금" },
        summary: {
          en: "Another model explains the benchmark code in under 20 lines. Pressing Enter or y locks all evaluation scripts read-only and saves their SHA-256 digests.",
          ko: "다른 회사 모델이 벤치마크 코드를 20줄 이내로 요약해 보여 줍니다. Enter나 y로 승인하면 평가 스크립트를 잠그고 해시를 기록합니다."
        },
        rule: {
          en: "Agents cannot relax error tolerances or shrink timing matrices mid-loop.",
          ko: "에이전트가 도중에 오차 허용치를 늘리거나 입력 크기를 줄이는 일을 막습니다."
        },
        code: `[lock] evaluation/ locked read-only
[hash] saved to state.json#locks and lock.json`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "B4 KEPT", ko: "B4 채택" }, statusKind: "st-pass",
        file: "04_main/results.tsv",
        title: { en: "Alternating Old <-> New Loop", ko: "교대 측정 루프 및 단순화 채택" },
        summary: {
          en: "Times each candidate alternating against the current best across rounds (flipping order each round) to cancel timing jitter. Two consecutive discards escalate the model and consult a rival peer.",
          ko: "후보와 현재 최고 코드를 라운드마다 순서를 바꿔 번갈아 측정해 환경 편차를 줄입니다. 두 번 연속 탈락하면 상위 모델로 올리고 다른 회사 모델에 새 구조 해법을 자문받습니다."
        },
        rule: {
          en: "Simplicity rule: a non-slower change (0 <= improvement < threshold) is still kept if line count decreases.",
          ko: "성능이 떨어지지 않으면서(개선 폭 0% 이상 기준 미만) 코드 줄 수가 줄어들면 단순화 개선으로 채택합니다."
        },
        code: `iter  status   guard  metric   delta_pct  summary
B0    keep     True   466.79   -          original Python loop baseline
B1    keep     True   2.678    +99.42%    compiled CSR kernel (zero-copy)
B2    keep     True   1.824    +31.88%    4-thread row-balanced SpMV
B3    discard  True   1.881    -1.46%     slower than best -> git reset
B4    keep     True   1.490    +18.46%    reusable thread pool (or (simplified) if 0<=delta<2%)`
      },
      {
        id: "Phase 4.5", perm: "ctrl", status: { en: "CONFIRMED 302x", ko: "최종 302배 확정" }, statusKind: "st-pass",
        file: "04_main/B_confirm.md",
        title: { en: "Direct Original <-> Final Confirmation (2x)", ko: "원본과 최종 코드 2배 라운드 직접 비교" },
        summary: {
          en: "Benchmarks the original code directly against the final commit for double the normal rounds (e.g. 6 alternating rounds) to eliminate accumulated noise bias.",
          ko: "시도마다 비교할 때 쌓이는 측정 편차를 없애려고 원래 코드와 최종 코드를 2배 라운드(예: 6회) 직접 번갈아 잽니다."
        },
        rule: {
          en: "Headline speedup in the final report comes strictly from this direct confirmation table.",
          ko: "최종 보고서의 가속 수치는 이 직접 비교 표에서만 가져옵니다."
        },
        code: `Direct alternating confirmation (6 rounds, swapped order):
  Original (B0): median 462.456 ms
  Final    (B4): median 1.531 ms
  Confirmed    : -99.669% latency (~302x speedup), max_err = 2.78e-17`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "1 FATAL CAUGHT", ko: "엣지 결함 적발" }, statusKind: "st-warn",
        file: "05_audit/fatal.json",
        title: { en: "Cross-Vendor 10-Point Audit & Check", ko: "타사 모델 10항목 감사 및 수치 대조" },
        summary: {
          en: "Rival auditors check for caching cheats, uncounted preprocessing, and edge-case numerical bugs missed by the test suite. The reporter accepts valid fatal findings and narrows the conclusion honestly.",
          ko: "다른 회사 감사 모델이 캐시 꼼수, 전처리 누락, 테스트 세트가 놓친 극한 수치 버그까지 점검합니다. 치명적 결함이 잡히면 보고서가 이를 인정하고 결론 범위를 정직하게 한정합니다."
        },
        rule: {
          en: "Report numbers are cross-checked against raw JSON/TSV files by a different-vendor checker before completion.",
          ko: "완료 전 다른 회사 검토 모델이 보고서의 모든 수치를 원본 파일과 대조합니다."
        },
        code: `[auditor 1 / rival] 10/10 checks -> no cache cheat, wall-clock matches
[auditor 2 / rival] FATAL: division overflow at tiny alpha -> reporter ACCEPTED
[checker   / rival] 100% numeric match -> 06_report.md verified
[slack] completion summary + fatal verdict sent`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "BRANCH READY", ko: "브랜치 준비" }, statusKind: "st-gate",
        file: "autoresearch/2026-12-01_spmv",
        title: { en: "Checkpoint 3: Approve Optimized Branch", ko: "확인 단계 3: 최적화 브랜치 반영" },
        summary: {
          en: "Type y to land the optimized code, evaluation suite, audit findings, and report as one clean commit on branch autoresearch/<run_id>.",
          ko: "y로 승인하면 최적화된 코드, 평가 스크립트, 감사 결과, 최종 보고서를 원본 저장소의 새 브랜치 커밋 하나로 남깁니다."
        },
        rule: {
          en: "Original main stays untouched; you inspect the diff and merge whenever ready.",
          ko: "원본 main 브랜치는 건드리지 않으므로 diff를 확인한 뒤 원할 때 병합할 수 있습니다."
        },
        code: `[pre-push scan] paths/hostname/tokens/size<=50MB: CLEAN
[git] branch autoresearch/2026-12-01_spmv created (1 commit)`
      }
    ]
  },

  C: {
    track: "C",
    tag: { en: "TRACK C / THEOREM & REFUTATION", ko: "트랙 C / 정리 증명 및 반박" },
    question: {
      en: "Can we prove a tight non-asymptotic upper bound on the SPD log-determinant Jensen gap and verify zero numerical counterexamples?",
      ko: "대칭 양정치 행렬의 로그 행렬식 젠센 간극에 대한 조밀한 비점근적 상한 정리를 증명하고 수치 반례 0건을 검증할 수 있는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "00_spec.md", ko: "계획서" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Survey", ko: "조사" }, sub: { en: "Known Res.", ko: "기존 정리" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Known?", ko: "중복?" }, sub: { en: "Cond. Gate", ko: "조건부 확인" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Debate", ko: "토론" }, sub: { en: "Variants", ko: "변형 토론" }, gate: false, vendors: ["primary", "rival"] },
      { short: { en: "No Pilot", ko: "파일럿 생략" }, sub: { en: "Skip (C)", ko: "트랙 C" }, gate: false, skipped: true, vendors: ["ctrl"] },
      { short: { en: "Prove/Ref", ko: "증명/반박" }, sub: { en: "4 Probes", ko: "4범주 탐색" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Verdict", ko: "판정" }, sub: { en: "Tightness", ko: "상한 정밀도" }, gate: true, vendors: ["ctrl", "human"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "10 Checks", ko: "10항목" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Output", ko: "반영" }, sub: { en: "Gate 3 Push", ko: "확인 3" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "gate", status: { en: "DRAFTED", ko: "초안 작성" }, statusKind: "st-gate",
        file: "00_spec.md",
        title: { en: "Theorem Target & Vendor Separation", ko: "정리 목표 및 증명, 반박 벤더 분리" },
        summary: {
          en: "Defines Track C, maximum proof-refutation rounds, and enforces different vendors for prover and refuter.",
          ko: "트랙 C와 최대 증명, 반박 라운드 수를 정하고 증명 모델과 반박 모델이 서로 다른 회사가 되도록 배정합니다."
        },
        rule: {
          en: "Startup halts immediately if prover and refuter share a vendor (or the same model in single-vendor setups).",
          ko: "증명 모델과 반박 모델이 같은 회사(단일 벤더 시 같은 모델)로 겹치면 시작 전에 즉시 멈춥니다."
        },
        code: `track: C
language: "en"
budget: { max_debate_rounds: 3 }
stages:
  phase4_track_c:
    prover:  vendor_a/main   # read-only
    refuter: vendor_b/main   # executes counterexample hunter`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "APPROVED", ko: "승인 완료" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Checkpoint 1: Isolated Numerical Workspace", ko: "확인 단계 1: 격리 계산 환경 준비" },
        summary: {
          en: "Prepares the isolated clone and Python numerical environment so the refuter can run automated counterexample search scripts safely.",
          ko: "반박 모델이 수치 반례 탐색 스크립트를 안전하게 실행할 수 있도록 격리 복제본과 수치 계산 환경을 준비합니다."
        },
        rule: {
          en: "The prover stays strictly read-only throughout Track C; only the refuter executes numerical probes.",
          ko: "트랙 C 내내 증명 모델은 읽기 전용으로 유지하고 수치 탐색 실행 권한은 반박 모델에만 줍니다."
        },
        code: `[preflight] prover(vendor_a) != refuter(vendor_b) -> OK
[workspace] isolated repo + numerical venv ready`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "NOVELTY CHECK", ko: "기존 결과 조사" }, statusKind: "st-pass",
        file: "01_recon.md",
        title: { en: "Literature Survey & Known Results", ko: "선행 문헌 및 이미 알려진 결과 조사" },
        summary: {
          en: "Configured vendors (up to 3) check whether the theorem is already proven or disproven and verify every cited paper via arXiv, Crossref, and DataCite.",
          ko: "배정한 벤더(최대 3곳)가 목표 정리가 이미 증명되거나 반증된 결과인지 따로 조사하고 모든 인용을 API로 검증합니다."
        },
        rule: {
          en: "Produces a Known Results table before idea debate so already-known theorems are caught early.",
          ko: "아이디어 토론 전에 이미 알려진 결과 표를 만들어 중복 정리를 초반에 걸러냅니다."
        },
        code: `[known_results] Trace-free Kantorovich/Specht bounds exist for [m, M].
[verdict] Trace + variance sharpened bound: OPEN VARIANT`
      },
      {
        id: "Gate 1.5", perm: "gate", status: { en: "CONDITIONAL", ko: "조건부 확인" }, statusKind: "st-gate",
        file: "01_recon.md",
        title: { en: "Conditional Gate: Already Known Check", ko: "조건부 확인: 기존 정리 중복 여부 판단" },
        summary: {
          en: "Runs right after Phase 1 and pauses only if the theorem is already proven or disproven. Press Enter to switch to a stronger or more general variant, or q to stop.",
          ko: "문헌 조사 직후에 실행되며, 목표 정리가 이미 증명되거나 반증된 경우에만 멈춥니다. Enter면 더 강한 변형으로 이어가고 q면 종료합니다."
        },
        rule: {
          en: "Prevents wasting debate and proof rounds on a statement that would fail non-triviality at the end.",
          ko: "증명 라운드를 다 돌고 나서야 이미 알려진 결과라고 기각되는 낭비를 미리 막습니다."
        },
        code: `[known_C] status=OPEN_VARIANT -> continuing to Phase 2 debate
(pauses for user input only when ALREADY_PROVEN or DISPROVEN)`
      },
      {
        id: "Phase 2", perm: "ro", status: { en: "CANDIDATE SET", ko: "후보 확정" }, statusKind: "st-pass",
        file: "02_ideation/02_selected.json",
        title: { en: "Theorem Refinement Debate", ko: "정리 형태 및 가정 조건 토론" },
        summary: {
          en: "Refines hypotheses so the theorem avoids both vacuous assumptions and trivial one-line rewrites of basic inequalities.",
          ko: "반례를 피하려고 가정을 지나치게 좁히거나 기본 부등식 한두 줄 변형에 그치지 않도록 정리 진술을 다듬습니다."
        },
        rule: {
          en: "Records non-triviality and tightness failure rules checked during every refutation round.",
          ko: "비자명성과 상한 정밀도 기각 조건을 미리 적어 매 반박 라운드 기준으로 삼습니다."
        },
        code: `{
  "selected_candidates": [{
    "id": "THM_1",
    "title": "Trace-and-variance upper bound on SPD log-det gap",
    "kill_if": "bound/actual ratio diverges as dimension n doubles"
  }]
}`
      },
      {
        id: "Phase 3", perm: "skip", status: { en: "SKIPPED", ko: "생략됨" }, statusKind: "st-warn",
        file: "N/A (Replaced by Phase 4 Hunter)",
        title: { en: "Pilot Harness Skipped in Track C", ko: "파일럿 채점 생략 (반례 탐색으로 대체)" },
        summary: {
          en: "Track C does not build a scoring pilot or SHA-256 lock. Instead, the refuter's numerical counterexample script and 5 pass rules verify each round in Phase 4.",
          ko: "트랙 C는 파일럿 채점 하네스 대신 Phase 4의 수치 반례 탐색기와 5대 통과 규칙으로 매 라운드를 검증합니다."
        },
        rule: {
          en: "The controller runs the refuter's hunter script and enforces coverage and tightness checks automatically.",
          ko: "제어기가 반박 탐색 스크립트를 직접 실행해 범주 누락과 상한 정밀도를 자동으로 검사합니다."
        },
        code: `[track C] no Phase 3 pilot or lock_eval()
[track C] moving directly to Prover <-> Refuter rounds`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "ROUND 2 PASS", ko: "2라운드 통과" }, statusKind: "st-pass",
        file: "04_main/round_2_verdict.json",
        title: { en: "Prover <-> Refuter & 4-Category Hunt", ko: "증명과 반박 및 4범주 수치 반례 탐색" },
        summary: {
          en: "Prover writes a proof; rival refuter audits logic, scope, and non-triviality and hunts counterexamples across extreme, singular, equality, and typical probes. Round 1 catches a singular edge case; Round 2 fixes it.",
          ko: "증명 모델이 증명을 작성하면 다른 회사 반박 모델이 논리 허점, 적용 범위, 비자명성을 검증하고 극단값, 특이점, 등호 조건, 일반 사례 4개 범주에서 수치 반례를 탐색합니다."
        },
        rule: {
          en: "All 4 probe categories must be covered (equality may be skipped only with an explicit reason), and upper bounds must stay tight as size doubles.",
          ko: "4개 범주를 모두 탐색해야 하며(등호 조건은 성립 입력이 없다는 사유가 있을 때만 예외), 상한 정리는 규모를 두 배씩 키워도 여유 비율이 발산하지 않아야 합니다."
        },
        code: `{
  "tested_cases": 2400,
  "by_category": {"extreme":600, "singular":400, "equality":800, "typical":600},
  "coverage_missing": [],
  "counterexamples_found": 0,
  "tightness_ok": true, "logic_sound": true, "non_trivial": true
}`
      },
      {
        id: "Gate 2.5", perm: "gate", status: { en: "5/5 RULES PASS", ko: "5대 규칙 통과" }, statusKind: "st-pass",
        file: "04_main/round_2_verdict.json",
        title: { en: "5-Rule Verdict (or Disagreement Gate)", ko: "5대 규칙 판정 (이견 시 사람 확인)" },
        summary: {
          en: "Logic flaws or numerical counterexamples auto-discard the theorem. Only when logic and probes pass but scope or generality disagreement remains does the controller pause for your decision.",
          ko: "논리 결함이나 수치 반례가 남으면 묻지 않고 기각합니다. 논리와 반례는 통과했는데 적용 범위나 비자명성 이견만 남았을 때만 감사 전에 사람 판단을 묻습니다."
        },
        rule: {
          en: "Tightness measures B(n) / actual across at least three doubled sizes to catch vacuously loose bounds.",
          ko: "규모를 두 배씩 세 단계 이상 키워 B(n) / 실제 값 비율이 발산하는 헐거운 상한을 걸러냅니다."
        },
        code: `[tightness] n=8: 1.04 | n=16: 1.05 | n=32: 1.05 (BOUNDED)
[verdict]   5/5 rules passed -> advancing directly to audit`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 FATAL", ko: "치명 결함 0건" }, statusKind: "st-pass",
        file: "06_report.md",
        title: { en: "Cross-Vendor 10-Point Audit & Report", ko: "타사 모델 10항목 감사 및 증명 보고서" },
        summary: {
          en: "An independent auditor checks hidden exponential terms, overly narrow assumptions, and novelty against Phase 1 survey; a different checker verifies all reported probe counts and ratios.",
          ko: "증명에 참여하지 않은 다른 회사 감사 모델이 숨은 지수 항, 지나치게 좁은 조건, 선행 문헌 대비 새로움을 점검하고 검토 모델이 탐색 건수와 상한 비율을 대조합니다."
        },
        rule: {
          en: "Any fatal audit finding is surfaced at the top of the completion alert before branch approval.",
          ko: "치명적 결함이 있으면 최종 승인 전 완료 알림 맨 앞에 표시됩니다."
        },
        code: `[auditor / rival] logic, scope, tightness, novelty vs 01_recon.md: OK
[checker / rival] probe counts & ratios matched round_2_verdict.json
[slack] completion summary sent`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "BRANCH READY", ko: "브랜치 준비" }, statusKind: "st-gate",
        file: "autoresearch/2026-12-01_logdet",
        title: { en: "Checkpoint 3: Approve Proof Branch", ko: "확인 단계 3: 증명 및 탐색 코드 반영" },
        summary: {
          en: "Approve with y to commit the proof report, counterexample hunter script, and round verdicts as one clean branch.",
          ko: "y로 승인하면 증명 보고서, 반례 탐색 스크립트, 라운드 판정 기록을 원본 저장소의 새 브랜치로 남깁니다."
        },
        rule: {
          en: "Failed rounds and counterexamples are saved verbatim in lessons.md for future runs.",
          ko: "실패한 라운드의 반례와 결함은 lessons.md에 원문 그대로 남아 다음 실행에 반영됩니다."
        },
        code: `[pre-push scan] paths/hostname/tokens/size<=50MB: CLEAN
[git] branch autoresearch/2026-12-01_logdet created (1 commit)`
      }
    ]
  },

  D: {
    track: "D",
    tag: { en: "TRACK D / PAPER REPRODUCTION", ko: "트랙 D / 논문 재현" },
    question: {
      en: "Do the key empirical claims (C1 to C4) from the local paper PDF reproduce in trend and order of magnitude across seeds?",
      ko: "프로젝트 폴더의 논문 PDF에 담긴 핵심 실험 주장(C1~C4)이 여러 시드에서 경향과 자릿수 규모대로 재현되는가?"
    },
    nodes: [
      { short: { en: "Plan", ko: "계획" }, sub: { en: "PDF Path", ko: "PDF 지정" }, gate: false, vendors: ["primary"] },
      { short: { en: "Gate 1", ko: "확인 1" }, sub: { en: "Approve", ko: "계획 승인" }, gate: true, vendors: ["human"] },
      { short: { en: "Claims", ko: "주장추출" }, sub: { en: "2x Readers", ko: "이중 대조" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Pick", ko: "주장선택" }, sub: { en: "C1,C2,C4", ko: "항목 선택" }, gate: true, vendors: ["human"] },
      { short: { en: "Pilot", ko: "파일럿" }, sub: { en: "Per-Claim", ko: "주장 판정" }, gate: false, vendors: ["primary", "rival", "ctrl"] },
      { short: { en: "Gate 2", ko: "확인 2" }, sub: { en: "SHA Lock", ko: "해시 잠금" }, gate: true, vendors: ["human", "ctrl"] },
      { short: { en: "Repro", ko: "재현실행" }, sub: { en: "Run Claims", ko: "시드 검증" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Authors", ko: "저자질문" }, sub: { en: "Questions", ko: "질문 정리" }, gate: false, vendors: ["primary", "ctrl"] },
      { short: { en: "Audit", ko: "감사" }, sub: { en: "10 Checks", ko: "10항목" }, gate: false, vendors: ["rival", "primary"] },
      { short: { en: "Output", ko: "반영" }, sub: { en: "Gate 3 Push", ko: "확인 3" }, gate: true, vendors: ["human", "ctrl"] }
    ],
    steps: [
      {
        id: "Phase 0", perm: "gate", status: { en: "PDF CHECKED", ko: "PDF 확인" }, statusKind: "st-gate",
        file: "00_spec.md",
        title: { en: "Spec with Local Paper PDF", ko: "로컬 논문 PDF 지정 및 계획서 작성" },
        summary: {
          en: "Place the target PDF inside your project folder and set its path in the spec (plus optional author code). Papers are never fetched automatically from the web.",
          ko: "프로젝트 폴더에 논문 PDF를 넣고 계획서에 경로를 적습니다. 저자 코드가 있으면 함께 지정하며 웹에서 논문을 임의로 찾지 않습니다."
        },
        rule: {
          en: "Startup halts before cloning if the specified PDF file is missing.",
          ko: "지정한 PDF 파일이 없으면 복제본을 만들기 전에 즉시 멈춥니다."
        },
        code: `track: D
language: "en"
paper: "papers/hutchpp_2010.09649.pdf"
author_code: ""
budget: { max_iterations: 3, seeds: 3 }`
      },
      {
        id: "Gate 1", perm: "gate", status: { en: "APPROVED", ko: "승인 완료" }, statusKind: "st-gate",
        file: "state.json",
        title: { en: "Checkpoint 1: Isolated Workspace", ko: "확인 단계 1: 격리 작업 공간 준비" },
        summary: {
          en: "Clones the repository outside the project tree, creates an isolated venv, and prepares the workspace before reading the paper.",
          ko: "프로젝트 바깥에 복제본과 실행 전용 가상환경을 준비하고 논문 분석을 시작합니다."
        },
        rule: {
          en: "Startup verifies that reader and cross-reader belong to different vendors.",
          ko: "논문 추출 모델과 원문 대조 모델이 서로 다른 회사인지 시작 전에 검증합니다."
        },
        code: `[workspace] isolated clone ready (branch: autoresearch/2026-12-01_repro)
[preflight] reader != cross_reader: OK`
      },
      {
        id: "Phase 1", perm: "ro", status: { en: "4 CLAIMS FOUND", ko: "주장 4건 추출" }, statusKind: "st-pass",
        file: "01_claims.json",
        title: { en: "PDF Extraction & Dual-Vendor Claim Check", ko: "PDF 텍스트 추출 및 이중 주장 대조" },
        summary: {
          en: "Controller copies the PDF to git-excluded .ar_refs/paper/ and runs pdftotext. First model extracts claims and missing settings; a rival model verifies every field against the paper text.",
          ko: "제어기가 PDF를 git 제외 폴더(.ar_refs/paper/)에 복사하고 텍스트를 추출합니다. 첫 번째 모델이 주장과 누락 설정을 뽑고, 다른 회사 교차 검토 모델이 원문과 하나씩 대조해 바로잡습니다."
        },
        rule: {
          en: "Missing paper details are logged up front so later iterations vary only undocumented settings, and PDFs never enter git commits.",
          ko: "논문에 빠진 설정을 먼저 분리 기록해 두고 PDF 파일은 git 커밋에서 완전히 제외합니다."
        },
        code: `[pdftotext] .ar_refs/paper/hutchpp_2010.09649.pdf -> 01_paper/paper.txt
{"claims": [
  {"id":"C1", "where":"Fig 1a", "paper_value":"O(1/m) decay (c=2)", "missing":[]},
  {"id":"C2", "where":"Fig 1d", "paper_value":"matches Hutch (c=0.5)", "missing":["trials"]},
  {"id":"C3", "where":"Sec 6.2", "paper_value":"Large web graph", "missing":["dataset"]},
  {"id":"C4", "where":"Fig 1",  "paper_value":"Hutch++ > NA-Hutch++", "missing":["c1,c2,c3"]}
]}`
      },
      {
        id: "Gate 1.5", perm: "gate", status: { en: "C1,C2,C4 PICKED", ko: "3건 선택됨" }, statusKind: "st-gate",
        file: "01_claims_selected.json",
        title: { en: "Checkpoint 2: Select Claims to Reproduce", ko: "확인 단계 2: 재현할 논문 주장 선택" },
        summary: {
          en: "Track D skips idea debate and shows the extracted claim list. Press Enter for all, type C1,C2,C4 to skip heavy external dataset C3, or q to stop.",
          ko: "트랙 D는 아이디어 토론 대신 추출된 주장 목록을 보여 줍니다. Enter면 전체, C1,C2,C4처럼 고르면 외부 대규모 데이터가 필요한 C3를 빼고 진행합니다."
        },
        rule: {
          en: "You scope compute budget up front instead of letting agents attempt infeasible tables.",
          ko: "실행 전에 사람이 계산 가능한 주장 범위를 직접 확정합니다."
        },
        code: `> Claims extracted: C1, C2, C3, C4
> User input: C1,C2,C4
[selected] reproducing 3 claims (C3 skipped by user)`
      },
      {
        id: "Phase 3", perm: "rw", status: { en: "CRITERIA READY", ko: "판정 기준 완료" }, statusKind: "st-pass",
        file: "evaluation/metrics.py",
        title: { en: "Pre-Registered Per-Claim Judge & Pilot", ko: "주장별 판정 기준 사전 고정 및 파일럿" },
        summary: {
          en: "Writes per-claim scoring judging guard pass, trend match, and order-of-magnitude scale match before seeing reproduction outputs.",
          ko: "재현 결과를 보기 전에 주장별 정상 실행 여부, 경향 일치, 자릿수 규모 일치 판정 코드를 먼저 작성하고 20줄 이내 쉬운 요약을 생성합니다."
        },
        rule: {
          en: "Exact digit equality is not required; matching trend and order of magnitude across all seeds counts as reproduced.",
          ko: "수치가 소수점까지 같을 필요는 없으며 모든 시드에서 경향과 자릿수 규모가 맞으면 재현됨으로 판정합니다."
        },
        code: `{"claim":"C1", "guard_pass":true, "primary_metric":0.0041,
 "paper_value":0.0045, "trend_ok":true, "scale_ok":true}`
      },
      {
        id: "Gate 2", perm: "gate", status: { en: "SHA-256 LOCKED", ko: "해시 잠금 완료" }, statusKind: "st-gate",
        file: "lock.json",
        title: { en: "Checkpoint 3: Lock Claim Criteria", ko: "확인 단계 3: 판정 코드 확인 및 잠금" },
        summary: {
          en: "Review the plain-language explanation of how each claim is judged. Pressing Enter or y locks the scoring code before main reproduction runs.",
          ko: "주장별 판정 기준 요약을 확인한 뒤 Enter나 y로 승인하면 채점 파일을 잠그고 해시를 기록합니다."
        },
        rule: {
          en: "Prevents loosening scale or trend criteria after seeing a failing claim.",
          ko: "재현이 안 되는 주장을 본 뒤 판정 기준을 느슨하게 고치는 일을 막습니다."
        },
        code: `[lock] evaluation/metrics.py locked read-only (state.json#locks)
[ready] launching reproduction loop for C1, C2, C4`
      },
      {
        id: "Phase 4", perm: "rw", status: { en: "2/3 REPRODUCED", ko: "3건 중 2건 재현" }, statusKind: "st-warn",
        file: "04_main/reproduction.md",
        title: { en: "Multi-Seed Claim Reproduction Loop", ko: "다중 시드 논문 설정 재현 루프" },
        summary: {
          en: "Iteration 1 runs all selected claims under exact paper settings. Follow-up runs revisit only unmatched claims by checking undocumented details without curve-fitting to paper numbers.",
          ko: "첫 회차는 논문에 적힌 설정 그대로 실행합니다. 맞지 않은 주장만 뒤 회차에서 논문에 빠진 설정을 확인하며 다시 시험하되, 논문 수치에 억지로 맞추는 탐색은 금지합니다."
        },
        rule: {
          en: "If compute requires scaling down a claim, reduced.txt marks it transparently as 'Reproduced (reduced scale)'.",
          ko: "자원 한계로 규모를 줄인 주장은 reduced.txt를 남겨 '재현됨 (규모 축소)'로 분명히 구분합니다."
        },
        code: `| Claim | Seeds | trend_ok | scale_ok | Verdict               |
|-------|-------|----------|----------|-----------------------|
| C1    | 3/3   | true     | true     | Reproduced            |
| C2    | 3/3   | true     | true     | Reproduced (reduced)  |
| C4    | 3/3   | false    | false    | Not reproduced        |`
      },
      {
        id: "Phase 4.5", perm: "ro", status: { en: "QUESTIONS READY", ko: "저자 질문 완료" }, statusKind: "st-pass",
        file: "04_main/questions_for_authors.md",
        title: { en: "Targeted Questions for Authors", ko: "미재현 주장 저자 질문서 정리" },
        summary: {
          en: "Skips unseen holdout testing (targets are already published) and compiles tried settings, actual discrepancies, likely missing details, and 1 to 2 short questions per failed claim.",
          ko: "논문 공개 수치가 목표라 별도 최종 시험은 건너뛰고, 재현되지 않은 주장마다 시도한 설정, 실제 차이, 누락된 것으로 추정되는 세부 정보와 짧은 질문 1~2개를 정리합니다."
        },
        rule: {
          en: "Author questions attach directly to the completion alert for immediate follow-up.",
          ko: "정리된 저자 질문은 완료 알림에 바로 첨부되어 메일이나 이슈 문의에 곧바로 쓸 수 있습니다."
        },
        code: `## Claim C4 (Fig 1: Hutch++ vs NA-Hutch++)
- Tried: paper matrix spectrum with default constant splits.
- Missing detail: exact (c1, c2, c3) query-split ratios used in Fig 1.
- Question: Which (c1, c2, c3) split values were used for NA-Hutch++?`
      },
      {
        id: "Phase 5", perm: "ro", status: { en: "0 FATAL", ko: "치명 결함 0건" }, statusKind: "st-pass",
        file: "06_report.md",
        title: { en: "Cross-Vendor 10-Point Audit & Report", ko: "타사 모델 10항목 감사 및 재현 보고서" },
        summary: {
          en: "Rival auditors verify no paper-fitting occurred, criteria were fair, and reduced-scale caveats were disclosed; another checker verifies all numbers.",
          ko: "다른 회사 감사 모델이 수치 끼워맞추기가 없었는지, 규모 축소 사실이 빠짐없이 명시되었는지 확인하고 검토 모델이 보고서 수치를 대조합니다."
        },
        rule: {
          en: "Every claim verdict in 06_report.md must match reproduction.md across all seeds.",
          ko: "보고서의 주장별 판정은 reproduction.md의 전 시드 결과와 일치해야 합니다."
        },
        code: `[auditor / rival] 10/10 checks -> no paper-fitting, reduced scale disclosed
[checker / rival] 24/24 numbers verified against reproduction.md
[slack] completion summary + author questions sent`
      },
      {
        id: "Gate 3", perm: "gate", status: { en: "BRANCH READY", ko: "브랜치 준비" }, statusKind: "st-gate",
        file: "autoresearch/2026-12-01_repro",
        title: { en: "Checkpoint 4: Approve Branch", ko: "확인 단계 4: 재현 결과 브랜치 반영" },
        summary: {
          en: "Type y to create one clean branch containing reproduction code, claim verdicts, and questions_for_authors.md while keeping the local PDF excluded.",
          ko: "y로 승인하면 로컬 논문 PDF는 제외한 채 재현 코드, 주장별 판정표, 저자 질문서를 새 브랜치 커밋 하나로 남깁니다."
        },
        rule: {
          en: "Local PDFs inside .ar_refs/ are excluded from git commits and pushes.",
          ko: "로컬 논문 PDF는 git 커밋과 push에 포함되지 않습니다."
        },
        code: `[pre-push scan] paths/hostname/tokens/size<=50MB: CLEAN
[git] branch autoresearch/2026-12-01_repro created (.ar_refs excluded)`
      }
    ]
  }
};

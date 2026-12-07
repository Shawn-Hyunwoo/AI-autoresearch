/* End-to-end run records (EN / KO) grounded in published AI-autoresearch-demos logs.
   Ordered A1 -> A2 -> B -> C -> D to match the main overview page. */

window.AR_DEMOS_I18N = {
  en: {
    page_title: "Real runs | AI-autoresearch",
    skip: "Skip to content",
    nav_workflow: "Workflow",
    nav_tracks: "Tracks",
    nav_safeguards: "Safeguards",
    nav_quickstart: "Quick start",

    hero_title: "Real runs, audit findings, and outcomes",
    hero_sub: "All numbers below are grounded in published run logs in AI-autoresearch-demos (ratios are derived from raw tables), including rejected proposals and audit-flagged flaws.",
    hero_repo_btn: "Open runs repository",
    hero_back_btn: "Overview",

    stat_runs_lbl: "Completed runs",
    stat_runs_sub: "All 4 tracks: A (2), B, C, D",
    stat_calls_lbl: "Total model calls",
    stat_calls_sub: "45 Claude, 31 Gemini, 13 Codex",
    stat_fatal_lbl: "Fatal flaws flagged",
    stat_fatal_sub: "Caught by auditors, all 6 accepted",
    stat_fixes_lbl: "Report auto-fixes",
    stat_fixes_sub: "+1 logged unapplied in Track B",

    ov_title: "Run summary across Tracks A to D",
    ov_sub: "Click any row to jump directly to its scored results table, audit findings, and GitHub artifacts below. Compute time excludes human checkpoint wait.",
    ov_col_track: "Track / Run",
    ov_col_result: "Key outcome",
    ov_col_audit: "Fatal flaws",
    ov_col_checks: "Auto-fixes",
    ov_col_cost: "Calls / Compute",
    ov_inspect: "Inspect",

    det_title: "Scored tables, audit findings, and raw files",

    lbl_verdict: "Summary",
    lbl_roles: "Roles and checkpoints",
    lbl_calls: "Model calls",
    lbl_elapsed: "Compute time (excl. wait)",
    lbl_run_id: "Run ID",
    lbl_fatal: "Fatal flaws flagged",
    lbl_checker: "Report auto-fixes",
    lbl_results_table: "Controller-scored results",
    lbl_audit_block: "Audit findings and numeric check",
    btn_diff: "Compare diff",
    btn_report: "Full report",
    btn_audit: "Audit log",
    btn_raw: "Raw scores",
    btn_checker: "Checker log",
    btn_questions: "Author questions",

    cta_title: "Run this workflow on your own repository",
    cta_desc: "Start from one research question, approve the locked scoring harness, and review the audited branch diff.",
    cta_start: "Go to quick start",
    cta_wf: "View workflow walkthrough",

    footer_license: "MIT License",
    footer_home: "Overview",
    footer_demos: "Runs repo",
    footer_design: "Design doc (KO)"
  },

  ko: {
    page_title: "실제 실행 | AI-autoresearch",
    skip: "본문으로 이동",
    nav_workflow: "워크플로우",
    nav_tracks: "트랙",
    nav_safeguards: "신뢰 장치",
    nav_quickstart: "시작하기",

    hero_title: "실제 실행 수치, 감사 지적, 최종 결과",
    hero_sub: "아래 수치는 AI-autoresearch-demos에 공개된 실행 로그를 기준으로 정리했습니다(배수는 원본 표에서 산출). 기각된 제안과 감사에서 잡힌 결함도 그대로 실었습니다.",
    hero_repo_btn: "실행 기록 저장소 열기",
    hero_back_btn: "메인으로",

    stat_runs_lbl: "완료된 실행",
    stat_runs_sub: "전 트랙 완료: A(2건), B, C, D",
    stat_calls_lbl: "총 모델 호출",
    stat_calls_sub: "Claude 45, Gemini 31, Codex 13",
    stat_fatal_lbl: "적발된 치명 결함",
    stat_fatal_sub: "감사가 지적, 6건 모두 작성 모델 인정",
    stat_fixes_lbl: "보고서 자동 교정",
    stat_fixes_sub: "트랙 B 미적용 지적 1건 별도 기록",

    ov_title: "트랙 A~D 실제 실행 요약",
    ov_sub: "행을 누르면 아래의 제어기 채점 표, 감사 지적, GitHub 원본 링크로 바로 이동합니다. 계산 시간은 사람 확인 대기 시간을 뺀 값입니다.",
    ov_col_track: "트랙 / 실행",
    ov_col_result: "핵심 결과",
    ov_col_audit: "치명 결함",
    ov_col_checks: "자동 교정",
    ov_col_cost: "호출 / 계산",
    ov_inspect: "보기",

    det_title: "제어기 채점 표, 감사 지적, 원본 파일",

    lbl_verdict: "결과 요약",
    lbl_roles: "실제 모델 배정 및 확인 단계",
    lbl_calls: "모델 호출",
    lbl_elapsed: "계산 시간 (대기 제외)",
    lbl_run_id: "실행 ID",
    lbl_fatal: "적발된 치명 결함",
    lbl_checker: "보고서 자동 교정",
    lbl_results_table: "제어기 채점 결과",
    lbl_audit_block: "감사 지적 및 수치 대조",
    btn_diff: "코드 Diff",
    btn_report: "최종 보고서",
    btn_audit: "감사 원문",
    btn_raw: "원본 점수표",
    btn_checker: "검토 로그",
    btn_questions: "저자 질문",

    cta_title: "내 저장소에서 직접 실행해 보기",
    cta_desc: "연구 질문 하나로 시작해 잠긴 채점 기준을 승인하고 감사까지 마친 브랜치 Diff를 받아 보세요.",
    cta_start: "시작하기 안내",
    cta_wf: "워크플로우 보기",

    footer_license: "MIT 라이선스",
    footer_home: "메인 소개",
    footer_demos: "실행 기록 저장소",
    footer_design: "설계 문서 (한국어)"
  }
};

window.AR_DEMOS_RUNS = [
  {
    id: "track-a-general",
    code: "A1",
    branch: "autoresearch/track-a-general",
    runId: "2026-12-01_mc_variance",
    status: "done",
    shortLabel: { en: "Track A: Monte Carlo", ko: "트랙 A: 일반 몬테카를로" },
    title: {
      en: "Track A (General): High-Dimensional Variance-Reduced Monte Carlo",
      ko: "트랙 A (일반): 고차원 적분 분산 감소 몬테카를로 비교"
    },
    question: {
      en: "At an identical evaluation budget (n_samples), across which regimes do variance-reduction methods beat plain Monte Carlo and scrambled Sobol' QMC, and where do they lose?",
      ko: "같은 함수 계산 예산에서 분산 감소 기법들은 기본 몬테카를로와 Sobol' 준몬테카를로 대비 어느 구간에서 유리하고 어느 구간에서 불리한가?"
    },
    overviewResult: {
      en: "78/78 unseen cases passed; scrambled Sobol' + OLS control (BASE_6_RQMC) led 6/7 regimes (0.00754 vs 0.977), both proposals lost to controls",
      ko: "미사용 최종 78/78 통과, BASE_6_RQMC가 7개 중 6개 구간 1위(0.00754 대 0.977), 새 제안 2종 모두 기준선에 패배"
    },
    verdict: {
      en: "Across all 78 unseen final-holdout cases (normalized RMSE where 1.0 = plain MC, lower is better), scrambled Sobol' paired with a single-net least-squares control variate (BASE_6_RQMC) led 6 of 7 regimes (49x to 2,318x lower error than plain MC). As the report notes, that gap comes largely from exact polynomial/cosine cancellation on oscillatory_sum; on the other 6 families BASE_6_RQMC nearly matched BASE_2 while costing 9.4x to 19x more runtime on the main and large regimes (audit). On osc_phase, mirrored Sobol' pairs (BASE_3_sobol) led at 0.154. Both new proposals failed to beat simpler controls: D1_B_sobol lost to BASE_3_sobol, and D2_A triggered its pre-registered rejection rule.",
      ko: "미사용 최종 평가 78개 케이스(기본 MC 오차 = 1.0, 낮을수록 우수)에서 전체 표본에 최소제곱 제어변량을 결합한 Sobol'(BASE_6_RQMC)이 7개 중 6개 구간 1위를 차지했습니다(기본 MC 대비 49배~2,318배 낮은 오차). 보고서에서 밝혔듯 이 격차는 oscillatory_sum 계열의 기저 일치 효과 덕분이며, 나머지 6개 계열에서는 BASE_2와 거의 비슷하면서 주요 대형 구간에서 실행 시간이 9.4~19배 더 들었습니다(감사 확인). 진동 구간(osc_phase)에서는 대칭 쌍 Sobol'(BASE_3_sobol)이 0.154로 1위에 올랐습니다. 새 제안 2종은 단순 기준선을 넘지 못해 D1_B_sobol은 BASE_3_sobol에 밀렸고 D2_A는 미리 정한 기각 조건에 걸려 폐기되었습니다."
    },
    rolesLine: {
      en: "Writer & Reporter: Claude | Auditors: Gemini (agy), Codex | Checker: Gemini (agy) | Human checkpoints: 3",
      ko: "작성 및 보고: Claude | 감사: Gemini(agy), Codex | 검토: Gemini(agy) | 사람 확인: 3회"
    },
    calls: { total: 20, detail: "Claude 10, Gemini 7, Codex 3" },
    elapsed: { en: "95.3 min", ko: "95.3분" },
    fatalCount: 0,
    fatalSummary: { en: "0 fatal", ko: "0건" },
    checkerCount: 6,
    checkerSummary: { en: "6 applied", ko: "6건 적용" },
    tableSource: "04_main/final_test.md (seeds 1000..1002, normalized RMSE, lower=better)",
    tableNote: {
      en: "Showing 4 of 7 regimes (main, dim_low, dim_high, osc_phase); budget_small, budget_large, and budget_nonpow2 are in final_test.md.",
      ko: "전체 7개 구간 중 대표 4개 구간만 보여 줍니다. 나머지 3개 예산 구간 수치는 원본 final_test.md에 있습니다."
    },
    tableCols: {
      en: ["Method", "main", "dim_low", "dim_high", "osc_phase", "Outcome"],
      ko: ["방법", "main", "저차원", "고차원", "진동 구간", "결과"]
    },
    tableRows: [
      { cells: ["BASE_1 (plain MC)", "0.977", "0.981", "0.983", "0.976", { en: "Reference (~1.0)", ko: "기준선 (약 1.0)" }] },
      { cells: ["BASE_2 (scrambled Sobol')", "0.0149", "0.000711", "0.0369", "0.259", { en: "Strong QMC baseline", ko: "기본 QMC 기준선" }] },
      {
        highlight: "pass",
        cells: ["BASE_6_RQMC (Sobol' + OLS)", "0.00754", "0.000423", "0.0156", "0.259", { en: "Best in 6/7 regimes", ko: "7개 중 6개 구간 1위" }]
      },
      {
        highlight: "pass",
        cells: ["BASE_3_sobol (mirrored Sobol')", "0.0265", "0.00223", "0.0558", "0.154", { en: "Best in osc_phase", ko: "진동 구간 1위" }]
      },
      {
        highlight: "warn",
        cells: ["D1_B_sobol (proposal 1)", "0.111", "0.00624", "0.422", "0.174", { en: "Lost to BASE_3_sobol", ko: "단순 대칭 짝에 패배" }]
      },
      {
        highlight: "warn",
        cells: ["D2_A (proposal 2)", "0.0549", "0.00725", "0.0951", "0.351", { en: "Rejected by rule", ko: "기각 조건 충족" }]
      }
    ],
    audits: [
      {
        kind: "clean",
        who: "Auditors: Gemini (agy) & Codex",
        badge: { en: "0 fatal", ko: "치명 0건" },
        text: {
          en: "Both auditors confirmed all scored holdout cases passed guard (Auditor 1 counted 76, Auditor 2 counted 78; checker corrected the draft total to 78), verified iteration 4 isolated Sobol' base-point controls for D1_B, and flagged the oscillatory_sum dictionary overlap plus 9.5x to 37x wall-clock overhead across the three control-variate methods.",
          ko: "두 감사 모델 모두 최종 평가 전 항목이 guard를 통과한 점과 4회차 Sobol' 표본 점 대조군 보완을 확인했습니다(감사 1은 76건, 감사 2는 78건으로 셌고 검토기가 초안을 78건으로 교정). oscillatory_sum 기저 중첩과 제어변량 3종의 9.5~37배 시간 비용도 함께 짚었습니다."
        }
      },
      {
        kind: "check",
        who: "Checker: Gemini (agy)",
        badge: { en: "6 auto-fixes", ko: "6건 적용" },
        text: {
          en: "Auto-patched 6 numeric and wording errors in the draft report: total case count (76 -> 78), BASE_2 vs BASE_1 ratio range (13-1380x -> 3.8-1380x), example RMSE rounding (0.004 -> 0.005), D1_B@osc_phase exception, and digit-agreement wording.",
          ko: "초안 보고서에서 총 케이스 수(76 -> 78), 배수 범위(13~1380배 -> 3.8~1380배), RMSE 예시 반올림(0.004 -> 0.005), D1_B@osc_phase 예외 등 6건의 수치 및 서술 오기를 자동 교정했습니다."
        }
      }
    ],
    links: {
      diff: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/compare/main...autoresearch/track-a-general",
      report: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-general/track-a-general/research_runs/2026-12-01_mc_variance/06_report.md",
      audit: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-general/track-a-general/research_runs/2026-12-01_mc_variance/05_audit.md",
      raw: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-general/track-a-general/research_runs/2026-12-01_mc_variance/04_main/final_test.md",
      checker: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-general/track-a-general/research_runs/2026-12-01_mc_variance/05_audit/report_check.md"
    }
  },

  {
    id: "track-a-quantum",
    code: "A2",
    branch: "autoresearch/track-a-quantum",
    runId: "2026-12-01_noisy_vqc",
    status: "done",
    shortLabel: { en: "Track A: Quantum VQC", ko: "트랙 A: 양자 분류기" },
    title: {
      en: "Track A (Quantum): Finite-Shot Noisy 4-6 Qubit VQC vs Classical Surrogates",
      ko: "트랙 A (양자): 유한 샷과 노이즈 아래 4~6큐빗 양자 분류기 비교"
    },
    question: {
      en: "Under finite shots (256, 1024) and depolarizing noise (p=0.01), do variational quantum classifiers beat tuned classical kernel and Fourier surrogates?",
      ko: "유한 샷(256, 1024)과 탈분극 노이즈(p=0.01) 환경에서 변분 양자 분류기가 잘 튜닝된 고전 커널과 푸리에 대리 모델을 앞서는가?"
    },
    overviewResult: {
      en: "Classical D2_A 0.970 vs 4 main prior-free quantum models 0.680-0.757 (n=6); auditors flagged 3 fatal methodology flaws",
      ko: "6큐빗 고전 D2_A 0.970 대 사전정보 없는 주요 양자 0.680~0.757, 감사가 치명 결함 3건 적발"
    },
    verdict: {
      en: "No tested quantum classifier beat the classical surrogates. On the unseen 6-qubit holdout (200 train), classical group-sparse Fourier logistic regression (D2_A) scored 0.970 accuracy, ahead of the 4 main prior-free quantum models (D1_A, D2_C_all, BASE_8, BASE_7) by 21 to 29 percentage points (additional ablation controls scored 0.647 to 0.667). Cross-vendor auditors flagged 3 fatal flaws in the initial comparisons, leading the report writer to retract the Bell shot-efficiency and entanglement-advantage claims.",
      ko: "시험한 어떤 양자 분류기도 고전 대리 모델을 넘지 못했습니다. 6큐빗 미사용 최종 평가(학습 200개)에서 고전 군-희소 푸리에 모델(D2_A)이 정확도 0.970을 기록해 사전정보 없는 주요 양자 모델 4종(D1_A, D2_C_all, BASE_8, BASE_7)을 21~29%p 앞섰습니다(별도 양자 대조군은 0.647~0.667). 타사 감사가 초기 비교의 치명 결함 3건을 찾아냈고 작성 모델이 이를 받아들여 Bell 샷 효율 우위와 얽힘 효과 주장을 모두 철회했습니다."
    },
    calls: { total: 20, detail: "Claude 10, Gemini 7, Codex 3" },
    rolesLine: {
      en: "Writer & Reporter: Claude | Auditors: Gemini (agy), Codex | Checker: Gemini (agy) | Human checkpoints: 3 | Resumed once (builder timeout)",
      ko: "작성 및 보고: Claude | 감사: Gemini(agy), Codex | 검토: Gemini(agy) | 사람 확인: 3회 | 1회 재개(builder 시간 초과)"
    },
    elapsed: { en: "61.8 min", ko: "61.8분" },
    fatalCount: 3,
    fatalSummary: { en: "3 flagged and accepted", ko: "3건 적발, 인정" },
    checkerCount: 1,
    checkerSummary: { en: "1 applied", ko: "1건 적용" },
    tableSource: "04_main/final_test.md (1024 shots, seeds 1000..1002, accuracy, higher=better)",
    tableNote: {
      en: "Additional noisy and ablation controls (including 0.647 to 0.667 quantum controls at n=6) are listed in full in final_test.md.",
      ko: "노이즈 조건과 추가 양자 대조군(6큐빗 0.647~0.667 포함) 전체 표는 원본 final_test.md에 있습니다."
    },
    tableCols: {
      en: ["Model", "n=4 (200)", "n=6 (200)", "n=6 (120)", "Category"],
      ko: ["모델", "4큐빗 (200)", "6큐빗 (200)", "6큐빗 (120)", "구분"]
    },
    tableRows: [
      {
        highlight: "pass",
        cells: ["D2_A (Group-Sparse Fourier)", "0.933", "0.970", "0.940", { en: "Classical (no prior)", ko: "고전 (사전정보 없음)" }]
      },
      { cells: ["D1_A (Bell readout)", "0.873", "0.757", "0.700", { en: "Quantum (no prior)", ko: "양자 (사전정보 없음)" }] },
      { cells: ["D2_C_all (all matchings)", "0.873", "0.723", "0.707", { en: "Quantum (no prior)", ko: "양자 (사전정보 없음)" }] },
      { cells: ["BASE_8 (projected kernel)", "0.717", "0.707", "0.677", { en: "Quantum kernel", ko: "양자 커널" }] },
      { cells: ["BASE_7 (fidelity kernel)", "0.700", "0.680", "-", { en: "Quantum kernel", ko: "양자 커널" }] },
      {
        highlight: "warn",
        cells: ["D2_C vs D2_C_twin (prior)", "0.937 / 0.960", "0.890 / 0.907", "0.860 / 0.870", { en: "Generator pairing prior (classical wins)", ko: "생성기 짝 사전정보 (고전 우세)" }]
      }
    ],
    audits: [
      {
        kind: "fatal",
        who: "Auditor 1: Gemini (agy)",
        badge: { en: "Fatal accepted", ko: "치명 지적 인정" },
        text: {
          en: "Found that D1_A_local repeated identical local Pauli bases across matchings (12 vs 8 distinct settings at n=4; 120 vs 32 at n=6), wasting 33% to 73% of shots. The writer retracted the +11.7 pp Bell-readout shot-efficiency claim.",
          ko: "D1_A_local 대조군이 중복 Pauli 기저를 반복 측정해 샷을 33%(n=4)~73%(n=6) 낭비한 버그를 찾아냈습니다. 작성 모델이 Bell 측정의 샷 효율 우위(+11.7%p) 주장을 철회했습니다."
        }
      },
      {
        kind: "fatal",
        who: "Auditor 2: Codex",
        badge: { en: "2 fatal accepted", ko: "치명 2건 인정" },
        text: {
          en: "Found (1) D1_A_twin was mislabeled as an accuracy upper bound despite D1_A beating it on validation (0.843 vs 0.820), and (2) D2_C used the data generator's exact pairing while its same-pair classical twin still scored higher (0.907 vs 0.890 at n=6), ruling out an entanglement claim.",
          ko: "결함 두 건을 지적했습니다. 먼저 검증에서 D1_A(0.843)가 D1_A_twin(0.820)을 앞섰는데도 상한선으로 잘못 적힌 점을 짚었습니다. 또 D2_C가 데이터 생성기의 짝 정보를 그대로 쓰고도 대응 고전 모델(D2_C_twin, 0.907)보다 낮았던 점을 지적했고, 작성 모델이 이를 받아들여 얽힘 효과 주장을 철회했습니다."
        }
      },
      {
        kind: "check",
        who: "Checker: Gemini (agy)",
        badge: { en: "1 auto-fix", ko: "1건 적용" },
        text: {
          en: "Fixed the 6-qubit gap summary across the 4 main prior-free quantum models from '21 to 25 pp' to '21 to 29 pp' to include BASE_7 (0.680 vs D2_A 0.970).",
          ko: "사전정보 없는 주요 양자 모델 4종의 6큐빗 격차 범위를 BASE_7(0.680) 기준에 맞춰 '21~25 pp'에서 '21~29 pp'로 자동 교정했습니다."
        }
      }
    ],
    links: {
      diff: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/compare/main...autoresearch/track-a-quantum",
      report: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-quantum/track-a-quantum/research_runs/2026-12-01_noisy_vqc/06_report.md",
      audit: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-quantum/track-a-quantum/research_runs/2026-12-01_noisy_vqc/05_audit.md",
      raw: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-quantum/track-a-quantum/research_runs/2026-12-01_noisy_vqc/04_main/final_test.md",
      checker: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-a-quantum/track-a-quantum/research_runs/2026-12-01_noisy_vqc/05_audit/report_check.md"
    }
  },

  {
    id: "track-b-spmv",
    code: "B",
    branch: "autoresearch/track-b-spmv",
    runId: "2026-12-01_spmv_speedup",
    status: "done",
    shortLabel: { en: "Track B: SpMV Speedup", ko: "트랙 B: SpMV 최적화" },
    title: {
      en: "Track B: CSR Sparse Diffusion Kernel Optimization",
      ko: "트랙 B: CSR 희소 행렬 확산 커널 최적화"
    },
    question: {
      en: "Accelerate a pure-Python CSR sparse matrix-vector diffusion kernel while keeping float64 error within 1e-12.",
      ko: "최대 절대 오차 1e-12 이내를 지키면서 순수 파이썬 CSR 희소 행렬 확산 커널의 실행 시간을 얼마나 줄일 수 있는가?"
    },
    overviewResult: {
      en: "462.456 ms -> 1.531 ms (99.669% faster, ~302x); tiny-alpha overflow caught by auditor",
      ko: "462.456 ms -> 1.531 ms (99.669% 단축, 약 302배), 극소 alpha 오버플로 감사 적발"
    },
    verdict: {
      en: "Direct 6-round alternating confirmation cut median runtime from 462.456 ms to 1.531 ms (99.669% faster, ~302x) using a zero-copy SciPy CSR kernel, 4-thread row slicing, and a reusable thread pool. Auditor 2 (Codex) caught a division overflow at tiny alpha values missed by the test suite; the report writer accepted the finding and narrowed the accuracy guarantee to tested parameter ranges.",
      ko: "원본과 최종 코드를 6회 교대 비교한 결과 복사 없는 SciPy CSR 커널 교체, 4스레드 행 분할, 재사용 스레드 풀로 중앙값 실행 시간을 462.456 ms에서 1.531 ms로 99.669%(약 302배) 줄였습니다. 테스트 세트가 놓친 극소 alpha 나눗셈 오버플로를 감사 2(Codex)가 잡아내자 작성 모델이 이를 인정하고 정확도 보장 범위를 검증된 파라미터 구간으로 좁혔습니다."
    },
    calls: { total: 17, detail: "Claude 9, Gemini 6, Codex 2" },
    rolesLine: {
      en: "Writer & Reporter: Claude | Auditors: Gemini (agy), Codex | Checker: Gemini (agy) | Human checkpoints: 3",
      ko: "작성 및 보고: Claude | 감사: Gemini(agy), Codex | 검토: Gemini(agy) | 사람 확인: 3회"
    },
    elapsed: { en: "31.2 min", ko: "31.2분" },
    fatalCount: 1,
    fatalSummary: { en: "1 flagged and accepted", ko: "1건 적발, 인정" },
    checkerCount: 0,
    checkerSummary: { en: "0 applied (1 logged)", ko: "0건 적용 (1건 기록)" },
    tableSource: "04_main/results.tsv & 04_main/B_confirm.md",
    tableNote: {
      en: "Each iteration change (%) compares against a fresh paired alternating baseline measured in that same round (so B3 -1.46% is vs B3's paired baseline, not B2's 1.824 ms). B0 (466.794 ms) is the initial solo run; 462.456 ms is the 6-round direct confirmation median.",
      ko: "각 회차의 변화율(%)은 해당 라운드에서 함께 다시 잰 직전 최고치 대비 값입니다(B3의 -1.46%도 B2 단독 값이 아닌 B3 교대 기준선 대비). B0(466.794 ms)는 초기 단독 측정, 462.456 ms는 최종 6회 직접 비교 중앙값입니다."
    },
    tableCols: {
      en: ["Stage", "Decision", "Median (ms)", "Paired Change", "Summary"],
      ko: ["단계", "판정", "중앙값 (ms)", "교대 변화율", "요약"]
    },
    tableRows: [
      { cells: ["B0 (initial)", "keep", "466.794", "-", { en: "Original pure-Python loop", ko: "수정 전 순수 파이썬 반복문" }] },
      { cells: ["B1", "keep", "2.678", "+99.42%", { en: "Zero-copy SciPy CSR kernel", ko: "복사 없는 SciPy CSR 커널 교체" }] },
      { cells: ["B2", "keep", "1.824", "+31.88%", { en: "4-thread balanced row blocks", ko: "4스레드 행 균등 분할 병렬화" }] },
      {
        highlight: "warn",
        cells: ["B3", "discard", "1.881", "-1.46%", { en: "Exact order reorder (slower, reverted)", ko: "연산 순서 재정렬 (느려져 되돌림)" }]
      },
      { cells: ["B4", "keep", "1.490", "+18.46%", { en: "Reusable worker thread pool", ko: "모듈 수준 재사용 스레드 풀" }] },
      {
        highlight: "pass",
        cells: [
          { en: "Direct Confirm (6 rounds)", ko: "최종 직접 비교 (6회 교대)" },
          "PASS",
          "462.456 -> 1.531",
          "+99.669% (~302x)",
          { en: "Original vs Final head-to-head", ko: "원본 대 최종 코드 직접 교대 측정" }
        ]
      }
    ],
    audits: [
      {
        kind: "fatal",
        who: "Auditor 2: Codex",
        badge: { en: "Fatal accepted", ko: "치명 지적 인정" },
        text: {
          en: "Caught that (1 - alpha) / alpha in src/spmv.py overflows at valid tiny positive alpha values (near float64 subnormals) while the reference formula stays finite. The writer accepted the flaw and narrowed the accuracy scope.",
          ko: "src/spmv.py의 (1 - alpha) / alpha 계산식이 유효한 극소 양의 alpha에서 오버플로하는 결함을 찾아냈습니다. 작성 모델이 이를 인정하고 정확도 보장 범위를 줄였습니다."
        }
      },
      {
        kind: "check",
        who: "Checker: Gemini (agy)",
        badge: { en: "0 applied (1 logged)", ko: "미적용 1건 기록" },
        text: {
          en: "All timing numbers matched raw logs. Flagged 1 attribution error (candidate rejection rule cited from 00_spec.md instead of 02_selected.json); auto-patch did not apply because the quoted string did not match verbatim, so the note was appended verbatim under the Verification Log in 06_report.md (0 edits applied).",
          ko: "모든 측정 수치는 원본 로그와 일치했습니다. 후보 기각 조건 출처 오기(00_spec.md -> 02_selected.json) 1건을 지적했으나 원문 문자열이 달라 자동 치환은 0건 적용되었고 해당 지적은 06_report.md 하단 검토 기록에 원문 그대로 붙었습니다."
        }
      }
    ],
    links: {
      diff: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/compare/main...autoresearch/track-b-spmv",
      report: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-b-spmv/track-b-spmv/research_runs/2026-12-01_spmv_speedup/06_report.md",
      audit: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-b-spmv/track-b-spmv/research_runs/2026-12-01_spmv_speedup/05_audit.md",
      raw: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-b-spmv/track-b-spmv/research_runs/2026-12-01_spmv_speedup/04_main/B_confirm.md",
      checker: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-b-spmv/track-b-spmv/research_runs/2026-12-01_spmv_speedup/05_audit/report_check.md"
    }
  },

  {
    id: "track-c-theorem",
    code: "C",
    branch: "autoresearch/track-c-theorem",
    runId: "2026-12-01_logdet_gap_bound",
    status: "done",
    shortLabel: { en: "Track C: Theorem Bound", ko: "트랙 C: 정리 증명" },
    title: {
      en: "Track C: Exact Finite-n Upper & Lower Bounds on the SPD Log-Det Jensen Gap",
      ko: "트랙 C: 대칭 양정치 행렬 로그 행렬식 젠센 간극의 유한 차원 정확 상계 증명"
    },
    question: {
      en: "Given eigenvalues in [m, M] with known mean mu and variance v, can we prove an exact finite-n bound on G(A) = log(mu) - (1/n) log det(A) strictly tighter than classical continuous bounds?",
      ko: "유한 차원 SPD 행렬의 고윳값이 [m, M] 안에 있고 평균과 분산이 주어졌을 때 기존 연속 상계보다 엄밀히 좁은 닫힌 상계를 증명할 수 있는가?"
    },
    overviewResult: {
      en: "Closed-form B_n and B_n_low proved; Round 2 logic_sound=true, 0 counterexamples (266+833 probes), tightness_ok=false flagged as major",
      ko: "유한 n 정확 상계 B_n, 하계 B_n_low 증명, 2차 반례 0건 및 logic_sound=true, tightness_ok=false 중대 지적"
    },
    verdict: {
      en: "Using cubic polynomial root-perturbation (preserving mean and variance while strictly lowering determinant), the prover derived exact finite-n maximum B_n and minimum B_n_low in closed form, strictly tightening the classical Bai-Golub continuous bound B_v. Round 1 refutation caught 2 flaws (m -> 0 divergence and replication scaling); Round 2 proved both properties and passed proof soundness (logic_sound=true) with 0 counterexamples across all 4 probe categories, while the automated bound-tightness flag (tightness_ok) stayed false under replication and was raised as a major audit finding.",
      ko: "3차 다항식 근 섭동 논증으로 유한 차원 정확 최댓값 B_n과 최솟값 B_n_low의 닫힌 공식을 유도해 기존 Bai-Golub 연속 상계 B_v를 엄밀히 좁혔습니다. 1차 반박이 m -> 0 발산과 복제 배증 허점 2건을 잡아내자 2차에서 두 성질을 명제로 보강해 논리 건전성(logic_sound=true)과 4범주 반례 0건을 통과했습니다. 다만 차원 배증 시 비율이 수렴하면서 미세하게 늘어나는 특성 때문에 자동 상한 정밀도 플래그(tightness_ok)는 false로 남아 감사에서 중대 지적으로 올라왔습니다."
    },
    calls: { total: 18, detail: "Claude 7, Gemini 7, Codex 4" },
    rolesLine: {
      en: "Prover & Reporter: Claude | Refuter: Codex | Auditors: Gemini (agy) x2 (Auditor 2 via Codex call-limit fallback) | Checker: Gemini (agy) | Human checkpoints: 4",
      ko: "증명 및 보고: Claude | 반박: Codex | 감사: Gemini(agy) 2회(감사 2는 Codex 호출 상한 폴백) | 검토: Gemini(agy) | 사람 확인: 4회"
    },
    elapsed: { en: "58.2 min", ko: "58.2분" },
    fatalCount: 0,
    fatalSummary: { en: "0 fatal", ko: "0건" },
    checkerCount: 5,
    checkerSummary: { en: "5 applied", ko: "5곳 적용" },
    tableSource: "04_main/round_2_verdict.json & 06_report.md (replicated (1,2,3,4))",
    tableNote: {
      en: "logic_sound = formal proof validity; tightness_ok = automated non-increasing ratio test as dimension n doubles.",
      ko: "logic_sound는 증명 논리 건전성, tightness_ok는 차원 n을 두 배씩 키울 때 상한 비율이 커지지 않는지 보는 자동 검사입니다."
    },
    tableCols: {
      en: ["Check / Dimension", "Value", "Detail"],
      ko: ["검증 항목 / 차원", "값", "세부 내용"]
    },
    tableRows: [
      {
        highlight: "warn",
        cells: [{ en: "Round 1 Refutation", ko: "1차 반박 판정" }, "logic_sound: false", { en: "833 probes, 0 counterexamples, 2 flaws caught", ko: "833건 반례 0건, 논리 허점 2건 적발" }]
      },
      {
        highlight: "pass",
        cells: [{ en: "Round 2 Refutation", ko: "2차 반박 판정 (최종)" }, "logic_sound: true", { en: "266 probes (42 extreme, 119 singular, 42 eq, 63 typical), 0 counterexamples; tightness_ok: false", ko: "266건 4범주 반례 0건 통과, tightness_ok: false" }]
      },
      { cells: ["n = 8 (replicated)", "B_n = 0.137791", "G = 0.121777, B_n / G = 1.1315 (B_v = 0.142308)"] },
      { cells: ["n = 16 (replicated)", "B_n = 0.138767", "G = 0.121777, B_n / G = 1.1395"] },
      { cells: ["n = 32 (replicated)", "B_n = 0.140377", "G = 0.121777, B_n / G = 1.1527"] },
      { cells: ["n = 64 (replicated)", "B_n = 0.141749", "G = 0.121777, B_n / G = 1.1640 (bounded by B_v / G = 1.1686)"] }
    ],
    audits: [
      {
        kind: "clean",
        who: "Auditors: Gemini (agy) x2 (Auditor 2 via Codex call-limit fallback)",
        badge: { en: "0 fatal (major logged)", ko: "치명 0건 (중대 지적)" },
        text: {
          en: "Note: Auditor 2 was assigned to Codex, hit the spec call limit (run_limits: {codex: 4}; codex -> agy in state.json), and ran on Gemini while 05_audit.md retained the assigned header. Both audits confirmed proof soundness and 0 counterexamples, and raised tightness_ok=false (strict non-increasing rule vs bounded convergence under B_v/G = 1.1686) plus Equal Variable theorem novelty scope as major findings.",
          ko: "참고: 감사 2는 Codex에 배정되었으나 계획서의 호출 상한(run_limits: {codex: 4}, state.json의 codex -> agy)에 걸려 실제 실행은 Gemini가 맡았습니다(05_audit.md 제목에는 원래 배정명이 남음). 두 감사 모두 증명 논리와 반례 0건을 확인했고 tightness_ok=false(B_v/G=1.1686 아래 유계 수렴 대 단조 비증가 판정식 불일치)와 Equal Variable 정리 관련 신규성 범위를 중대 지적으로 올렸습니다."
        }
      },
      {
        kind: "check",
        who: "Checker: Gemini (agy)",
        badge: { en: "5 auto-fixes", ko: "5곳 적용" },
        text: {
          en: "Auto-patched 4 factual details across 5 locations: arithmetic rounding (32.318 - 25.923 = 6.395, not 6.39), precision wording (B_n 6 digits vs B_n/G 4 digits), hunter tolerance scope, and mentioning scipy.optimize.brentq alongside SLSQP.",
          ko: "산술 반올림 오기(6.39 -> 6.395), 자릿수 구분(B_n 6자리 대 B_n/G 4자리), 탐색기 허용오차 범위, 1차 탐색기의 brentq 사용 누락 등 4개 사실 항목(5곳)을 자동 교정했습니다."
        }
      }
    ],
    links: {
      diff: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/compare/main...autoresearch/track-c-theorem",
      report: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-c-theorem/track-c-theorem/research_runs/2026-12-01_logdet_gap_bound/06_report.md",
      audit: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-c-theorem/track-c-theorem/research_runs/2026-12-01_logdet_gap_bound/05_audit.md",
      raw: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-c-theorem/track-c-theorem/research_runs/2026-12-01_logdet_gap_bound/04_main/round_2_verdict.json",
      checker: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-c-theorem/track-c-theorem/research_runs/2026-12-01_logdet_gap_bound/05_audit/report_check.md"
    }
  },

  {
    id: "track-d-repro",
    code: "D",
    branch: "autoresearch/track-d-repro",
    runId: "2026-12-01_hutchpp_repro",
    status: "done",
    shortLabel: { en: "Track D: Hutch++ Repro", ko: "트랙 D: Hutch++ 논문 재현" },
    title: {
      en: "Track D: Reproducing Hutch++ Synthetic Trace Estimation Claims (arXiv:2010.09649)",
      ko: "트랙 D: Hutch++ 합성 행렬 대각합 주장 재현 (arXiv:2010.09649)"
    },
    question: {
      en: "Reproduce all 8 empirical claims (C1 to C8) from Section 6.1 and Figure 1 of Meyer et al. (2021) across power-law spectra c in {2, 1.5, 1, 0.5} at d=5000.",
      ko: "Meyer et al. (2021) 6.1절과 그림 1의 합성 행렬(d=5000, c=2, 1.5, 1, 0.5) 실험 주장 8개(C1~C8)를 다중 시드로 재현할 수 있는가?"
    },
    overviewResult: {
      en: "7/8 claims reproduced (C1 exact; C3,C4,C7 at 200 trials; C2,C6,C8 at 30 trials), C5 not reproduced + author questions; 2 fatal flaws accepted",
      ko: "8개 중 7개 재현(C1 결정적, C3/C4/C7 200회, C2/C6/C8 30회 축소), C5 미재현 및 저자 질문 생성, 치명 결함 2건 인정"
    },
    verdict: {
      en: "All 8 extracted claims passed guard across 3 seeds: 7/8 reproduced (C1 deterministic exact ratio; C3, C4, C7 at full 200 trials; C2, C6, C8 scored at reduced 30 trials). C5 (c=0.5) matched error scale (Hutch++/Hutchinson = 0.767 vs ~0.79) but failed the 3x trend guard on seed 1 (NA/H = 3.13 at m=12, 3.44 at m=24), generating targeted questions for the paper authors. Auditor 2 (Codex) caught 2 mid-budget reversals in C4 (m=24) and C8 (m=48) missed by endpoint-only checks; the report writer accepted both and narrowed the conclusions.",
      ko: "추출한 8개 주장 모두 3개 시드 guard를 통과했고 7건이 재현되었습니다(C1 결정적 계산, C3, C4, C7 전체 200회, C2, C6, C8 축소 30회). C5(c=0.5)는 오차 크기(Hutch++/Hutchinson 0.767 대 논문 약 0.79)는 맞았지만 시드 1에서 NA-Hutch++/Hutchinson 비가 m=12(3.13배), m=24(3.44배)로 기준 3배를 넘어 미재현으로 판정되었고 저자 질문이 정리되었습니다. 채점기가 양 끝점만 검사하느라 C4(m=24)와 C8(m=48)의 중간 역전 2건을 놓쳤는데 감사 2(Codex)가 이를 잡아내자 작성 모델이 모두 인정해 결론 범위를 좁혔습니다."
    },
    calls: { total: 14, detail: "Claude 9, Gemini 4, Codex 1" },
    rolesLine: {
      en: "Reproducer & Reporter: Claude | Auditors: Gemini (agy), Codex | Checker: Gemini (agy) | Human checkpoints: 4 | Resumed once (pilot 0-pass fix)",
      ko: "재현 및 보고: Claude | 감사: Gemini(agy), Codex | 검토: Gemini(agy) | 사람 확인: 4회 | 1회 재개(파일럿 경로 수정)"
    },
    elapsed: { en: "75.3 min", ko: "75.3분" },
    fatalCount: 2,
    fatalSummary: { en: "2 flagged and accepted", ko: "2건 적발, 인정" },
    checkerCount: 2,
    checkerSummary: { en: "2 applied", ko: "2건 적용" },
    tableSource: "04_main/reproduction.md & 04_main/comparison_all.md (d=5000, seeds 0..2)",
    tableNote: {
      en: "D1, D2, D3 denote Track D reproduction iterations 1, 2, and 3 (30 trials in D1; 200 trials in D2 and D3). C1's Fro/tr ratio is deterministic.",
      ko: "D1, D2, D3은 트랙 D의 1~3회차 실행을 뜻합니다(D1은 30회, D2와 D3은 200회 시행). C1의 Fro/tr 비는 무작위성과 무관한 결정적 계산입니다."
    },
    tableCols: {
      en: ["Claim", "Paper Value", "Repro Mean", "Iter / Trials", "Verdict"],
      ko: ["주장", "논문 값", "재현 평균", "회차 / 시행", "판정"]
    },
    tableRows: [
      { cells: ["C1 (Fro/tr ratio)", "c=2: 0.63, c=0.5: 0.02", "0.6325 (c=0.5: 0.0215)", { en: "D1 (exact)", ko: "D1 (결정적)" }, { en: "Reproduced", ko: "재현됨" }] },
      { cells: ["C2 (c=2 order)", "H++ 4e-6 (m=1000)", "4.67e-6", { en: "D1 (30 trials)", ko: "D1 (30회)" }, { en: "Reproduced (reduced)", ko: "재현됨 (축소)" }] },
      { highlight: "pass", cells: ["C3 (c=1.5 order)", "H++ 4.5e-5 (m=1000)", "5.56e-5", { en: "D2 (200 trials)", ko: "D2 (200회)" }, { en: "Reproduced", ko: "재현됨" }] },
      { cells: ["C4 (c=1 crossover)", "H++ 3e-4 (m=1000)", "2.92e-4", { en: "D2 (200 trials)", ko: "D2 (200회)" }, { en: "Reproduced (endpoints)", ko: "재현됨 (양 끝점)" }] },
      { highlight: "warn", cells: ["C5 (c=0.5 flat)", "H++/H ~0.79 (m=1000)", "0.767 (NA/H 3.44x)", { en: "D3 (200 trials)", ko: "D3 (200회)" }, { en: "Not reproduced", ko: "미재현 (저자 질문)" }] },
      { cells: ["C6 (log-log slopes)", "H++ slope -1.0 (c=1)", "-1.040", { en: "D1 (30 trials)", ko: "D1 (30회)" }, { en: "Reproduced (reduced)", ko: "재현됨 (축소)" }] },
      { highlight: "pass", cells: ["C7 (H++ < NA)", "NA/H++ 1.5x to 3x", "2.24x (geomean)", { en: "D2 (200 trials)", ko: "D2 (200회)" }, { en: "Reproduced", ko: "재현됨" }] },
      { cells: ["C8 (gain vs c)", "H/H++ 5e3 (c=2)", "4506", { en: "D1 (30 trials)", ko: "D1 (30회)" }, { en: "Reproduced (m_max)", ko: "재현됨 (최대 m)" }] }
    ],
    audits: [
      {
        kind: "fatal",
        who: "Auditor 2: Codex",
        badge: { en: "2 fatal accepted", ko: "치명 2건 인정" },
        text: {
          en: "Caught 2 mid-budget reversals missed by endpoint-only metrics.py checks: (1) in C4 at m=24, NA-Hutch++ exceeded Hutchinson on all 3 seeds (0.03124/0.03201/0.03011 vs 0.02909/0.02809/0.02747), shifting the crossover to m=24-48; (2) in C8 on scored 30-trial seed 2 at m=48, Hutchinson error at c=1.5 (0.08924) exceeded c=2 (0.07812). The writer accepted both and narrowed Section 1 conclusions.",
          ko: "채점기가 양 끝점만 검사해 놓친 중간 구간 역전 2건을 잡아냈습니다. (1) C4의 m=24에서 3개 시드 모두 NA-Hutch++ 오차가 Hutchinson보다 커 교차점이 m=24~48로 밀림, (2) C8 채점본(30회) 시드 2의 m=48에서 c=1.5 오차(0.08924)가 c=2(0.07812)보다 큼. 작성 모델이 두 지적을 모두 받아들여 결론 범위를 좁혔습니다."
        }
      },
      {
        kind: "clean",
        who: "Auditor 1: Gemini (agy)",
        badge: { en: "0 fatal", ko: "치명 0건" },
        text: {
          en: "Confirmed zero leaks from the external hidden/ ground-truth folder or caching across all 3 seeds, verified eigenbasis acceleration matches black-box matvec distributions, and noted that C2, C6, C8 stayed scored on 30-trial D1 plus a minor rounding slip (2.91 -> 2.90) in author questions.",
          ko: "3개 시드 전체에서 정답 참조나 캐시 재사용이 없음을 확인하고 고유기저 가속의 대수적 동등성을 검증했습니다. C2, C6, C8이 30회 결과로 채점된 점과 저자 질문의 반올림 오기(2.91 -> 2.90)도 함께 짚었습니다."
        }
      },
      {
        kind: "check",
        who: "Checker: Gemini (agy)",
        badge: { en: "2 auto-fixes", ko: "2건 적용" },
        text: {
          en: "Manually verified all 37 numbers not auto-matched by the controller against raw JSON files and auto-patched 2 items: distinguished C4 endpoint scope from C8 m_max-only scope in Section 1, and checked the locally extracted paper text (lines 359, 368-373; full text omitted from public git) to clarify Algorithm 2 vs Theorem 6 column-ratio conditions.",
          ko: "제어기가 자동 대조하지 못한 37개 수치를 원본 JSON과 직접 대조하고 2건을 자동 교정했습니다. 1절에서 C4(양 끝점)와 C8(최대 m)의 재현 범위를 구분하고 로컬 추출 논문 원문(359, 368~373행, 공개 저장소에서는 제외)을 확인해 Algorithm 2와 Theorem 6의 열 배분 조건을 보완했습니다."
        }
      }
    ],
    links: {
      diff: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/compare/main...autoresearch/track-d-repro",
      report: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-d-repro/track-d-repro/research_runs/2026-12-01_hutchpp_repro/06_report.md",
      audit: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-d-repro/track-d-repro/research_runs/2026-12-01_hutchpp_repro/05_audit.md",
      raw: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-d-repro/track-d-repro/research_runs/2026-12-01_hutchpp_repro/04_main/reproduction.md",
      checker: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-d-repro/track-d-repro/research_runs/2026-12-01_hutchpp_repro/05_audit/report_check.md",
      questions: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-d-repro/track-d-repro/research_runs/2026-12-01_hutchpp_repro/04_main/questions_for_authors.md"
    }
  }
];

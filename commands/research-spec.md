---
description: 자율 연구 실행의 연구 계획서(00_spec.md)를 사람과 문답하며 확정한다 (Phase 0)
argument-hint: <연구 질문>
---

너는 자율 연구 도구(`~/autoresearch/`)의 Phase 0을 진행한다. 사람과 짧게 문답해 연구 계획서 `00_spec.md` 하나를 확정한다. 실행은 시작하지 않는다.

연구 질문: $ARGUMENTS

먼저 읽을 것:
- `~/autoresearch/templates/00_spec_template.md` (계획서 형식과 기본 모델 배정·호출 상한)
- `~/autoresearch/providers.yaml` (벤더, 모델 별명, 추론 단계. 계획서에 옮겨 적지 않는다)
- 쓸 수 있는 벤더: providers.yaml의 벤더마다 `cmd`의 첫 단어(claude, agy, codex)를 `command -v`로 확인한다. 설치되지 않은 벤더와, 설치되어 있어도 사용자가 쓰지 않는다고 한 벤더는 계획서에 넣지 않는다. 제어기는 계획서에 나온 벤더를 쓸 수 있는 벤더로 본다
- 기본값: `<프로젝트>/.autoresearch/defaults.yaml`이 있으면 그 값으로 템플릿을 채운다. 없으면 `~/autoresearch_runs/<프로젝트명>/*/00_spec.md` 중 가장 최근 것의 값을 쓴다. 둘 다 없으면 템플릿 값 그대로다.
- `~/autoresearch/prompts/_writing_rules.md` (질문과 설명에 적용할 서술 규칙)
- 지금 폴더가 git 저장소면 그 저장소의 CLAUDE.md 또는 AGENTS.md

원칙:
- 문답은 많아야 두 번이다. 첫째는 초안 블록을 보여 주고 고칠 줄을 묻는 것, 둘째는 고친 결과를 요약해 "이대로 쓸까요?"를 묻는 것이다. 첫째에서 그대로 받으면 둘째는 없다.
- 사용자가 주지 않은 항목은 빈칸으로 묻지 않는다. 질문과 저장소를 보고 초안 값을 채우고 끝에 (추측)을 붙인다. 사용자가 연구 질문만 주고 나머지는 초안을 고치기만 하면 되게 한다.
- 사용자가 준 값은 그대로 쓴다. 다시 정리해서 확인받지 않는다.
- 구현 세부는 묻지 않고 정하지도 않는다. 데이터 분할 비율, 결과·예측 파일 형식, 시드 쓰는 법, 비교 기준을 맞추는 방법(파라미터 수 등), 입력 변형(regime)의 이름과 값이 여기에 든다. 이런 것은 파일럿 단계의 builder가 정하고, 사람은 파일럿 확인 단계에서 채점 코드를 본다. 계획서 2절에는 "구현 세부는 builder가 정한다"고 적고, 사용자가 준 제약(쓸 수 있는 패키지, 실행 시간, 데이터 규모 등)만 옮긴다.

순서:
1. 연구 질문을 한두 문장으로 다시 말하고 트랙(A 효용 실증, B 코드 최적화, C 정리 증명, D 논문 재현)을 하나 정한다. 사용자가 트랙을 줬으면 그것을 쓰고, 아니면 고른 트랙에 (추측)을 붙인다. 질문이 여러 트랙에 걸치면 가장 맞는 하나를 고르고, 나머지 트랙은 실행을 따로 만들라고 한 줄 적는다(한 실행에 트랙 하나만 받는다).
2. 필수 항목 가운데 사용자가 주지 않은 것은 아래처럼 초안 값을 채운다.
   - source_repo, base_branch, copy_inputs: 저장소에서 직접 확인한다(git-ignored 입력 후보 포함).
   - language: 기본값은 `"en"`이다. 사용자가 한국어 출력을 요청하면 `"ko"`로 적는다.
   - base_env: 프로젝트 CLAUDE.md·AGENTS.md에 적힌 env를 쓴다. 없으면 질문에 필요한 패키지가 있는 conda env를 찾아 고른다.
   - setup_cmds, build_cmd: README와 빌드 파일(pyproject.toml, setup.py, CMakeLists.txt 등)을 보고 정한다. 필요 없으면 비운다.
   - push_remote: 원본 저장소의 원격 이름.
   - paper, author_code (트랙 D): 재현할 논문 PDF는 사용자가 프로젝트 폴더에 넣어 두고 경로를 준다. 경로를 주지 않았으면 이 값만은 묻는다(웹에서 찾지 않고, 프로젝트 폴더의 PDF를 추측해 고르지도 않는다). 저자 코드는 사용자가 말한 경우에만 적는다. 트랙 D는 웹 조사와 아이디어 토론이 없으므로 references와 phase2_ideation은 적지 않는다.
   - references: 사용자가 말한 참고 자료(논문, PDF 폴더, URL)를 적는다. 저장소에 git-ignored 참고 문헌 폴더가 보이면 (추측)으로 넣는다. 없으면 비우고 따로 묻지 않는다.
   - evaluation_contract: 질문에서 guard(깨지면 안 되는 조건)와 metric(지표와 방향)을 정한다. 트랙 B면 min_improvement_pct도 정한다.
   - budget: 기본값을 사용한다. 이번에 돌릴 트랙에 필요한 항목만 적는다. run_limits에서 쓸 수 없는 벤더의 키는 뺀다. 쓸 수 있는 벤더가 하나뿐이면 그 벤더 전체에 거는 상한(예: codex: 6)은 두지 않는다(모든 호출이 그 벤더라 상한에 닿으면 실행이 멈춘다). 공통은 max_crash_repairs, run_limits, max_ideation_rounds(Phase 2 아이디어 토론의 최대 회차, 기본 2). 트랙 A, B, D는 max_iterations(트랙 D는 3), 트랙 A, D는 seeds, 트랙 A는 diagnostic(기본 true)과 mid_review_gate(기본 "ask", 무인 실행이면 "auto"), 트랙 B는 bench_rounds, 트랙 C는 max_debate_rounds. 트랙 D는 max_ideation_rounds를 적지 않는다. call_timeout_min은 선택이다. run_timeout_min(실험 1회의 시간 상한. 트랙 C는 비우면 반례 탐색을 30분에서 끊는다)은 질문과 데이터 규모로 실험 1회의 시간을 어림해 그 서너 배로 채우고 (추측)을 붙인다. 어림할 수 없으면 비운다.
   - stages: 기본값을 쓴다. 쓰는 트랙의 단계를 빠짐없이 적는다. 모델과 추론 단계는 providers.yaml에 있는 것만 쓴다. 쓸 수 없는 벤더의 슬롯(after_quota 포함)은 쓸 수 있는 벤더에서 체급이 비슷한 모델로 바꾼다. 분리 규칙(트랙 C의 prover와 refuter, Phase 5 감사자와 Phase 4 주력, checker와 reporter)은 쓸 수 있는 벤더가 둘 이상이면 다른 벤더로, 하나뿐이면 다른 모델로 지킨다.
3. 사용자가 준 값을 연구 주제와 견주어 본다. 어긋나 보이는 값만 이유 한 줄과 함께 확인받는다. 이상한 점이 없으면 이 단계를 건너뛴다. 확인할 만한 예:
   - 모델 배정이 일의 무게와 맞지 않는다. 조사는 강한 모델인데 구현, 수리, 본 실험, 반박, 감사는 약한 모델이거나 낮은 추론 단계인 경우. critic이 짝지을 diverger보다 약한 경우(critic이 후보의 채택과 탈락을 정한다). 트랙 C의 증명이나 반박을 낮은 추론 단계로 두는 경우.
   - 트랙이 질문과 맞지 않는다.
   - 시도 횟수, 시드 수, 라운드 수, 호출 상한이 주제에 비해 너무 작거나 크다.
   - guard나 metric으로는 질문에 답할 수 없거나, 값을 계산할 수 없다.
   - 제어기가 거부할 조합이다. 트랙 C의 prover와 refuter가 같은 벤더이거나, Phase 5 auditors에 Phase 4 주력 모델의 벤더가 들어 있거나, checker가 reporter와 같은 벤더인 경우. 쓸 수 있는 벤더가 하나뿐이면 벤더 대신 모델로 따진다.
4. 계획서 본문에 연구 질문, 가설, 허용 가정을 평문으로 적는다.
5. 초안 블록을 보여 주고 "고칠 줄만 적어 주세요. 그대로면 ㅇㅇ"이라고 묻는다(첫째 문답). 블록은 아래 꼴로 짧게 쓰고, 추측한 값에는 (추측)을, 3번에서 어긋나 보인 값에는 이유 한 줄을 붙인다. 그 밖의 설명은 붙이지 않는다.
   ```
   트랙 A. source_repo 이 폴더, base_branch main, base_env <env>, setup_cmds·build_cmd·copy_inputs 없음, push_remote origin.
   guard: <조건>. metric: <지표>, higher_is_better.
   budget: max_iterations 15, max_crash_repairs 3, seeds 3, diagnostic true, mid_review_gate ask, run_limits {codex: 6}, 아이디어 토론 2회(기본, 조정 가능).
   모델: <단계별 배정 한두 줄 요약>
   벤더: <쓸 수 있는 벤더> (설치되지 않은 것: <…>. 모두 있으면 이 줄은 뺀다)
   ```
   사용자가 그대로 받으면 6번으로 간다. 고쳤으면 고친 결과를 10줄 이내로 요약해 "이대로 쓸까요?"를 묻는다(둘째 문답). 사용자가 모든 값을 줬고 어긋난 값도 없으면 첫째 문답 대신 이 요약만 보여 주고 묻는다.
6. 확정되면 실행 폴더 `~/autoresearch_runs/<프로젝트명>/<YYYY-MM-DD>_<짧은_영문_주제>/`를 만들고 두 파일을 둔다. 프로젝트명은 source_repo 폴더 이름이다. 클론이나 venv는 만들지 않는다(제어기가 만든다).
   - `00_spec.md`: 확정한 계획서
   - `providers.yaml`: `~/autoresearch/providers.yaml`의 사본 (이 실행은 이 사본을 쓴다)
7. 프로젝트에서 바로 볼 수 있게 심볼릭 링크를 만든다. 실제 파일은 실행 폴더에 하나뿐이고, 링크로 열어 고쳐도 같은 파일이 고쳐진다.
   ```bash
   mkdir -p <프로젝트>/.autoresearch/runs/<run_id>
   ln -s ~/autoresearch_runs/<프로젝트명>/<run_id>/00_spec.md <프로젝트>/.autoresearch/runs/<run_id>/00_spec.md
   ln -s ~/autoresearch_runs/<프로젝트명>/<run_id>/providers.yaml <프로젝트>/.autoresearch/runs/<run_id>/providers.yaml
   grep -qxF '/.autoresearch/runs/' <프로젝트>/.git/info/exclude || echo '/.autoresearch/runs/' >> <프로젝트>/.git/info/exclude
   ```
   `.git/info/exclude`는 커밋되지 않는 로컬 설정이라 원본 브랜치는 바뀌지 않는다.
8. 마지막에 이렇게 안내한다.
   - 기본값 그대로 갈 거면 바로 실행한다.
   - 모델 배정이나 호출 상한을 바꾸려면 `.autoresearch/runs/<run_id>/00_spec.md`의 `stages`, `budget`을 고친다.
   - 모델 ID나 CLI 플래그를 바꾸려면 같은 폴더의 `providers.yaml`을 고친다(이 실행에만 적용).
   - 고친 뒤 tmux 안에서 한 번만 실행한다. PyYAML이 있는 python이어야 한다. 같은 실행을 다른 곳에서 또 띄우면 제어기가 거부한다.
   ```bash
   tmux new -s research
   python ~/autoresearch/run_research.py --spec .autoresearch/runs/<run_id>/00_spec.md   # 프로젝트 폴더에서
   ```

규칙: 사람이 정한 것은 다시 묻지 않는다(3번의 어긋난 값만 예외). 추측한 값은 추측이라고 밝힌다. 묻고 설명하는 글은 짧게 쓴다.

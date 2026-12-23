1. `{{eval_dir}}/prepare.py`
   - 고정 시드로 입력, 분할, 테스트 인스턴스를 만들어 `{{eval_dir}}/inputs/main/` 및 구간별 `{{eval_dir}}/inputs/<regime>/`에 저장한다(본 실험은 여기 만든 regime만 채점). 기존 검증 로더가 있으면 감싸 쓴다.
   - 구간(regime)은 사전 진단과 `claim_tree`를 바탕으로 (i) 표준 비교(효용), (ii) 스트레스/스케일링(작동 경계), (iii) 메커니즘 진단 세 층위를 함께 설계한다.
   - 양자 연구가 노이즈 내성이나 유한 샷을 직접 다루지 않고 이상적(ideal) 구조나 스케일링 검증이 목적이면, 노이즈 구간을 억지 추가하지 말고 ideal 규모와 구조 변별력에 집중한다.
   - 데이터셋은 계획서 지정이 없으면 Methodological Pitfalls를 피하면서 (1) 분야 대표 벤치마크 -> (2) 변별력 있는 중간 난이도 세트(파일럿은 가볍게) -> (3) 널리 알려진 쉬운 세트 순으로 고른다.
   - 기준 정답은 `os.environ["AR_HIDDEN_DIR"]/<regime>/`에만 저장한다(`{{eval_dir}}`나 저장소 안에 두지 않음).
   - 최종 시험 세트: 학습 데이터는 같게 두고 평가 대상만 겹치지 않게 새로 뽑아 `$AR_HIDDEN_DIR/final/inputs/<regime>/`(같은 파일명/형식)와 `$AR_HIDDEN_DIR/final/<regime>/`(정답)에 둔다. 새로 뽑을 수 없는 고정 단일 인스턴스면 같은 입력을 두고 사유를 주석에 적는다.
2. `{{eval_dir}}/metrics.py` (50줄 이내)
   - `python metrics.py <result_dir> [regime]`(생략 시 `main`). `result_dir`과 `AR_HIDDEN_DIR` 기준만 읽어 채점한다(학습/알고리즘 실행 금지).
   - stdout 마지막 줄 JSON: `{"guard_pass": true, "guard_reason": "...", "primary_metric": 0.0, "direction": "higher_is_better|lower_is_better", "wall_time_sec": null, "secondary_metrics": {}}`
   - `primary_metric`은 반드시 경우별 절대 점수(정확도, F1, 오차, 시간 등)로 계산하고, 기준선 대비 차이나 보조 지표는 `secondary_metrics`에 넣는다.
   - 평가 대상(문제)이 둘 이상이면 같은 JSON에 `"items": {"<평가 대상 id>": 점수}`를 넣는다. 문제마다 하나인 절대 점수이고 방향은 `primary_metric`과 같다. 평균이 `primary_metric`이 되는 값을 쓰고, RMSE처럼 평균으로 나뉘지 않는 지표면 문제별 제곱오차처럼 같은 순서를 주는 값을 쓴다. 제어기는 최종 시험에서 이 값으로 문제가 바뀔 때의 변동까지 넣은 신뢰구간을 계산한다. 시드마다 id 목록이 같아야 한다.
   - 결과에 평가 대상 id를 함께 쓰게 하고, 정답 id와 다르면 `guard_pass: false`로 처리한다.
3. `{{eval_dir}}/test_gate.py`
   - `AR_HIDDEN_DIR`을 읽어 (a) 작은 정답 통과, (b) 불량 결과 기각, (c) SoTA 기준선 하나 재현을 검사한다(모두 통과 시 exit 0, 하나라도 실패 시 exit 1).
4. `{{pilot_dir}}/<id>/run.sh` (선별 후보, SoTA 기준선, `kill_if` 핵심 대조군마다)
   - `bash run.sh <result_dir>`로 `main` 입력 최소 규모(시드 1개, `AR_SEED` 사용)를 돌려 `result_dir`에 결과를 쓴다. `AR_HIDDEN_DIR`을 읽지 않는다. 실험 코드는 되도록 저장소 안 새 모듈로 둔다.

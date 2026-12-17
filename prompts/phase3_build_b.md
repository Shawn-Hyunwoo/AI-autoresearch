1. `{{eval_dir}}/prepare.py`
   - 고정 시드로 입력과 테스트 인스턴스를 만들어 `{{eval_dir}}/inputs/main/`에 저장하고, 기준 정답은 `os.environ["AR_HIDDEN_DIR"]/main/`에만 둔다(`{{eval_dir}}`나 저장소 안에 두지 않음). 기존 검증 로더가 있으면 감싸 쓴다.
2. `{{eval_dir}}/metrics.py` (50줄 이내)
   - `python metrics.py <result_dir> [regime]`(생략 시 `main`). `result_dir`과 `AR_HIDDEN_DIR` 기준만 읽어 채점한다(알고리즘 실행 금지).
   - stdout 마지막 줄 JSON: `{"guard_pass": true, "guard_reason": "...", "primary_metric": 0.0, "direction": "higher_is_better|lower_is_better", "wall_time_sec": null, "secondary_metrics": {}}`
   - `primary_metric`은 절대 점수(실행 시간, 처리량 등)로 계산하고 보조 지표는 `secondary_metrics`에 넣는다.
   - metric 세트의 경우가 여럿이면 같은 JSON에 `"cases": {"<경우 이름>": 값}`을 넣는다. 값은 그 경우의 측정값 하나이고 단위와 방향은 `primary_metric`과 같다. 평균, 비율, 메모리처럼 경우별 측정값이 아닌 것은 넣지 않는다. 경우가 하나면 `{}`로 둔다. 제어기는 이 값으로 경우별 개선과 악화를 판정한다.
   - 환경변수 `AR_BENCH_ONLY=1`이면 guard 세트 결과가 없으므로 metric 세트 출력만으로 guard를 판정한다(출력 형식, NaN/Inf, 기대 출력과의 일치처럼 metric 세트에서 확인할 수 있는 것).
3. `{{eval_dir}}/test_gate.py`
   - `AR_HIDDEN_DIR`을 읽어 (a) 작은 정답 통과, (b) 불량 결과 기각, (c) 기준 코드 재현을 검사한다(모두 통과 시 exit 0, 하나라도 실패 시 exit 1).
4. `{{eval_dir}}/run_bench.sh` (승인 뒤 잠김, 이후 소스 코드만 변경)
   - `bash run_bench.sh <result_dir>`로 정확도(guard) 세트(작은 입력 몇 개)와 속도/메모리(metric) 세트(이 기계에서 1회 10초 이상 걸리는 크기)를 차례로 돌려 `result_dir`에 결과를 쓴다.
   - 워밍업은 측정 입력과 다른 입력으로 하고, 측정 입력은 프로세스당 한 번만 호출해 캐시 착시를 막는다.
   - 지금 체크아웃된 코드만 잰다. 기준 커밋을 따로 받아 비교하거나 같은 측정을 여러 번 반복하지 않는다(수정 전·후 교대 비교와 반복은 제어기가 한다).
   - 환경변수 `AR_BENCH_ONLY=1`이면 guard 세트를 건너뛰고 metric 세트만 돌린다. 이 값을 읽은 뒤 `unset AR_BENCH_ONLY`로 지워서 측정 대상 코드가 측정 모드를 알 수 없게 한다. 제어기는 guard를 커밋마다 한 번 확인하고, 수정 전·후 교대 측정 라운드에서는 이 모드로 부른다.

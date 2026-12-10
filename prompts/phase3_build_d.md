저자 코드({{author_code}})가 있으면 우선 쓴다. 위의 '선별 결과'는 사용자가 고른 재현할 주장 목록이다.

1. `{{eval_dir}}/prepare.py`
   - 논문 설정대로 데이터와 입력을 만들어 `{{eval_dir}}/inputs/main/`에 둔다(입력 불필요 시 빈 폴더만, 숨길 정답 없으면 `AR_HIDDEN_DIR` 생략 가능).
2. `{{eval_dir}}/metrics.py` (50줄 이내)
   - `python metrics.py <claim_dir> <주장 id>`. 제어기가 `<result_dir>/<주장 id>` 폴더를 `<claim_dir>`로 직접 넘기므로 그 안에서 결과 파일을 바로 읽는다(경로에 `<주장 id>`를 다시 붙이지 않음).
   - stdout 마지막 줄 JSON: `{"guard_pass": true, "guard_reason": "...", "primary_metric": 0.0, "paper_value": "논문 값", "trend_ok": true, "scale_ok": true, "note": "..."}`
   - `guard_pass`: 파일 존재 및 유한 값 여부. `primary_metric`: 대표 재현 값. `trend_ok`: 주장의 경향 성립 여부. `scale_ok`: 논문 오차 막대 안 또는 같은 자릿수 여부(정확 일치 불필요). 판정 기준은 주장 목록만 보고 미리 정해 주장마다 한 줄 주석으로 적는다.
3. `{{eval_dir}}/test_gate.py`
   - (a) 온전한 결과 통과, (b) 빈 파일이나 NaN 같은 불량 결과를 `guard_pass: false`로 기각하는지 검사한다(모두 통과 시 exit 0, 실패 시 exit 1).
4. `{{pilot_dir}}/run.sh`
   - `bash run.sh <result_dir>`로 `result_dir/<주장 id>/`마다 최소 규모(시드 1개, `AR_SEED` 사용)를 돌려 결과를 쓴다.

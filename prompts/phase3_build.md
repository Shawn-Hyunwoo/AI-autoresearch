너는 평가 하네스와 파일럿을 만든다. 트랙: {{track}}

연구 계획서 (evaluation_contract의 guard와 metric을 따른다):
{{spec}}

조사 결과:
{{recon}}

사전 현상 진단 (트랙 A 미채점 예비 탐색, 해당 시):
{{diagnostic}}

선별 결과:
{{selected}}

만들 것:
1. {{eval_dir}}/prepare.py: 고정된 입력, 데이터 분할, 테스트 인스턴스를 만들어 {{eval_dir}}/inputs/main/ 아래에 저장한다. 트랙 A가 포함되면 구간 탐색에 쓸 입력 변형(예: 표본 수, 문제 크기, 가정 위반, 노이즈 수준)을 지금 미리 정해 변형마다 {{eval_dir}}/inputs/<regime 이름>/에 만든다. 본 실험에서는 여기 있는 regime만 채점된다. 트랙 A의 구간(regime)은 사전 현상 진단과 선별 결과의 `claim_tree`를 바탕으로 세 층위가 함께 들어가도록 설계한다: (i) 표준 비교 구간(H1 검증), (ii) 사전 진단에서 기준선이 무너지거나 후보의 원리가 본격 시험받는 스트레스 및 스케일링 구간(H3 작동 경계 검증), (iii) 핵심 가정이 성립할 때와 깨질 때를 가르는 메커니즘 진단 구간(H2 검증). 양자 문제에서 계획서와 주장이 노이즈 내성이나 유한 샷을 직접 다루지 않고 이상적(ideal) 새 구조나 스케일링 검증을 다룬다면, 노이즈 구간을 억지로 넣어 큐빗 규모와 계산 자원을 갉아먹지 말고 ideal 규모와 구조적 변별력 구간에 집중한다. 트랙 A의 데이터셋과 문제 설정은 계획서에 명시된 경우가 아니면 다음 우선순위로 고르고, 조사 결과의 Methodological Pitfalls에 지적된 함정을 피한다: (1) 이 관련 연구에서 대표적으로 쓰이는 벤치마크 데이터셋 그룹(쉬울지언정 대표 벤치마크면 사용), (2) 연구마다 데이터셋이 제각각이면 파일럿은 가볍게 하되 본 실험 세트에는 너무 생소하지 않으면서 변별력이 있는 난이도의 세트, (3) 1, 2순위에 해당하지 않을 때만 널리 알려진 쉬운 세트. 기준 정답(레이블, 기대 출력 등 채점에만 쓰는 값)은 `os.environ["AR_HIDDEN_DIR"]/<regime 이름>/`에만 저장한다. 정답을 {{eval_dir}}나 저장소 안에 두지 않는다. 시드를 고정한다. 저장소에 검증된 로더가 있으면 그것을 감싸 쓴다.
   트랙 A가 포함되면 최종 시험 세트도 만든다. 본 실험에서는 위 입력의 점수를 보며 시도를 고른다. 본 실험이 끝나면 제어기가 최종 시험 세트로 한 번만 다시 잰다. regime마다 `$AR_HIDDEN_DIR/final/inputs/<regime 이름>/`에 위 입력과 같은 파일 이름과 형식으로 입력을 만들되, 평가 대상(테스트 표본, 문제 인스턴스)만 같은 방식으로 새로 뽑아 위 입력과 겹치지 않게 한다. 학습에 쓰는 데이터는 같게 둔다. 그 정답은 `$AR_HIDDEN_DIR/final/<regime 이름>/`에 둔다. 제어기는 이 입력을 {{eval_dir}}/inputs/ 자리에 잠시 바꿔 끼우고 같은 실험 코드를 돌린다. 평가 대상을 새로 뽑을 수 없는 문제(고정된 단일 인스턴스 등)면 같은 입력을 두고 그 이유를 prepare.py 주석에 적는다.
2. {{eval_dir}}/metrics.py: 50줄 이내. `python metrics.py <result_dir> [regime]`로 실행된다(regime을 생략하면 main). result_dir의 결과 파일과 prepare.py가 만든 기준만 읽어 guard 통과 여부와 metric을 계산하고, stdout 마지막 줄에 JSON 한 줄을 출력한다:
   {"guard_pass": true, "guard_reason": "...", "primary_metric": 0.0, "direction": "higher_is_better|lower_is_better", "wall_time_sec": null, "secondary_metrics": {}}
   `primary_metric`은 반드시 경우별 **절대 점수**(정확도, F1, 오차, 실행 시간 등)로 계산한다. "기준선 대비 차이(delta)"만 단독 `primary_metric`으로 쓰지 않는다(기준선이 표에 0.0으로 찍혀 기준선이 후보를 이기는 사실을 가린다). 기준선 대비 차이나 보조 진단 수치(원시 정확도, 자원량 등)는 `secondary_metrics`에 넣어 누적표와 최종 시험표에 함께 보이게 한다.
   기준 정답은 `os.environ["AR_HIDDEN_DIR"]`에서 읽는다. 모델 초기화, 학습, 알고리즘 실행은 하지 않는다. 트랙 A면 결과에 평가 대상의 id를 함께 쓰게 하고, 결과의 id가 정답의 id와 다르면 guard 실패로 처리한다(최종 시험에서 실험 코드가 다른 입력을 읽거나 저장해 둔 결과를 돌려주면 여기서 걸린다).
3. {{eval_dir}}/test_gate.py: 기준 정답은 `AR_HIDDEN_DIR`에서 읽는다. 세 가지를 검사하고 모두 통과하면 exit 0, 하나라도 실패하면 exit 1. (a) 작은 정답 결과를 통과시킨다 (b) 일부러 만든 불량 결과를 기각한다 (c) SoTA 기준선 하나를 재현한다.
4. 트랙 B가 포함되면 {{eval_dir}}/run_bench.sh: `bash run_bench.sh <result_dir>`로 실행되어, 정확도(guard) 세트(작은 입력 몇 개)와 속도·메모리(metric) 세트(이 기계에서 한 번 측정에 10초 이상 걸리는 크기. 측정 시간이 짧으면 잡음이 개선 폭보다 커진다)를 차례로 돌려 result_dir에 결과를 쓴다. 이 파일은 잠기고, 이후에는 소스 코드만 바뀐다. 호출 사이에 남은 캐시 때문에 시간이 실제보다 짧게 재지지 않게 한다: 워밍업은 측정 입력과 다른 입력으로 하고, 측정 입력으로는 한 번만 부른다. 같은 프로세스에서 같은 입력을 두 번 불러 두 번째 시간을 재지 않는다.
5. 트랙 A가 포함되면 선별된 후보, SoTA 기준선, 그리고 kill_if를 시험할 핵심 대조군(해당 시)마다 {{pilot_dir}}/<id>/run.sh: `bash run.sh <result_dir>`로 실행되어 main 입력에서 가장 작은 경우(가장 작은 입력이나 가장 작은 모델 설정, 시드 하나)로 돌고 result_dir에 metrics.py가 읽을 결과를 쓴다. 난수는 환경변수 `AR_SEED`(정수)를 시드로 쓴다. run.sh와 실험 코드는 AR_HIDDEN_DIR을 읽지 않는다. 실험 코드는 되도록 저장소 안에 새 모듈로 둔다.

트랙 D(논문 재현)면 위 1~5 대신 다음을 만든다. 저자 코드({{author_code}})가 있으면 그 코드를 먼저 쓴다. 위의 '선별 결과'는 사용자가 고른 재현할 주장 목록이다.
1. {{eval_dir}}/prepare.py: 논문 설정대로 데이터와 입력을 만들어 {{eval_dir}}/inputs/main/에 둔다. 입력이 필요 없으면 빈 폴더만 만든다. 숨길 정답이 없으면 AR_HIDDEN_DIR에는 쓰지 않아도 된다.
2. {{eval_dir}}/metrics.py: `python metrics.py <claim_dir> <주장 id>`로 실행된다. 제어기가 run.sh가 만든 `<result_dir>/<주장 id>` 폴더를 첫 번째 인자(`<claim_dir>`)로 직접 넘기므로, `<claim_dir>` 안에서 결과 파일을 바로 읽는다(경로에 `<주장 id>`를 다시 붙이지 않는다). stdout 마지막 줄에 JSON 한 줄을 출력한다:
   {"guard_pass": true, "guard_reason": "...", "primary_metric": 0.0, "paper_value": "논문 값", "trend_ok": true, "scale_ok": true, "note": "..."}
   guard_pass는 결과가 온전한지(파일이 있고 값이 유한한지)다. primary_metric은 그 주장의 대표 재현 값이다. trend_ok는 주장의 경향(무엇이 무엇보다 큰가, 크기에 따라 어느 방향으로 바뀌는가)이 결과에서도 성립하는지, scale_ok는 값이 논문과 같은 크기 수준인지(논문 오차 막대 안이거나 같은 자릿수)다. 수치가 똑같을 필요는 없다. 판정 기준은 결과를 보기 전에 주장 목록만 보고 정하고, 주장마다 한 줄 주석으로 적는다.
3. {{eval_dir}}/test_gate.py: (a) 온전한 결과를 통과시키고 (b) 일부러 만든 불량 결과(빈 파일, NaN)를 guard 실패로 처리하는지 검사한다. 모두 통과하면 exit 0.
4. {{pilot_dir}}/run.sh: `bash run.sh <result_dir>`로 실행되어 result_dir 아래 주장마다 폴더 `<주장 id>`를 만들고, 가장 작은 경우(가장 작은 입력이나 모델 설정, 시드 하나)로 돈다. 난수는 `AR_SEED`를 쓴다.

주석: prepare.py, metrics.py, test_gate.py(트랙 B면 run_bench.sh)에는 코드 블록마다 무엇을 하는지 한 줄 주석을 단다(예: `# guard: 모든 예측이 0 또는 1이고 표본 수가 같다`, `# metric: 테스트 정확도 = 맞힌 수 / 전체`). 여러 줄 설명은 쓰지 않는다. 사람이 파일럿 확인 단계에서 이 코드를 보고 승인하므로, 주석만 읽어도 무엇을 채점하는지 알 수 있게 쓴다. metrics.py의 50줄에는 주석과 빈 줄을 세지 않는다.

만든 뒤 각 스크립트를 한 번씩 직접 실행해 오류가 없는지 확인한다. `test_gate.py`의 임시 출력과 실행 로그(벤치마크 결과, pytest 로그나 junit xml 등)는 반드시 `{{eval_dir}}` 밖의 임시 폴더(`tempfile.TemporaryDirectory()` 등)에 쓰고 실행 뒤 정리한다(`{{eval_dir}}` 안에 실행 로그나 임시 폴더를 남기지 않는다). `{{eval_dir}}` 안의 스크립트와 공개 입력에는 로컬 절대경로나 호스트명을 적지 않는다(상대경로, `Path(__file__).resolve().parent`, 환경변수를 쓴다). 지금 환경의 AR_HIDDEN_DIR은 자기 점검용 임시 폴더이고 호출이 끝나면 지워진다. 실제 정답은 제어기가 prepare.py를 다시 실행해 만든다. 출력 마지막에 만든 파일과 각 파일이 하는 일을 한 줄씩 적는다.

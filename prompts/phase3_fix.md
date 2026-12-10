사람이 평가 코드를 이렇게 고치라고 지시했다:
{{instruction}}

잠금 전 채점 코드 사전 감사 결과 (지시가 감사 지적 수정을 가리키면 아래 항목을 직접 반영한다):
{{pilot_audit}}

{{eval_dir}} 안의 prepare.py, metrics.py, test_gate.py(트랙 B면 run_bench.sh 포함)를 이 지시대로 고친다. metrics.py는 50줄 이내(주석과 빈 줄 제외)로 유지하고, 코드 블록마다 한 줄 주석을 유지한다. 기준 정답은 계속 `os.environ["AR_HIDDEN_DIR"]`에만 쓰고 읽는다(지금 환경의 값은 자기 점검용 임시 폴더다). `test_gate.py`의 임시 출력과 실행 로그는 반드시 `{{eval_dir}}` 밖의 임시 폴더(`tempfile.TemporaryDirectory()` 등)에 써서 남기지 않고, `{{eval_dir}}` 안에 로컬 절대경로나 호스트명을 적지 않는다. 고친 뒤 prepare.py와 test_gate.py를 실행해 통과하는지 확인한다. 출력 마지막에 무엇을 바꿨는지 세 줄 이내로 적는다.

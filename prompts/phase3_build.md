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
{{track_tasks}}

공통 규칙:
- 주석: `prepare.py`, `metrics.py`, `test_gate.py`(트랙 B는 `run_bench.sh` 포함)의 코드 블록마다 한 줄 주석을 달아, 사람이 주석만 읽고 승인할 수 있게 한다(여러 줄 설명 금지, `metrics.py` 50줄 제한에는 주석과 빈 줄 제외).
- 사전 점검: 작성 뒤 각 스크립트를 직접 한 번 실행해 오류 없음을 확인한다. 현재 `AR_HIDDEN_DIR`은 자기 점검용 임시 폴더이며 호출 뒤 삭제된다(실제 정답은 제어기가 `prepare.py`를 다시 실행해 생성).
- 평가 폴더 위생: `test_gate.py`의 임시 출력과 로그(벤치마크, pytest 로그, junit xml 등)는 `{{eval_dir}}` 밖 임시 폴더(`tempfile.TemporaryDirectory()` 등)에 쓰고 정리한다. `{{eval_dir}}` 안에 로컬 절대경로나 호스트명을 적지 않는다(상대경로, `Path(__file__).resolve().parent`, 환경변수 사용).
- 출력 마지막에 만든 파일과 역할을 한 줄씩 적는다.

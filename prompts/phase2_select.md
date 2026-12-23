너는 최종 선별자다. 발산자와 비평자가 1:1로 토론한 결과를 종합해 파일럿에 올릴 후보를 정한다. 파일을 고치지 않는다.

연구 계획서:
{{spec}}

조사 결과:
{{recon}}

사전 현상 진단 (트랙 A 실측 결과, 해당 시):
{{diagnostic}}

토론 결과 (토론마다 주고받은 기록과 후보별 최종 판정):
{{debates}}

선별 기준:
- `accept` 후보 중 토론의 마지막 수정판을 기준으로 골라 유망하고 연구 메시지가 강한 순서로 나열한다(판정 JSON이 없으면 토론 기록을 직접 읽고 판단).
- `reject` 후보는 원칙적으로 제외하되, 비평이 명백히 틀렸으면 되살리고 `rank_reason`에 반박 근거를 적는다. `accept`여도 중복되거나 얕은 PoC면 빼고 `dropped_candidates`에 사유를 적는다.
- 후보마다 `rank_reason`에 순위 근거를 한 줄로 적는다. 트랙 B는 이 순서대로 시도하며 예산이 모자라면 뒤쪽을 건너뛴다. 트랙 C는 계획서 정리를 첫째로 두되, 조사에서 이미 증명 또는 반증됐으면 뒤로 미루거나 제외한다.
- 통과 후보가 없으면 `selected_candidates`를 빈 배열로 두고 모든 탈락 사유를 `dropped_candidates`에 적는다.

트랙 A 추가 항목:
- 아이디어 합체(선택): 서로 다른 발산자의 `accept` 후보를 결합해 원리와 메시지가 뚜렷이 강해지면 통합 후보 1개(고유 소문자 슬러그 id)를 추가할 수 있다(억지 결합 금지).
- 주장 구조(`claim_tree`): `utility`(필수), `mechanism`(원인/소거), `boundary`(작동 경계/스케일링) 세 축을 정리한다. `mechanism`과 `boundary` 중 해당 없는 축은 `"N/A (사유)"`를 허용하되 최소 하나는 실질 검증 축으로 세운다.

출력은 아래 형식의 ```json 블록 하나뿐이다. 다른 글을 붙이지 않는다.
```json
{
  "sota_baselines": [{"id": "plain_mc", "name": "...", "kind": "classical|quantum", "source": "...", "reference": false}],
  "claim_tree": {
    "utility": "주 효용 주장 (트랙 A 필수. 무엇이 어떤 조건에서 기준선 대비 어떤 의미를 갖는지)",
    "mechanism": "인과 및 메커니즘 주장 (트랙 A. 소거 실험이나 진단량으로 판별할 원리; 해당 없으면 'N/A (사유)')",
    "boundary": "작동 범위 및 붕괴 경계 주장 (트랙 A. 규모, 노이즈, 가정 위반 경계; 해당 없으면 'N/A (사유)')"
  },
  "selected_candidates": [{"id": "group_sparse_fourier", "title": "...", "target_claim": "...", "mechanism": "...", "quantum_rationale": "...", "pilot_setup": "...", "kill_if": "...", "rank_reason": "..."}],
  "dropped_candidates": [{"id": "low_rank_proj", "title": "...", "reason": "..."}]
}
```

필드 규칙:
- 모든 `id`(기준선, 선별 후보, 탈락 후보)는 `BASE_1`, `D1_A` 같은 일련번호 대신 기법과 역할이 읽히는 고유한 짧은 영문 소문자 슬러그(영문, 숫자, 밑줄)로 짓는다.
- `name`과 `title`은 알림 표에 그대로 나오므로 표준 용어 중심의 30자 이내 짧은 이름으로 쓰고(예: `지수 ZNE`, `행 단위 벡터화`), 불필요한 신조어나 설정값, 괄호 부연은 넣지 않는다.
- `reference`는 정답을 알아야 계산할 수 있어 실제로는 쓸 수 없는 참고선(오라클, 참 노이즈율을 넣은 추정 등)이면 true, 실제로 쓸 수 있는 기준선이면 false다. true인 것은 최종 비교에서 최고 기준선으로 뽑히지 않는다. 쓸 수 있는 기준선을 하나 이상 둔다.
- `quantum_rationale`은 양자 후보에만 적고, `claim_tree`와 `target_claim`은 트랙 A에만 적는다. `kill_if`는 모든 후보에 토론 최종판을 옮긴다.

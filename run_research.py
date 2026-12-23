# 자율 연구 제어기. tmux 안에서 실행한다.
#   python ~/autoresearch/run_research.py --spec ~/autoresearch_runs/<프로젝트>/<run_id>/00_spec.md [--resume]
# 순서: 작업공간 → 1 조사 → 2 아이디어 토론·선별 → 3 파일럿·채점기 승인(트랙 A/B) → 4 트랙 A/B/C → 5 감사·보고 → push 승인
import argparse
import bisect
import fcntl
import hashlib
import json
import math
import os
import re
import shutil
import signal
import socket
import statistics
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml

import llm_router as llm
import notify

ap = argparse.ArgumentParser()
ap.add_argument("--spec", required=True, help="~/autoresearch_runs/<project>/<run_id>/00_spec.md")
ap.add_argument("--resume", action="store_true", help="Resume from the stage recorded in state.json")
ap.add_argument("--reset-quota", action="store_true", help="Clear exhausted models in state.json when resuming")
args = ap.parse_args()

# ---- 경로
TOOL = Path(__file__).resolve().parent
SPEC_PATH = Path(args.spec).expanduser().resolve()
RUN = SPEC_PATH.parent                      # ~/autoresearch_runs/<프로젝트>/<run_id>
RUN_ID = RUN.name
REPO, VENV = RUN / "repo", RUN / "venv"     # 원본 클론(작업 브랜치), 이 실행 전용 venv
OUT = REPO / "research_runs" / RUN_ID       # 산출물. 클론의 .git/info/exclude로 git에서 숨겨 reset·clean을 피한다
EVAL = OUT / "evaluation"                   # prepare.py, metrics.py, test_gate.py, (트랙 B) run_bench.sh, 공개 입력
HIDDEN = RUN / "hidden"                     # 평가 정답. 클론 밖에 두고, 제어기가 채점할 때만 AR_HIDDEN_DIR로 경로를 넘긴다
SELFTEST = OUT / "03_pilot" / "_selftest_hidden"   # builder가 자기 점검에 쓰는 임시 정답 폴더. 호출이 끝나면 지운다
MAIN = OUT / "04_main"
BRANCH = f"autoresearch/{RUN_ID}"
STATE_PATH = RUN / "state.json"             # 클론 밖에 둔다
PROMPTS_SNAP = RUN / "prompts"              # 실행 시작 시 복사한 프롬프트 스냅샷 (실행 중 도구 수정과 섞이지 않게)
PY = str(VENV / "bin" / "python")

# ---- 계획서와 설정: 벤더를 어떻게 부르는지는 providers.yaml, 무엇을 얼마나 부를지는 계획서에만 있다 (겹치지 않음)
SPEC_TEXT = SPEC_PATH.read_text()
CFG = yaml.safe_load(re.search(r"```yaml\n(.*?)\n```", SPEC_TEXT, re.S).group(1))
SRC = Path(CFG["source_repo"]).expanduser().resolve()
PROV_PATH = RUN / "providers.yaml" if (RUN / "providers.yaml").exists() else TOOL / "providers.yaml"   # 실행 폴더 사본 우선
PROV = yaml.safe_load(PROV_PATH.read_text())
TRACKS = CFG["track"] if isinstance(CFG["track"], list) else [t.strip() for t in str(CFG["track"]).split(",")]
if len(TRACKS) != 1 or TRACKS[0] not in ("A", "B", "C", "D"):   # 트랙끼리 후보 목록, 기준 코드, 기록, 채점 기준이 섞이므로 하나만
    raise SystemExit(f"track must be a single value in A, B, C, D (got: {CFG['track']}). Run separate specs for multiple tracks.")
STAGES, BUDGET = CFG.get("stages") or {}, CFG.get("budget") or {}
NEED = ["phase1_recon", "crash_repair", "phase5_audit"] + (["phase1_paper"] if "D" in TRACKS else ["phase2_ideation"]) \
    + (["phase3_pilot"] if {"A", "B", "D"} & set(TRACKS) else []) + [f"phase4_track_{t.lower()}" for t in TRACKS]
NEED_BUDGET = ["max_crash_repairs", "run_limits"] + (["max_iterations"] if {"A", "B", "D"} & set(TRACKS) else []) \
    + (["seeds"] if {"A", "D"} & set(TRACKS) else []) + (["bench_rounds"] if "B" in TRACKS else []) \
    + (["max_debate_rounds"] if "C" in TRACKS else [])   # 쓰는 트랙에 필요한 항목만 요구한다
MISSING = [f"stages.{k}" for k in NEED if k not in STAGES] + [f"budget.{k}" for k in NEED_BUDGET if k not in BUDGET]
if MISSING:
    raise SystemExit(f"Missing required spec fields: {', '.join(MISSING)} (see templates/00_spec_template.md)")
if "D" not in TRACKS and not STAGES["phase2_ideation"].get("critics"):
    raise SystemExit("stages.phase2_ideation.critics is empty (each diverger requires a paired critic)")
PAPER = (SRC / str(CFG.get("paper") or "")).resolve()   # 트랙 D: 재현할 논문. 사용자가 프로젝트 폴더에 넣고 경로를 적는다
if "D" in TRACKS and (not CFG.get("paper") or not PAPER.is_file() or not PAPER.is_relative_to(SRC)):
    raise SystemExit(f"Track D requires 'paper' to point to a local PDF inside the project folder (got: {CFG.get('paper')!r}). "
                     "Papers are not fetched from the web.")


def slots_in(x, path="stages"):
    # 계획서 stages 안의 모든 모델 슬롯 (after_quota 포함)
    if isinstance(x, dict):
        if "provider" in x:
            yield path, x
        for k, v in x.items():
            yield from slots_in(v, f"{path}.{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from slots_in(v, f"{path}[{i}]")


# 계획서가 쓰는 벤더를 사용자가 쓸 수 있는 벤더로 본다(CLI가 깔려 있어도 구독하지 않은 벤더는 계획서에 넣지 않는다).
# 하나뿐이면 분리 규칙을 벤더 대신 모델 단위로 지키고, 한도 초과 대체와 교차 조사도 이 벤더들 안에서만 한다
USED = sorted({s["provider"] for _, s in slots_in(STAGES) if s.get("provider") in PROV["vendors"]})
SOLO = len(USED) == 1
UNIT = "model" if SOLO else "vendor"
ADAPT = [f"Spec uses only one vendor ({USED[0]}), so cross-checks use a different model from the same vendor (weaker independence)"] if SOLO else []


def kin(s):
    # 분리 규칙의 단위: 벤더. 계획서가 쓰는 벤더가 하나뿐이면 모델
    return (s["provider"], s["model"]) if SOLO else s["provider"]


BAD = []   # 오타는 그 단계가 호출될 때가 아니라 시작할 때 잡는다
for where, s in slots_in(STAGES):
    v = PROV["vendors"].get(s["provider"])
    if not v:
        BAD.append(f"{where}: unknown provider '{s['provider']}' (available: {', '.join(PROV['vendors'])})")
    elif s.get("model") not in v["aliases"]:
        BAD.append(f"{where}: unknown model '{s.get('model')}' for provider '{s['provider']}' (available: {', '.join(v['aliases'])})")
    elif s.get("effort") not in v["efforts"]:
        BAD.append(f"{where}: unsupported effort '{s.get('effort')}' for provider '{s['provider']}' (available: {', '.join(v['efforts'])})")
for i in range(4):   # 계획서가 쓰는 CLI가 있는가. 자동 업데이트 중에는 실행 파일이 잠깐 없으므로 몇 번 다시 본다
    missing = [k for k in USED if not shutil.which(PROV["vendors"][k]["cmd"][0])]
    if not missing or i == 3:
        break
    print(f"CLI not found: {', '.join(missing)}. Retrying in 15s (auto-update may be in progress)", flush=True)
    time.sleep(15)
BAD += [f"{k}: CLI ({PROV['vendors'][k]['cmd'][0]}) not found. Install it or remove this vendor from the spec" for k in missing]
for k in USED:   # 한도 초과 때 넘어갈 곳이 계획서가 쓰지 않는 벤더면, 쓰는 다른 벤더(없으면 자기)의 강한 순서 목록에서 가장 강한 모델로 바꾼다
    v, fb = PROV["vendors"][k], PROV["vendors"][k].get("fallback_on_quota") or {}
    if fb.get("provider") not in USED:
        alt = next((o for o in USED if o != k), k)
        a = PROV["vendors"][alt]
        v["fallback_on_quota"] = fb = {"provider": alt, **(a.get("escalation_ladder") or [
            {"model": next(iter(a["aliases"])), "effort": a["efforts"][-1]}])[-1]}
        ADAPT.append(f"Adjusted quota fallback for {k} to {alt}/{fb['model']}/{fb['effort']} (configured vendors only)")
    f = PROV["vendors"][fb["provider"]]
    if fb.get("model") not in f["aliases"] or fb.get("effort") not in f["efforts"]:
        BAD.append(f"{PROV_PATH.name} vendors.{k}.fallback_on_quota: invalid model or effort {fb}")
    if v.get("search") and (v["search"].get("model") not in v["aliases"] or v["search"].get("effort") not in v["efforts"]):
        BAD.append(f"{PROV_PATH.name} vendors.{k}.search: invalid model or effort {v['search']}")
if {"A", "C"} & set(TRACKS) and not any(s.get("role") == "lit_search" for s in STAGES["phase1_recon"]["slots"]):
    BAD.append("stages.phase1_recon.slots: Tracks A and C require a slot with role: lit_search for cross-vendor synthesis")
if BAD:
    raise SystemExit(f"Check stage assignments in the spec and {PROV_PATH.name}:\n" + "\n".join(BAD))
AUDIT = STAGES["phase5_audit"]
if AUDIT.get("checker") and kin(AUDIT["checker"]) == kin(AUDIT["reporter"]):
    raise SystemExit(f"phase5_audit checker and reporter must use different {UNIT}s")
if "phase3_pilot" in STAGES and STAGES["phase3_pilot"].get("auditor") and kin(STAGES["phase3_pilot"]["auditor"]) == kin(STAGES["phase3_pilot"]["builder"]):
    raise SystemExit(f"phase3_pilot auditor and builder must use different {UNIT}s")
if "A" in TRACKS and STAGES["phase4_track_a"].get("director") and kin(STAGES["phase4_track_a"]["director"]) == kin(STAGES["phase4_track_a"]["experimenter"]):
    raise SystemExit(f"phase4_track_a director and experimenter must use different {UNIT}s")
MID_REVIEW_GATE = str(BUDGET.get("mid_review_gate") or "ask").strip().lower()
if "A" in TRACKS and MID_REVIEW_GATE not in ("ask", "auto", "off"):
    raise SystemExit(f"budget.mid_review_gate must be 'ask', 'auto', or 'off' (got: {BUDGET.get('mid_review_gate')!r})")
LIMITS = BUDGET["run_limits"]
CONTRACT = CFG.get("evaluation_contract") or {}
DIRECTION = CONTRACT.get("direction", "higher_is_better")
_METRIC_STR = str(CONTRACT.get("metric") or "")
if "A" in TRACKS and re.search(r"(?:vs\.?|over|minus|above|below)\s+base|delta[\s_-]*(?:vs|over|from)[\s_-]*base|기준선\s*대비|대비\s*차이", _METRIC_STR, re.I):
    ADAPT.append(f"Primary metric '{_METRIC_STR}' looks relative to a baseline; Track A primary_metric should be an absolute per-case score (put deltas in secondary_metrics).")

if "D" in TRACKS:                                       # 뒤 단계(채점 코드, 사전 감사, 재현, 감사)도 논문 원문을 열 수 있게 위치를 알린다
    SPEC_TEXT += (f"\n\n재현할 논문의 위치(클론 안): {REPO / '.ar_refs' / 'paper' / PAPER.name}"
                  " (글자로 뽑은 것이 있으면 같은 폴더의 paper.txt)\n")

# 작성 모델과 반박·감사 모델은 계열(벤더)이 달라야 한다. 한도 초과로 대체되면 감사 때 실제 모델로 다시 보고 경고한다.
MAIN_KINS = {kin(STAGES[f"phase4_track_{t.lower()}"][r])
             for t, r in (("A", "experimenter"), ("B", "worker"), ("C", "prover"), ("D", "reproducer")) if t in TRACKS}
if "D" in TRACKS and kin(STAGES["phase1_paper"]["reader"]) == kin(STAGES["phase1_paper"]["cross_reader"]):
    raise SystemExit(f"Track D reader and cross_reader must use different {UNIT}s")
if "C" in TRACKS and kin(STAGES["phase4_track_c"]["prover"]) == kin(STAGES["phase4_track_c"]["refuter"]):
    raise SystemExit(f"Track C prover and refuter must use different {UNIT}s")
if MAIN_KINS & {kin(a) for a in STAGES["phase5_audit"]["auditors"]}:
    raise SystemExit(f"Phase 5 auditors must differ from main-loop {UNIT}s (main: {', '.join('/'.join(k) if SOLO else k for k in MAIN_KINS)})")
SPLIT_LOCK = (CFG.get("constraints") or {}).get("split_lock") or []
SPLIT_LOCK = [SPLIT_LOCK] if isinstance(SPLIT_LOCK, str) else SPLIT_LOCK
_REPO_ROOT = REPO.resolve()
for _s in SPLIT_LOCK:
    if not isinstance(_s, str) or not _s.strip():
        raise SystemExit(f"constraints.split_lock contains an empty or invalid entry: {_s!r}")
    _p = Path(_s)
    if _p.is_absolute():
        raise SystemExit(f"constraints.split_lock entries must be relative to the clone (got: {_s!r})")
    if ".git" in _p.parts:
        raise SystemExit(f"constraints.split_lock cannot target .git internals: {_s!r}")
    _target = (REPO / _p).resolve()
    if not _target.is_relative_to(_REPO_ROOT) or _target == _REPO_ROOT:
        raise SystemExit(f"constraints.split_lock entry escapes or equals the repo root: {_s!r}")
SECOND_PASS = (CFG.get("constraints") or {}).get("timing_rule") == "second_pass"

# ---- 상태
# 같은 실행은 한 번에 하나만 돈다. 운영체제 파일 잠금이라 프로세스가 끝나거나 죽으면 저절로 풀린다
LOCK = open(RUN / ".lock", "a+")
try:
    fcntl.flock(LOCK, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    LOCK.seek(0)
    raise SystemExit(f"This run is already active in another process (PID {LOCK.read().strip() or '?'}). "
                     "Attach to its tmux session to view progress, or press Ctrl-C there to stop it.")
LOCK.seek(0)
LOCK.truncate()
LOCK.write(str(os.getpid()))
LOCK.flush()
if STATE_PATH.exists() and not args.resume:
    raise SystemExit(f"Run already started ({STATE_PATH}). Pass --resume to continue.")
STATE = json.loads(STATE_PATH.read_text()) if STATE_PATH.exists() else {
    "run_id": RUN_ID, "status": "RUNNING", "phase": None, "done": [], "calls": {}, "exhausted": [],
    "slots": {}, "locks": {}, "base_commit": None, "best_commit": None}
STATE["status"] = "RUNNING"
if args.resume and STATE.get("exhausted"):
    if args.reset_quota:
        ADAPT.append(f"Cleared previously exhausted model(s) on resume: {', '.join(STATE['exhausted'])}")
        STATE["exhausted"] = []
    else:
        ADAPT.append(f"Resuming with previously exhausted model(s) still skipped: {', '.join(STATE['exhausted'])} (pass --reset-quota to retry them)")


def save_state():
    tmp = STATE_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(STATE, ensure_ascii=False, indent=2))
    os.replace(tmp, STATE_PATH)


ENV = dict(os.environ, VIRTUAL_ENV=str(VENV), PATH=f"{VENV / 'bin'}:{os.environ['PATH']}", PYTHONDONTWRITEBYTECODE="1")
ENV.pop("PYTHONHOME", None)
ENV.pop("AR_HIDDEN_DIR", None)
ENV.pop("AR_BENCH_ONLY", None)                        # 교대 측정 라운드에서만 제어기가 켠다
SCORE_ENV = dict(ENV, AR_HIDDEN_DIR=str(HIDDEN))     # 제어기가 prepare.py, test_gate.py, metrics.py를 돌릴 때만
BUILD_ENV = dict(ENV, AR_HIDDEN_DIR=str(SELFTEST))   # builder 에이전트의 자기 점검용
FINAL_ENV = dict(ENV, AR_HIDDEN_DIR=str(HIDDEN / "final"))   # 트랙 A 최종 시험 채점용 (본 실험 동안은 쓰지 않는다)


def visible_locks():
    # 에이전트에게 보여 줄 잠긴 파일 (클론 기준 경로). 숨긴 정답 파일은 이름도 알려 주지 않는다
    return [str(Path(k).relative_to("repo")) for k in STATE["locks"] if k.startswith("repo/")]


def _format_locked(paths=None, limit=30):
    paths = visible_locks() if paths is None else paths
    if not paths:
        return "none yet"
    if len(paths) <= limit:
        return ", ".join(paths)
    by_dir = {}
    for p in paths:
        by_dir.setdefault(str(Path(p).parent), []).append(p)
    parts = [items[0] if len(items) == 1 else f"{'(repo root)' if d == '.' else d + '/'} ({len(items)} files)"
             for d, items in sorted(by_dir.items())]
    return ", ".join(parts)


TIMEOUT = BUDGET.get("call_timeout_min")
RUN_TIMEOUT = BUDGET.get("run_timeout_min")   # 실험 스크립트 1회의 시간 상한(분). 없으면 상한 없음
# 시드 병렬(트랙 A/D): 시드 0을 혼자 돌리며 메모리를 재고, 여유가 되면 남은 시드를 동시에 돌린다.
# build_cmd가 있거나 시간을 두 번 재는 실행에서는 끈다 (빌드가 겹치고, 동시 실행은 시간을 늘린다)
SEED_PAR = BUDGET.get("seed_parallel") == "auto" and not CFG.get("build_cmd") and not SECOND_PASS
LESSONS = RUN.parent / "lessons.md"           # 같은 프로젝트의 실행들이 함께 쓰는 교훈 파일. 사람이 고치거나 지워도 된다
for a in ADAPT:
    print(f"[Notice] {a}", flush=True)
def _prompts_dir():
    return PROMPTS_SNAP if PROMPTS_SNAP.is_dir() else TOOL / "prompts"


LANG = str(CFG.get("language") or "en").strip().lower()
llm.setup(PROV, LIMITS, STATE, save_state, {
    "out_dir": OUT, "eval_dir": EVAL, "branch": BRANCH, "venv": VENV, "language": LANG,
    "locked": _format_locked()}, RUN / "llm_logs",
    TIMEOUT * 60 if TIMEOUT else None, prompts_dir=_prompts_dir())


# ---- 공통 도구
class Stop(Exception):
    # 오류가 아닌 멈춤: 파일럿 신호 없음, 트랙 C 기각, push 거절 등.
    # by_user=True는 사람이 tmux에서 직접 고른 멈춤(q, push 거절)이라 Slack으로 다시 알리지 않는다
    def __init__(self, msg, by_user=False):
        super().__init__(msg)
        self.by_user = by_user


def clip(s, n):
    s = " ".join(str(s).split())
    return s if len(s) <= n else s[:n - 3] + "..."


def lead(text, n=2, w=160):
    # 글의 첫 절에서 제목 줄을 뺀 앞 n줄. 줄마다 w자로 자른다 (Slack 알림용)
    para = re.split(r"\n\s*\n", (text or "").strip(), maxsplit=1)[0].splitlines()
    return "\n".join(clip(x, w) for x in [x for x in para if not re.fullmatch(r"\s*(\*\*[^*]+\*\*|#+\s.*)\s*", x)][:n])


def say(msg, slack=None):
    # 화면에는 전체(msg)를, Slack에는 짧은 판(slack)을 보낸다. 자세한 내용은 tmux 화면과 파일에서 본다
    print(msg, flush=True)
    notify.send(slack or msg)


def ask(prompt, allowed=None):
    # 확인 단계 입력. allowed(소문자 선택지 목록)가 있으면 그 밖의 입력은 받지 않고 다시 묻는다.
    # readline을 켜면 방향키·Home·End·Delete가 키 코드로 들어가지 않고 줄 편집으로 동작한다.
    # 그래도 키 코드(ESC로 시작: 방향키, Ctrl/Shift+방향키, PgUp/PgDn, F키, Alt+키 등)나 제어 문자가 남으면 다시 묻는다.
    try:
        import readline  # noqa: F401
    except ImportError:
        pass
    t0 = time.time()
    try:
        while True:
            try:
                if sys.stdin.isatty():
                    import termios
                    termios.tcflush(sys.stdin, termios.TCIFLUSH)   # 대기 중 미리 친 입력으로 자동 승인되지 않게 버퍼를 비운다
            except (ImportError, OSError):
                pass
            try:
                a = input(prompt)
            except EOFError:
                raise Stop("Cannot read interactive input (not running in a TTY/tmux). Resume inside tmux with --resume.")
            except KeyboardInterrupt:
                raise Stop("Stopped at checkpoint via Ctrl-C. Pass --resume to continue.", by_user=True)
            a = a.replace("\x1b[200~", "").replace("\x1b[201~", "").replace("\t", " ").strip()   # 붙여넣기 표시, 탭
            if any(ord(c) < 32 or ord(c) == 127 or 0x80 <= ord(c) < 0xA0 for c in a):
                print("Ignored input containing control/arrow escape codes. Please try again. "
                      "(To scroll in tmux: press Ctrl-b then [, and q to exit scroll mode)", flush=True)
                continue
            if allowed is not None and a.lower() not in allowed:
                print(f"'{a}' is not a valid option for this prompt. Please try again.", flush=True)
                continue
            return a
    finally:
        STATE["wait_sec"] = STATE.get("wait_sec", 0) + time.time() - t0   # 사람을 기다린 시간은 단계별 시간에서 뺀다


def sh(cmd, cwd=REPO, check=True, env=None, timeout=None):
    if timeout is None:
        r = subprocess.run(cmd, cwd=cwd, env=env or ENV, capture_output=True, text=True, shell=isinstance(cmd, str),
                           stdin=subprocess.DEVNULL)    # 확인 단계 입력(tmux)을 자식 프로세스가 가져가지 않게
    else:
        p = llm.popen(cmd, cwd=cwd, env=env or ENV, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                      shell=isinstance(cmd, str), stdin=subprocess.DEVNULL)
        try:
            out, err = p.communicate(timeout=timeout)
            r = subprocess.CompletedProcess(cmd, p.returncode, out, err)
        except subprocess.TimeoutExpired:
            llm._killpg(p.pid)
            out, err = p.communicate()
            r = subprocess.CompletedProcess(cmd, 124, out, f"{err}\n[Terminated: exceeded {timeout}s timeout]")
        except BaseException:
            llm._killpg(p.pid)
            p.wait()
            raise
        finally:
            llm.finished(p)
    if check and r.returncode:
        raise RuntimeError(f"Command failed rc={r.returncode}: {cmd}\n{r.stderr[-2000:]}")
    return r


def git(*a, cwd=REPO):
    return sh(["git", *a], cwd=cwd).stdout.strip()


def read(p, default=""):
    p = Path(p)
    return p.read_text() if p.exists() else default


def tail(p, n=40):
    return "\n".join(read(p, "없음").splitlines()[-n:])


def prompt(name, **kw):
    p = _prompts_dir() / name
    if not p.exists():
        p = TOOL / "prompts" / name
    return llm.fill(p.read_text(), kw)


def last_json(text):
    for line in reversed((text or "").strip().splitlines()):
        line = line.strip()
        if line.startswith("{"):
            try:
                return json.loads(line)
            except json.JSONDecodeError:
                pass
    return None


def block_json(text):
    m = re.search(r"```json\s*(.*?)```", text, re.S)
    j = json.loads(m.group(1) if m else text[text.index("{"): text.rindex("}") + 1])
    if not isinstance(j, dict):                         # 배열로 답하면 agent_json이 형식을 고쳐 다시 내라고 요청한다
        raise ValueError("JSON 객체가 아님")
    return j


def sha256(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def _out_stem(out_file):
    p = Path(out_file)
    if p.is_relative_to(OUT):
        return str(p.relative_to(OUT).with_suffix("")).replace("/", "_")
    return f"{p.parent.name}_{p.stem}"


def _actual_meta(out_file, fallback=None):
    m = (STATE.get("actual_models") or {}).get(_out_stem(out_file))
    return m if isinstance(m, dict) and m.get("provider") else (fallback or {})


def _main_kins():
    # 본 실험을 맡은 계열. 계획서의 배정에, 한도 초과로 대체되어 실제로 답한 모델을 더한다
    return MAIN_KINS | {kin(m) for k, m in (STATE.get("actual_models") or {}).items()
                        if re.search(r"^04_main_(?:[ABD]_iter_\d+_agent|C_round_\d+_proof)$", k) and m.get("provider")}


def _fmt_model(meta, fallback=None, with_effort=True):
    m = meta if isinstance(meta, dict) and meta.get("provider") else (fallback or {})
    if not m.get("provider"):
        return "unknown"
    base = f"{m['provider']}/{m['model']}/{m['effort']}" if with_effort and m.get("effort") else f"{m['provider']}/{m['model']}"
    if meta and meta.get("substituted") and meta.get("requested"):
        return f"{base} (fallback from {meta['requested']})"
    return base


def slot(key, default):
    # 더 강한 모델로 바꾼 슬롯은 state에 남겨 --resume 뒤에도 이어 쓴다
    return STATE["slots"].get(key, default)


def agent(key, default, body, out_file, mode, human=False, env=None, session=None, meta=None, timeout_s=None):
    return llm.call(slot(key, default), body, out_file, mode=mode, cwd=REPO, env=env or ENV, human=human,
                    session=session, meta=meta, timeout_s=timeout_s)


SELECT_SCHEMA = ('```json\n{"sota_baselines": [{"id": "plain_mc", "name": "...", "kind": "classical|quantum", "source": "...", "reference": false}],\n'
                 ' "claim_tree": {"utility": "...", "mechanism": "...", "boundary": "..."},\n'
                 ' "selected_candidates": [{"id": "group_sparse_fourier", "title": "...", "target_claim": "(트랙 A만)", "mechanism": "...", '
                 '"quantum_rationale": "(양자 후보만)", "pilot_setup": "...", "kill_if": "...", "rank_reason": "..."}],\n'
                 ' "dropped_candidates": [{"id": "low_rank_proj", "reason": "..."}]}\n```')
MID_REVIEW_SCHEMA = ('```json\n{"verdict": "pivot|deepen|ready", "message_level": "poc_only|promising_incomplete|strong", '
                     '"diagnosis": "...", "act2_focus": "...", '
                     '"new_candidates": [{"id": "short_method_slug", "title": "...", "mechanism": "...", "fixes_failure": "...", "kill_if": "..."}], '
                     '"crucial_experiments": ["..."]}\n```')
VERDICT_SCHEMA = '출력 마지막 줄에 JSON 한 줄: {"logic_sound": true, "scope_realistic": true, "non_trivial": true, "fatal_flaws": []}'
CRITIC_SCHEMA = ('```json\n{"verdicts": [{"id": "<후보 id>", "verdict": "accept|revise|reject", "reason": "...", '
                 '"request": "revise일 때만"}]}\n```')


JUDGE_RE = re.compile(r"\n*```json\s*(\{[^`]*?\"fatal_judgments\"[^`]*?\})\s*```\s*", re.S)   # 보고서 끝의 판단 블록
FIX_SCHEMA = '```json\n{"fixes": [{"find": "보고서 원문 그대로", "replace": "고친 문장", "why": "근거 파일과 값"}]}\n```'


def parse_fixes(text):
    fx = block_json(text).get("fixes")
    if not isinstance(fx, list) or any(not isinstance(f, dict) or not isinstance(f.get("find"), str)
                                       or not isinstance(f.get("replace"), str) for f in fx):
        raise ValueError("fixes 형식이 틀림")
    return fx


def judgments(j):
    # {"fatal_judgments": [...]} → {치명 지적 번호: (verdict, note)}
    out = {}
    for x in j["fatal_judgments"]:
        v = str(x.get("verdict") or "").strip()
        if v in ("인정", "반박") or v.lower() in ("accept", "accepted", "rebut", "rebutted"):
            out[int(x["n"])] = (v, str(x.get("note", "")))
    return out


def parse_critique(final):
    # 비평자 판정. 마지막 회차에도 revise를 내면 결론을 못 낸 것으로 보고 reject로 바꾼다
    def parse(text):
        vs = block_json(text).get("verdicts")
        if not isinstance(vs, list) or not vs or any(
                not isinstance(v, dict) or v.get("verdict") not in ("accept", "revise", "reject") for v in vs):
            raise ValueError("verdicts 형식이 틀림")
        for v in vs:
            if final and v["verdict"] == "revise":
                v["verdict"], v["reason"] = "reject", f"(마지막 회차에도 보완 요청이라 탈락으로 처리) {v.get('reason', '')}"
        return vs
    return parse


def _is_na(val):
    s = str(val or "").strip().lower()
    return not s or s.startswith(("n/a", "na ", "na(", "none", "해당 없음", "해당없음"))


_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")


def parse_selection(text):
    j = block_json(text)
    if not isinstance(j.get("selected_candidates"), list):
        raise ValueError("selected_candidates 배열이 없음")
    seen = set()
    for group in ("sota_baselines", "selected_candidates"):
        for item in j.get(group) or []:
            if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not _ID_RE.fullmatch(item["id"]):
                raise ValueError(f"{group} 항목의 id가 올바르지 않음 (영문, 숫자, _, -, .만 허용): {item!r}")
            if item["id"] in seen:
                raise ValueError(f"중복된 id가 있음: {item['id']}")
            seen.add(item["id"])
    if "A" in TRACKS and j["selected_candidates"]:
        ct = j.get("claim_tree")
        if not isinstance(ct, dict):
            raise ValueError("트랙 A는 claim_tree 객체(utility, mechanism, boundary)가 필요함")
        # 하위 호환: 기존 H1_utility/H2_mechanism/H3_boundary 키도 허용해 정규화한다
        norm = {k: ct.get(k) if k in ct else ct.get(old)
                for k, old in (("utility", "H1_utility"), ("mechanism", "H2_mechanism"), ("boundary", "H3_boundary"))}
        if _is_na(norm["utility"]):
            raise ValueError("claim_tree.utility가 비어 있거나 N/A임")
        if not isinstance(norm["mechanism"], str) or not norm["mechanism"].strip() \
                or not isinstance(norm["boundary"], str) or not norm["boundary"].strip():
            raise ValueError("claim_tree.mechanism과 boundary를 문자열로 채워야 함 (해당 없으면 'N/A (사유)')")
        if _is_na(norm["mechanism"]) and _is_na(norm["boundary"]):
            raise ValueError("claim_tree.mechanism과 boundary 중 최소 하나는 실질적인 검증 축이어야 함")
        j["claim_tree"] = norm
    return j


def parse_verdict(text):
    j = last_json(text)
    if not j or "logic_sound" not in j:
        raise ValueError("판정 JSON 줄이 없음")
    return j


def parse_mid_review(text):
    j = block_json(text)
    v = str(j.get("verdict") or "").strip().lower()
    if v not in ("pivot", "deepen", "ready"):
        raise ValueError("mid_review verdict는 pivot, deepen, ready 중 하나여야 함")
    j["verdict"] = v
    if not isinstance(j.get("new_candidates"), list):
        j["new_candidates"] = []
    if not isinstance(j.get("crucial_experiments"), list):
        j["crucial_experiments"] = []
    return j


def agent_json(key, default, body, out_file, mode, parse, schema, session=None, meta=None, human=False):
    # 정해진 JSON 형식이 틀리면 같은 모델에게 형식만 고쳐 다시 내라고 한 번 요청한다. 두 번째도 틀리면 ValueError
    text = agent(key, default, body, out_file, mode, human=human, session=session, meta=meta)
    try:
        return text, parse(text)
    except ValueError:
        fixed = agent(key, default, prompt("json_fix.md", schema=schema, text=text[-8000:]),
                      Path(out_file).with_name(Path(out_file).stem + "_jsonfix.md"), "readonly", session=session, meta=meta)
        return text, parse(fixed)


def parallel(jobs):
    # jobs: [(slot, body, out_file, mode, human[, meta])]. 같은 단계의 독립 호출을 동시에 돌린다.
    with ThreadPoolExecutor(max(1, len(jobs))) as ex:
        futs = [ex.submit(llm.call, j[0], j[1], j[2], mode=j[3], cwd=REPO, env=ENV, human=j[4],
                          meta=j[5] if len(j) > 5 else None) for j in jobs]
        return [f.result() for f in futs]


def base_python(env):
    p = Path(env).expanduser()
    if p.is_file():
        return str(p)
    if (p / "bin" / "python").exists():
        return str(p / "bin" / "python")
    conda = os.environ.get("CONDA_EXE") or shutil.which("conda")
    if not conda:
        raise RuntimeError(f"base_env '{env}' not found (conda unavailable). Specify a full python executable path.")
    return subprocess.run([conda, "run", "-n", env, "python", "-c", "import sys; print(sys.executable)"],
                          capture_output=True, text=True, check=True).stdout.strip()


_CACHE_DIRS = {"__pycache__", ".pytest_cache"}


def _clean_eval_caches():
    if not EVAL.exists():
        return
    for d in sorted((p for p in EVAL.rglob("*") if p.is_dir() and p.name in _CACHE_DIRS),
                    key=lambda p: len(p.parts), reverse=True):
        shutil.rmtree(d, ignore_errors=True)


def _eval_snapshot():
    snap = {}
    if not EVAL.exists():
        return snap
    for p in EVAL.rglob("*"):
        if p.is_file() and not any(x in _CACHE_DIRS for x in p.relative_to(EVAL).parts):
            st = p.stat()
            snap[str(p.relative_to(EVAL))] = (st.st_mtime_ns, st.st_size)
    return snap


def _leak_pattern():
    pats = [re.escape(str(Path.home())), r"ghp_[A-Za-z0-9]{20,}", r"github_pat_\w{20,}", r"sk-[A-Za-z0-9_-]{20,}",
            r"xox[abprs]-[A-Za-z0-9-]{10,}", r"hooks\.slack\.com/services/", r"pypi-[A-Za-z0-9_-]{20,}", r"AKIA[0-9A-Z]{16}"]
    host = socket.gethostname()
    if len(host) >= 4:
        pats.append(re.escape(host))
    return re.compile("|".join(pats))


def _scan_leaks(paths, base=REPO):
    # 절대경로, 호스트명, 토큰 꼴 문자열, 용량 초과 파일을 찾는다. 찾은 줄의 내용은 보여 주지 않는다(토큰 노출 방지).
    pat, max_mb, problems = _leak_pattern(), PROV["push"]["max_file_mb"], []
    for p in paths:
        if p.is_symlink() or not p.is_file():
            continue
        rel = str(p.relative_to(base)) if p.is_relative_to(base) else str(p)
        if p.stat().st_size > max_mb * 1e6:
            problems.append(f"{rel}: exceeds {max_mb} MB limit")
            continue
        try:
            lines = p.read_text(encoding="utf-8").splitlines()
        except UnicodeDecodeError:
            continue
        problems += [f"{rel}:{i}" for i, ln in enumerate(lines, 1) if pat.search(ln)]
    return problems


def _resolve_split_lock():
    # split_lock 항목을 일반 파일 목록으로 펼친다. 폴더는 내부 파일 전체로 펼치되 chmod 전에 모두 검증한다.
    repo_root = REPO.resolve()
    files, seen = [], set()
    for s in SPLIT_LOCK:
        target = REPO / s
        if not target.exists():
            raise RuntimeError(f"constraints.split_lock path not found in clone: {s}")
        if not target.resolve().is_relative_to(repo_root):
            raise RuntimeError(f"constraints.split_lock path resolves outside clone: {s}")
        if target.is_dir():
            found = []
            for p in sorted(target.rglob("*")):
                if any(x in _CACHE_DIRS or x == ".git" for x in p.relative_to(REPO).parts):
                    continue
                if p.is_file():
                    if not p.resolve().is_relative_to(repo_root):
                        raise RuntimeError(f"constraints.split_lock file resolves outside clone: {p.relative_to(REPO)}")
                    found.append(p)
            if not found:
                raise RuntimeError(f"constraints.split_lock directory contains no files to lock: {s}")
            cands = found
        elif target.is_file():
            cands = [target]
        else:
            raise RuntimeError(f"constraints.split_lock path is neither a regular file nor a directory: {s}")
        for p in cands:
            if p not in seen:
                seen.add(p)
                files.append(p)
    return files


def verify_locks():
    for rel, h in STATE["locks"].items():
        p = RUN / rel
        if not p.exists() or sha256(p) != h:
            raise RuntimeError(f"Locked file modified: {rel}. Halting run due to potential evaluation tampering.")


def lock_eval():
    _clean_eval_caches()
    run_root = RUN.resolve()
    eval_files = sorted(p for p in EVAL.rglob("*") if p.is_file())
    split_files = _resolve_split_lock()
    hidden_files = sorted(p for p in HIDDEN.rglob("*") if p.is_file())
    leaks = _scan_leaks(eval_files)
    if leaks:
        raise RuntimeError(
            "Refusing to lock evaluation/ files that fail pre-push scan (local paths, hostname, tokens, or oversized files):\n"
            + "\n".join(leaks[:30]))
    files, seen = [], set()
    for p in eval_files + split_files + hidden_files:
        if not p.is_file() or not p.resolve().is_relative_to(run_root):
            raise RuntimeError(f"Invalid lock target (must be a regular file inside run workspace): {p}")
        if p not in seen:
            seen.add(p)
            files.append(p)
    for p in files:
        p.chmod(0o444)
        STATE["locks"][str(p.relative_to(RUN))] = sha256(p)
    (OUT / "lock.json").write_text(json.dumps({k: STATE["locks"][f"repo/{k}"] for k in visible_locks()}, indent=2))
    llm.CTX["locked"] = _format_locked()
    save_state()


def repair(work, cmd, log, n, env=None):
    agent("crash_repair", STAGES["crash_repair"], prompt("crash_repair.md", cmd=cmd, log=log[-6000:], work=work),
          Path(work) / f"repair_{n:02d}.md", "full", env=env)


def run_script(script, res, env):
    # 실험 스크립트 한 번. 새 프로세스 그룹으로 띄우고, 시간 상한을 넘기거나 제어기가 멈추면 스크립트가 띄운 프로세스까지 끝낸다
    p = llm.popen(["bash", str(script), str(res)], cwd=REPO, env=env, stdin=subprocess.DEVNULL,
                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        out = p.communicate(timeout=RUN_TIMEOUT * 60 if RUN_TIMEOUT else None)[0]
        return p.returncode, out
    except subprocess.TimeoutExpired:
        llm._killpg(p.pid)
        return 124, p.communicate()[0] + f"\n[Terminated: exceeded {RUN_TIMEOUT}m run timeout]"
    except BaseException:
        llm._killpg(p.pid)
        p.wait()
        raise
    finally:
        llm.finished(p)


def run_once(script, res, seed=0, extra=None):
    # build_cmd → script 실행 한 번 (second_pass면 두 번 돌려 두 번째 시간만 쓴다). 반환: (종료 코드, 로그, 시간)
    env = dict(ENV, AR_SEED=str(seed), **(extra or {}))
    b = sh(CFG["build_cmd"], check=False, env=env) if CFG.get("build_cmd") else None
    if b is not None and b.returncode:
        return b.returncode, f"[build_cmd failed]\n{b.stdout}{b.stderr}", None
    rc, log, wall = 0, "", None
    for _ in range(2 if SECOND_PASS else 1):
        shutil.rmtree(res, ignore_errors=True)
        res.mkdir(parents=True)
        t0 = time.perf_counter()
        rc, log = run_script(script, res, env)
        wall = time.perf_counter() - t0
        if rc:
            break
    return rc, log, wall


def score(res, wall, regime=None, final=False, verify=True, extra=None):
    # metrics.py는 제어기만 돌리고, 이때만 숨긴 정답 경로를 넘긴다. regime은 prepare.py가 미리 만든 입력 변형의 이름
    # final=True면 최종 시험 정답으로 채점한다. 입력을 바꿔 끼운 동안이라 잠금 확인은 부르는 쪽이 앞뒤로 한다
    # ponytail: 에이전트와 같은 리눅스 사용자라 정답 폴더를 일부러 찾아 읽는 것까지는 막지 못한다 (막으려면 별도 사용자나 컨테이너)
    if not final and verify:
        verify_locks()
    to = RUN_TIMEOUT * 60 if RUN_TIMEOUT else None
    r = sh([PY, str(EVAL / "metrics.py"), str(res)] + ([regime] if regime else []), check=False,
           env=dict(FINAL_ENV if final else SCORE_ENV, **(extra or {})), timeout=to)
    s = last_json(r.stdout) or {"guard_pass": False, "primary_metric": None,
                                 "guard_reason": f"No metrics.py JSON output: {r.stderr[-300:]}"}
    s.setdefault("wall_time_sec", wall)
    return s


def run_case(work, script, seed=0, by_case=False, done=None, extra=None):
    # script를 실행해 work/result에 결과를 만들고 채점한다. 비정상 종료(crash)면 수리 후 다시 돈다.
    # by_case=True(트랙 A 본 실험)면 result 아래 경우별 폴더(<모델 id> 또는 <모델 id>@<regime>)를 하나씩 채점한다.
    # done: 이미 돌려 둔 실행의 (종료 코드, 로그, 시간). 있으면 첫 실행을 건너뛰고 그 결과를 채점한다
    res = work / "result"
    for attempt in range(BUDGET["max_crash_repairs"] + 1):
        rc, log, wall = done if done and attempt == 0 else run_once(script, res, seed, extra)
        work.mkdir(parents=True, exist_ok=True)
        (work / "run.log").write_text(log)
        if rc == 0:
            break
        if attempt == BUDGET["max_crash_repairs"]:
            return {"status": "crash", "guard_pass": False, "primary_metric": None, "wall_time_sec": wall,
                    "guard_reason": log[-300:]}
        repair(work, f"AR_SEED={seed} bash {script} {res}", log, attempt + 1)
    if by_case:
        verify_locks()                                   # 시드당 한 번만 잠금 해시 확인 (경우별 중복 해싱 제거)
        want = {str(c["id"]) for c in claims()} if "D" in TRACKS else None   # 트랙 D는 고른 주장의 폴더만 (cache/ 등은 뺀다)
        cases = {c.name: score(c, wall, c.name if "D" in TRACKS else c.name.split("@", 1)[1] if "@" in c.name else None,
                               verify=False)
                 for c in sorted(p for p in res.iterdir() if p.is_dir() and (want is None or p.name in want))}
        s = {"status": "ok", "wall_time_sec": wall, "cases": cases or {"(no case dir)": {
            "guard_pass": False, "primary_metric": None, "guard_reason": "No per-case subdirectories found under result/"}}}
    else:
        s = score(res, wall, extra=extra)
        s["status"] = "ok"
    s["repaired"] = attempt > 0
    (work / "score.json").write_text(json.dumps(s, ensure_ascii=False, indent=2))
    return s


SCORE_RESERVED = {"guard_pass", "guard_reason", "primary_metric", "direction", "wall_time_sec",
                  "secondary_metrics", "status", "repaired", "paper_value", "trend_ok", "scale_ok", "note"}


def nums(rows, key="primary_metric"):
    return [r[key] for r in rows
            if isinstance(r.get(key), (int, float)) and not isinstance(r.get(key), bool) and math.isfinite(r[key])]


def _extract_secondary(r):
    # metrics.py가 secondary_metrics에 넣은 값(또는 score JSON 최상위의 추가 수치 키)을 뽑는다
    out = {}
    if not isinstance(r, dict):
        return out
    sm = r.get("secondary_metrics")
    if isinstance(sm, dict):
        for k, v in sm.items():
            if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v):
                out[str(k)] = v
            elif isinstance(v, str) and v.strip() and len(v.strip()) <= 24:
                out[str(k)] = v.strip()
    for k, v in r.items():
        if k not in SCORE_RESERVED and k not in out and isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v):
            out[str(k)] = v
    return out


def _fmt_secondary(sec, limit=5):
    if not isinstance(sec, dict) or not sec:
        return "-"
    items = sorted(sec.items())
    parts = [f"{k}={v:.4g}" if isinstance(v, float) else f"{k}={v}" for k, v in items[:limit]]
    if len(items) > limit:
        parts.append(f"+{len(items) - limit}")
    return ", ".join(parts).replace("|", "/")


def _case_descriptions():
    # 파일럿, 중간 리뷰, 누적 비교표, 최종 시험표가 공통으로 참조하는 경우별 한 줄 설명 맵
    sel = json.loads(read(OUT / "02_ideation" / "02_selected.json") or "{}")
    rev = json.loads(read(MAIN / "mid_review.json") or "{}")
    return {"current_code": "Baseline code",
            **{b["id"]: b.get("name", "") for b in sel.get("sota_baselines") or [] if isinstance(b, dict) and b.get("id")},
            **{c["id"]: c.get("title", "") for c in sel.get("selected_candidates") or [] if isinstance(c, dict) and c.get("id")},
            **{c["id"]: c.get("title", "") for c in rev.get("new_candidates") or [] if isinstance(c, dict) and c.get("id")},
            **{c["id"]: c.get("claim", "") for c in claims() if isinstance(c, dict) and c.get("id")}}


def _case_label(k, desc, limit=40):
    base = k.split("@", 1)[0]
    d = str(desc.get(k) or desc.get(base) or "").strip()
    if not d:
        pref = max((p for p in desc if p and base.startswith(f"{p}_")), key=len, default="")
        if pref and desc.get(pref):
            d = f"{desc[pref]} ({base[len(pref) + 1:]})"
    return d[:limit].replace("|", "/") or "-"


def _ok_seeds(v, k):
    # 트랙 D 판정 칸: 모든 시드에서 맞았는지와 맞은 시드 수
    return f"{(v or {}).get(k)}" + (f" ({v[f'{k}_seeds']})" if v and v.get(f"{k}_seeds") else "")


def case_table(cases):
    # 경우별 비교표 (마크다운). 누적표에는 그 값을 낸 시도 번호가 붙는다
    desc = _case_descriptions()
    has_sec = any(v.get("secondary_metrics") for v in cases.values())
    sh = " Secondary |" if has_sec else ""
    sd = "---|" if has_sec else ""
    if any("trend_ok" in v for v in cases.values()):   # 트랙 D: 주장마다 논문 값과 재현 값, 경향과 크기 수준
        return (f"| Claim | Description | Paper Value | Repro Mean | SE |{sh} Seeds | Trend | Scale | Guard | Attempt |\n"
                f"|---|---|---|---|---|{sd}---|---|---|---|---|\n"
                + "".join(f"| {k} | {_case_label(k, desc)} | {v.get('paper_value')} | {v['primary_metric']} | {v['spread']} |"
                          + (f" {_fmt_secondary(v.get('secondary_metrics'))} |" if has_sec else "")
                          + f" {v['n_seeds']} | {_ok_seeds(v, 'trend_ok')} | {_ok_seeds(v, 'scale_ok')} | {v['guard_pass']} | {v.get('attempt', '')} |\n"
                          for k, v in sorted(cases.items())))
    return (f"| Case | Description | {CONTRACT.get('metric', 'metric')} Mean | SE |{sh} Seeds | Guard | Attempt |\n"
            f"|---|---|---|---|{sd}---|---|---|\n"
            + "".join(f"| {k} | {_case_label(k, desc)} | {v['primary_metric']} | {v['spread']} |"
                      + (f" {_fmt_secondary(v.get('secondary_metrics'))} |" if has_sec else "")
                      + f" {v['n_seeds']} | {v['guard_pass']} | {v.get('attempt', '')} |\n" for k, v in sorted(cases.items())))


def summarize(per):
    # 경우별 시드 결과 → 시드 평균, 평균의 표준오차. 모든 시드에서 guard를 통과해야 guard_pass
    cases = {}
    for name, runs in per.items():
        vals = nums(runs)
        secs = [_extract_secondary(r) for r in runs]
        sec = {}
        for sk in sorted({k for d in secs for k in d}):
            svals = [d[sk] for d in secs if sk in d]
            snums = [x for x in svals if isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)]
            if snums:
                sec[sk] = statistics.mean(snums)
            elif svals:
                sec[sk] = svals[0]
        cases[name] = {"guard_pass": all(r.get("guard_pass") for r in runs) and len(vals) == BUDGET["seeds"],
                       "primary_metric": statistics.mean(vals) if vals else None,
                       "spread": statistics.stdev(vals) / len(vals) ** 0.5 if len(vals) > 1 else None,
                       "n_seeds": len(vals), "wall_time_sec": statistics.mean(nums(runs, "wall_time_sec") or [0]),
                       "guard_reason": next((r.get("guard_reason", "") for r in runs if not r.get("guard_pass")), ""),
                       **({"secondary_metrics": sec} if sec else {}),
                       **{k: all(r.get(k) for r in runs) for k in ("trend_ok", "scale_ok") if any(k in r for r in runs)},
                       **{f"{k}_seeds": f"{sum(bool(r.get(k)) for r in runs)}/{len(runs)}"
                          for k in ("trend_ok", "scale_ok") if any(k in r for r in runs)},
                       **({"paper_value": next(r["paper_value"] for r in runs if "paper_value" in r)}
                          if any("paper_value" in r for r in runs) else {})}   # 트랙 D: 모든 시드에서 경향·크기 수준이 맞아야 참
    return cases


GPU_PROBE = """import time
try:
    import torch
    while True:
        print(torch.cuda.mem_get_info()[0], flush=True)
        time.sleep(0.5)
except Exception:
    pass
"""

_GPUS = None


def detect_gpus():
    # 사용 가능한 GPU 목록을 한 번만 확인한다. CUDA_VISIBLE_DEVICES가 있으면 그것을 따른다
    global _GPUS
    if _GPUS is not None:
        return _GPUS
    cvd = ENV.get("CUDA_VISIBLE_DEVICES")
    if cvd is not None:
        _GPUS = [x.strip() for x in cvd.split(",") if x.strip() and x.strip().lower() not in ("-1", "none")]
        return _GPUS
    r = sh([PY, "-c", "import torch; print(torch.cuda.device_count())"], check=False, timeout=10)
    if r.returncode == 0 and r.stdout.strip().isdigit():
        _GPUS = [str(i) for i in range(int(r.stdout.strip()))]
        return _GPUS
    r = sh(["nvidia-smi", "-L"], check=False, timeout=10) if shutil.which("nvidia-smi") else None
    _GPUS = [str(i) for i in range(len(r.stdout.splitlines()))] if r and r.returncode == 0 else []
    return _GPUS


def _thread_env(k):
    # 병렬 시드 실행 시 BLAS/OpenMP/PyTorch 스레드 과구독을 막는다
    t = str(max(1, (os.cpu_count() or 1) // max(k, 1)))
    keys = ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS", "TORCH_NUM_THREADS")
    return {key: t for key in keys if key not in ENV}


def free_ram():
    return int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text()).group(1)) * 1024


def measure_parallel(fn, rest, gpus):
    # 첫 시드를 혼자 돌리면서 0.5초마다 남은 RAM과 GPU 메모리를 읽고, 1.3배 여유 기준으로 남은 시드의 동시 실행 수(k)를 정한다.
    # 멀티 GPU(N장)면 장치당 동시 실행 수 × N장으로 확장해 시드마다 GPU를 나누어 배정한다.
    probe_env = dict(ENV, CUDA_VISIBLE_DEVICES=gpus[0]) if gpus else ENV
    probe = subprocess.Popen([PY, "-c", GPU_PROBE], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env=probe_env)
    line = probe.stdout.readline()               # 첫 값이 나오거나(시작 전 여유) torch/GPU가 없어 바로 끝난다
    gpu, ram, stop = ([int(line)] if line.strip() else []), [free_ram()], threading.Event()

    def watch_gpu():
        for ln in probe.stdout:
            if ln.strip().isdigit():
                gpu.append(int(ln))

    def watch_ram():
        while not stop.wait(0.5):
            ram.append(free_ram())

    ws = [threading.Thread(target=f, daemon=True) for f in (watch_gpu, watch_ram)]
    for w in ws:
        w.start()
    try:
        res = fn()
    finally:
        stop.set()
        probe.kill()
        probe.wait()
        for w in ws:
            w.join()
    bounds = [rest, os.cpu_count() or 1]
    if ram and ram[0] > min(ram):
        bounds.append(int(ram[0] / (1.3 * (ram[0] - min(ram)))))
    if gpu and gpu[0] > min(gpu):
        per_gpu = max(1, int(gpu[0] / (1.3 * (gpu[0] - min(gpu)))))
        bounds.append(per_gpu * max(len(gpus), 1) if len(gpus) >= 2 else int(gpu[0] / (1.3 * (gpu[0] - min(gpu)))))
    return res, max(min(bounds), 1)


def run_parallel_seeds(script, tasks, k, gpus, extra=None):
    # tasks: [(seed, res_dir), ...]. 멀티 GPU면 시드마다 GPU를 번갈아 배정한다
    base_extra = {**_thread_env(k), **(extra or {})}

    def one(item):
        idx, (sd, res_dir) = item
        ex = dict(base_extra, CUDA_VISIBLE_DEVICES=gpus[idx % len(gpus)]) if len(gpus) >= 2 else base_extra
        return sd, run_once(script, res_dir, sd, ex)

    with ThreadPoolExecutor(k) as pool:
        return dict(pool.map(one, enumerate(tasks)))


def attempt_a(work):
    # 트랙 A 시도 1회: run.sh를 시드(AR_SEED)마다 돌리고, 경우(모델 × regime)마다 제어기가 채점해
    # 시드 평균과 평균의 표준오차를 낸다. 모든 경우가 모든 시드에서 guard를 통과해야 채택한다
    script = work / "run.sh"
    if not script.exists():
        return {"status": "crash", "guard_pass": False, "cases": {}, "guard_reason": "run.sh not found"}
    n, gpus = BUDGET["seeds"], detect_gpus() if SEED_PAR else []
    for _ in range(BUDGET["max_crash_repairs"] + 1):
        per, k, runs, restarted = {}, 1, {}, False
        for sd in range(n):
            if sd == 0 and SEED_PAR and n > 2:
                s, k = measure_parallel(lambda: run_case(work / "seed_0", script, 0, by_case=True), n - 1, gpus)
            else:                                # 동시에 돌려 둔 실행이 정상 종료했으면 채점만 하고, 죽었으면 혼자 다시 돌린다
                s = run_case(work / f"seed_{sd}", script, sd, by_case=True, done=runs.get(sd) if runs.get(sd, (1,))[0] == 0 else None)
            if s["status"] == "crash":
                return {**s, "cases": {}}
            if sd > 0 and s.get("repaired"):     # 뒤 시드에서 코드를 고쳤으면 앞 시드와 버전이 섞이지 않게 처음부터 다시 잰다
                restarted = True
                break
            for name, sc in s["cases"].items():
                per.setdefault(name, []).append(sc)
            if sd == 0 and k > 1:                # 남은 시드를 k개씩 동시에 실행. 채점과 수리는 위에서 하나씩 한다
                runs = run_parallel_seeds(script, [(x, work / f"seed_{x}" / "result") for x in range(1, n)], k, gpus)
                g_note = f" (across {len(gpus)} GPUs)" if len(gpus) >= 2 else ""
                print(f"[{RUN_ID}] Running seeds 1..{n - 1} in parallel (workers={k}{g_note}). Seeds to rerun solo: "
                      f"{[x for x, r in runs.items() if r[0]] or 'none'}", flush=True)
        if not restarted:
            break
    else:
        return {"status": "crash", "guard_pass": False, "cases": {}, "guard_reason": "Repeated repairs across seeds prevented consistent code verification"}
    cases = summarize(per)
    (work / "comparison.md").write_text(case_table(cases))   # 제어기가 채점한 이번 시도의 경우별 비교표
    gate = {k: v for k, v in cases.items() if not k.split("@")[0].endswith("_noisy")}   # 노이즈 확인 경우는 기록용
    if not cases:
        gp, reason = False, "No scored cases"
    elif gate:                                   # 트랙 D는 주장끼리 독립이라 하나라도 통과하면 통과한 주장만 채택한다
        gp = (any if "D" in TRACKS else all)(v["guard_pass"] for v in gate.values())
        reason = next((f"{c}: {v['guard_reason']}" for c, v in gate.items() if not v["guard_pass"]), "")
    else:                                        # _noisy만 있는 회차는 유효한 지표가 나와야 기록용으로 채택한다
        gp = all(v["primary_metric"] is not None for v in cases.values())
        reason = next((f"{c}: {v['guard_reason']}" for c, v in cases.items() if v["primary_metric"] is None), "")
    out = {"status": "ok", "cases": cases, "guard_pass": gp, "guard_reason": reason,
           "seed_parallel": k, "seeds_rerun_alone": [x for x, r in runs.items() if r[0]]}   # 동시 실행한 시드의 시간은 혼자 돌 때보다 길다
    (work / "score.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
    return out


def bench_pair(work, commits, rounds):
    # 커밋 둘을 라운드마다 순서를 바꿔 번갈아 잰다(순서 효과를 줄인다). 반환: {이름: [채점 결과, ...]}
    # guard는 커밋마다 이미 통과했으므로 라운드에서는 AR_BENCH_ONLY=1로 metric 세트만 돈다 (이 변수를 모르는 예전 하네스는 전부 돈다)
    runs, order, bo = {k: [] for k in commits}, list(commits), {"AR_BENCH_ONLY": "1"}
    for r in range(rounds):
        for label in (order if r % 2 == 0 else order[::-1]):
            git("checkout", "-q", "-f", "--detach", commits[label])
            git("clean", "-fd")
            d = work / f"round_{r + 1}_{label}"
            rc, log, wall = run_once(EVAL / "run_bench.sh", d / "result", extra=bo)
            sc = score(d / "result", wall, extra=bo) if rc == 0 else {
                "guard_pass": False, "primary_metric": None, "guard_reason": f"Crashed during benchmark: {log[-200:]}"}
            (d / "score.json").write_text(json.dumps(sc, ensure_ascii=False, indent=2))
            runs[label].append(sc)
    git("checkout", "-q", "-f", BRANCH)                 # 작업 브랜치는 마지막 커밋(트랙 B 시도면 후보)을 가리킨다
    git("clean", "-fd")
    return runs


# ponytail: 고정값. 같은 커밋끼리 3라운드씩 비교하면 한 경우의 잡음이 보통 8%, 드물게 14%까지 나왔다(5라운드면 훨씬 작다).
# 프로젝트마다 달라지면 계획서 항목으로 뺀다
CASE_GAIN_PCT, CASE_LOSS_PCT = 10.0, 5.0


def case_gains(cand, best):
    # 경우별 비교: metrics.py의 "cases"(경우 이름: 측정값, 주 지표와 같은 단위와 방향)를 라운드 중앙값끼리 비교한다.
    # 두 커밋의 모든 라운드가 guard를 통과하고 모든 라운드의 경우 이름과 유한한 값이 같을 때만 한다 (빠진 경우로 악화가 가려지지 않게)
    # gain_pct는 양수가 좋아진 쪽. all_better/all_worse는 cand의 모든 라운드 값이 best의 모든 라운드 값보다 좋은지/나쁜지
    rows = [x.get("cases") for x in cand + best]
    keys = set(rows[0]) if rows and isinstance(rows[0], dict) else set()
    if not keys or not all(x.get("guard_pass") and nums([x]) for x in cand + best) \
            or not all(isinstance(r, dict) and set(r) == keys and all(nums([r], k) for k in keys) for r in rows):
        return {}
    sign, gain = -1 if DIRECTION == "lower_is_better" else 1, {}
    for key in sorted(keys):
        c, b = [x["cases"][key] for x in cand], [x["cases"][key] for x in best]
        g = pct(statistics.median(c), statistics.median(b))
        if g is None:                                   # 비교할 수 없는 경우(기준값 0 등)가 있으면 경우별 판정을 하지 않는다
            return {}
        gain[key] = {"gain_pct": g, "all_better": min(sign * v for v in c) > max(sign * v for v in b),
                     "all_worse": max(sign * v for v in c) < min(sign * v for v in b)}
    return gain


def attempt_b(work):
    # 트랙 B 시도 1회: (1) 한 번 실행해 오류와 guard 확인 (crash면 수리) (2) 후보를 작업 브랜치에 임시 커밋
    # (3) 후보와 현재 최고 커밋을 번갈아 bench_rounds번씩 재고 중앙값을 비교한다 (라운드마다 순서를 바꿔 순서 효과를 줄인다)
    s = run_case(work / "check", EVAL / "run_bench.sh")
    if s["status"] == "crash" or not s.get("guard_pass"):
        return s
    git("add", "-A")
    git("commit", "--allow-empty", "-q", "-m", "candidate (benchmarking)")
    net = sum(int(a) - int(d) for a, d, _ in (ln.split("\t", 2) for ln in
                                               git("diff", "--numstat", STATE["best_commit"], "HEAD").splitlines()) if a != "-")
    runs = bench_pair(work, {"cand": git("rev-parse", "HEAD"), "best": STATE["best_commit"]}, BUDGET["bench_rounds"])
    cv = nums([x for x in runs["cand"] if x.get("guard_pass")])
    bv = nums([x for x in runs["best"] if x.get("guard_pass")])
    cm = statistics.median(cv) if cv else None
    bm = statistics.median(bv) if bv else None
    cand_ok = all(x.get("guard_pass") for x in runs["cand"]) and len(cv) == len(runs["cand"])
    best_ok = all(x.get("guard_pass") for x in runs["best"]) and len(bv) == len(runs["best"])
    gain = case_gains(runs["cand"], runs["best"])
    # 한 경우라도 중앙값이 CASE_GAIN_PCT 이상 좋아지고 모든 라운드 값이 더 좋으며, 중앙값이 CASE_LOSS_PCT 이상 나빠지고
    # 모든 라운드 값이 더 나쁜 경우가 없고, 전체 지표도 나빠지지 않았으면 채택 후보
    won = [k for k, v in gain.items() if v["gain_pct"] >= CASE_GAIN_PCT and v["all_better"]]
    lost = [k for k, v in gain.items() if v["gain_pct"] <= -CASE_LOSS_PCT and v["all_worse"]]
    delta = pct(cm, bm) if best_ok else None
    out = {"status": "ok", "guard_pass": cand_ok and best_ok, "case_gain": gain,
           "case_win": max(won, key=lambda k: gain[k]["gain_pct"]) if won and not lost and (delta or 0) >= 0 else None,
           "primary_metric": cm, "best_median": bm, "delta_pct": delta, "net_lines": net,
           "spread": (max(cv) - min(cv)) / 2 if cv else None,
           "wall_time_sec": statistics.median(nums(runs["cand"], "wall_time_sec") or [0]),
           "guard_reason": next((x.get("guard_reason", "") for x in runs["cand"] if not x.get("guard_pass")), "")
           or ("" if best_ok else "Guard failed while re-benchmarking best commit")}
    (work / "score.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
    return out


def pct(m, best):
    # 개선 폭(%). 양수가 좋아진 쪽이다.
    if m is None or best in (None, 0):
        return None
    d = (m - best) / abs(best) * 100
    return d if DIRECTION == "higher_is_better" else -d


# ---- 작업 공간: 원본 클론 + 작업 브랜치 + 입력 복사 + venv
def phase_workspace():
    # 복사와 설치는 끝나면 state에 표시한다. 도중에 실패해 --resume하면 표시가 없는 것을 다시 한다
    if not REPO.exists():
        tmp = RUN / "repo.tmp"                          # 다 만든 뒤 이름을 바꾼다 (만들다 끊긴 클론을 완성된 것으로 보지 않게)
        shutil.rmtree(tmp, ignore_errors=True)
        sh(["git", "clone", "--branch", CFG.get("base_branch", "main"), str(SRC), str(tmp)], cwd=RUN)
        git("remote", "remove", "origin", cwd=tmp)
        git("checkout", "-b", BRANCH, cwd=tmp)
        with open(tmp / ".git" / "info" / "exclude", "a") as f:
            f.write(f"\n/research_runs/{RUN_ID}/\n")
        tmp.rename(REPO)
    if not STATE.get("inputs_copied"):
        for rel in CFG.get("copy_inputs") or []:        # 원본에서 git-ignored 상태인 입력을 복사 (링크하지 않음)
            s, d = SRC / rel, REPO / rel
            if s.is_dir():
                shutil.copytree(s, d, dirs_exist_ok=True)
            else:
                d.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(s, d)
        STATE["inputs_copied"] = True
        save_state()
    STATE["base_commit"] = STATE["base_commit"] or git("rev-parse", "HEAD")
    STATE["best_commit"] = STATE["best_commit"] or STATE["base_commit"]
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SPEC_PATH, OUT / "00_spec.md")
    shutil.copy2(PROV_PATH, OUT / "providers.yaml")   # 이번 실행 때의 벤더 호출 규격 기록
    if not PROMPTS_SNAP.exists():                     # 실행 중 도구 프롬프트를 고쳐도 이 실행에 섞이지 않게 스냅샷 고정
        shutil.copytree(TOOL / "prompts", PROMPTS_SNAP)
        llm.PROMPTS = PROMPTS_SNAP
    if not STATE.get("env_ready"):
        sh([base_python(CFG["base_env"]), "-m", "venv", "--clear", "--system-site-packages", str(VENV)], cwd=RUN)
        for c in CFG.get("setup_cmds") or []:
            sh(c)
        STATE["env_ready"] = True
        save_state()
    v = sh([PY, "-m", "pip", "list", "--format=freeze"], check=False).stdout
    (OUT / "env.txt").write_text("".join(f"Notice: {a}\n" for a in ADAPT)
                                 + f"{sh([PY, '--version']).stdout}base_commit {STATE['base_commit']}\n\n{v}")
    _resolve_split_lock()   # Phase 1 전에 split_lock 대상 존재 및 폴더 내부 파일 유무를 먼저 검증한다


# ---- Phase 1: 저장소 내부 자산 + 선행연구(SoTA 기준선, 알려진 결과, 이미 알려진 접근).
# 트랙 A·C는 search가 있는 벤더들이 같은 주제를 따로 조사하고(교차 조사), lit_search 슬롯의 모델이 합치고 검증한다.
# 트랙 B만이면 lit_search 한 번으로 끝낸다
def references():
    # 계획서 references: 사용자가 준 참고 자료. 경로면 클론의 .ar_refs/에 복사하고(git에서 제외되어 push되지 않음),
    # 경로가 아니면(URL, 논문 제목 등) 글 그대로 넘긴다
    refs, out = CFG.get("references") or [], []
    ex = REPO / ".git" / "info" / "exclude"
    if refs and "/.ar_refs/" not in ex.read_text():
        with open(ex, "a") as f:
            f.write("/.ar_refs/\n")
    for r in refs:
        p = Path(str(r)).expanduser()
        p = p if p.is_absolute() else SRC / p
        if p.exists():
            d = REPO / ".ar_refs" / p.name
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(p, d, dirs_exist_ok=True) if p.is_dir() else shutil.copy2(p, d)
            out.append(f"- {d.relative_to(REPO)} (사용자 자료. 먼저 읽는다)")
        else:
            out.append(f"- {r}")
    return "\n".join(out) or "없음"


_CITE_CACHE = {}
CITE_WAITS = (0, 5, 30)                                 # 조회를 시도하기 전에 기다릴 시간(초). 실패하면 다음 칸으로 넘어간다


def check_citations(text):
    # 글에 나온 arXiv 번호와 DOI를 arXiv API와 Crossref/DataCite에서 직접 조회한다(모델 없이). 결과는 마크다운 표
    ids = sorted({m for m in re.findall(r"(?<![\d.])(\d{4}\.\d{4,5})(?:v\d+)?(?!\.?\d)", text) if 1 <= int(m[2:4]) <= 12})
    dois = sorted({d.rstrip(".,;:)]}*_") for d in re.findall(r"\b10\.\d{4,9}/[^\s\"'<>|`\]\u0080-\uffff]+", text)})
    head, rows = {"User-Agent": "AI-autoresearch citation check"}, []
    cell = lambda x: " ".join(str(x).split()).replace("|", "/")

    def arxiv_query(batch):
        xml = urllib.request.urlopen(urllib.request.Request(
            f"https://export.arxiv.org/api/query?id_list={','.join(batch)}&max_results={len(batch)}", headers=head),
            timeout=30).read()
        ns, found = {"a": "http://www.w3.org/2005/Atom"}, {}
        entries = ET.fromstring(xml).findall("a:entry", ns)
        if any(e.findtext("a:title", "", ns).strip() == "Error" for e in entries):
            raise ValueError("arXiv error response")
        for e in entries:
            m = re.search(r"abs/(.+?)(v\d+)?$", e.findtext("a:id", "", ns))
            if m:
                found[m[1]] = (cell(e.findtext("a:title", "", ns)), cell(e.findtext("a:author/a:name", "", ns)),
                               e.findtext("a:published", "", ns)[:4])
        return {x: (f"| arXiv:{x} | Found | {' | '.join(found[x])} |" if x in found else f"| arXiv:{x} | **Not found** | | | |")
                for x in batch}

    # 조회 실패는 잠시 뒤 다시 해 보고, 그래도 실패하면 캐시하지 않는다 (다음 조회 때 다시 한다)
    def lookup_arxiv(chunk):
        for wait in CITE_WAITS:
            time.sleep(wait)
            try:
                return arxiv_query(chunk)
            except ValueError as e:                     # 묶음에 잘못된 번호가 있으면 반으로 나눠 찾는다
                if len(chunk) > 1:
                    h = len(chunk) // 2
                    return {**lookup_arxiv(chunk[:h]), **lookup_arxiv(chunk[h:])}
                why = str(e)
                break
            except Exception as e:
                why = f"HTTP {e.code}" if isinstance(e, urllib.error.HTTPError) else type(e).__name__
        return {x: f"| arXiv:{x} | Lookup failed ({why}) | | | |" for x in chunk}

    lines = {}
    uncached_ids = [x for x in ids if f"arxiv:{x}" not in _CITE_CACHE]
    for k in range(0, len(uncached_ids), 50):
        lines.update({f"arxiv:{x}": line for x, line in lookup_arxiv(uncached_ids[k:k + 50]).items()})

    get = lambda url: json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=20).read())

    def fetch_doi(d):
        q = urllib.parse.quote(d)
        for wait in CITE_WAITS:
            llm._stopping.wait(wait)
            try:
                try:
                    m = get(f"https://api.crossref.org/works/{q}")["message"]
                    dp = (m.get("issued") or {}).get("date-parts") or []
                    t, a, y = (m.get("title") or [""])[0], (m.get("author") or [{}])[0].get("family", ""), \
                        (dp[0][0] if dp and dp[0] else "")
                except urllib.error.HTTPError as e:
                    if e.code != 404:
                        raise
                    m = get(f"https://api.datacite.org/dois/{q}")["data"]["attributes"]
                    c = (m.get("creators") or [{}])[0]
                    t, a, y = (m.get("titles") or [{}])[0].get("title", ""), c.get("familyName") or c.get("name", ""), \
                        m.get("publicationYear", "")
                return f"| doi:{d} | Found | {cell(t)} | {cell(a)} | {y} |"
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    return f"| doi:{d} | **Not found** | | | |"
                why = f"HTTP {e.code}"
            except Exception as e:
                why = type(e).__name__
        return f"| doi:{d} | Lookup failed ({why}) | | | |"

    uncached_dois = [d for d in dois if f"doi:{d}" not in _CITE_CACHE]
    if uncached_dois:
        with ThreadPoolExecutor(min(8, len(uncached_dois))) as ex:
            lines.update({f"doi:{d}": line for d, line in zip(uncached_dois, ex.map(fetch_doi, uncached_dois))})
    _CITE_CACHE.update({k: line for k, line in lines.items() if "| Lookup failed" not in line})
    rows += [_CITE_CACHE.get(k) or lines[k] for k in [f"arxiv:{x}" for x in ids] + [f"doi:{d}" for d in dois]]
    if not rows:
        return "No arXiv IDs or DOIs found in text"
    return "| Citation | Lookup | Title | First Author | Year |\n|---|---|---|---|---|\n" + "\n".join(rows)


def phase_recon():
    st, refs = STAGES["phase1_recon"], references()
    deep = bool({"A", "C"} & set(TRACKS))
    plain = [s for s in st["slots"] if not ((deep or "D" in TRACKS) and s["role"] == "lit_search")]   # 트랙 D는 웹 조사 없음
    finders = (st.get("searchers") or [{"provider": k, **v["search"]} for k, v in PROV["vendors"].items()
                                       if v.get("search") and k in USED]) if deep else []
    texts = parallel([(s, prompt(f"phase1_{s['role']}.md", spec=SPEC_TEXT, references=refs),
                       OUT / "01_recon" / f"recon_{i:02d}.md", "readonly", False) for i, s in enumerate(plain, 1)]
                     + [(s, prompt("phase1_search.md", n=i, track=",".join(TRACKS), spec=SPEC_TEXT, references=refs),
                         OUT / "01_recon" / f"search_{i:02d}.md", "readonly", False) for i, s in enumerate(finders, 1)])
    parts = [f"# {s['role']} ({s['provider']}/{s['model']}/{s['effort']})\n\n{t}" for s, t in zip(plain, texts)]
    if deep:
        synth = next(s for s in st["slots"] if s["role"] == "lit_search")
        who = ", ".join(f"{s['provider']}/{s['model']}" for s in finders)
        reports = "\n\n".join(f"## Searcher {i} ({s['provider']}/{s['model']})\n\n{t}"
                               for i, (s, t) in enumerate(zip(finders, texts[len(plain):]), 1))
        lit = agent("lit_search", synth, prompt("phase1_lit_synth.md", track=",".join(TRACKS), spec=SPEC_TEXT,
                                                references=refs, who=who, reports=reports,
                                                citations=check_citations(reports)),
                    OUT / "01_recon" / "lit_synth.md", "readonly", human=False)
        parts.append(f"# lit_search (cross-survey: {who} / synthesis: {synth['provider']}/{synth['model']}/{synth['effort']})"
                     f"\n\n{lit}\n\n## Citation Verification (controller lookup via arXiv / Crossref / DataCite)\n\n{check_citations(lit)}")
    (OUT / "01_recon.md").write_text("\n\n".join(parts))


def phase_diagnostic():
    # 트랙 A 전용 사전 현상 진단: 아이디어 토론 전에 기존 코드나 최소 기준선으로 실패 원인과 오차 구조를 실측한다.
    # 이미 ideation이나 pilot이 끝난 이전 실행을 --resume할 때와 budget.diagnostic: false일 때는 건너뛴다.
    if "ideation" in STATE["done"] or "pilot" in STATE["done"]:
        return
    if BUDGET.get("diagnostic") is False:
        return
    diag_dir = OUT / "01_diagnostic"
    diag_dir.mkdir(parents=True, exist_ok=True)
    dslot = STAGES.get("phase1_diagnostic") or STAGES["phase4_track_a"]["experimenter"]
    diag_timeout_min = max(15, min(25, int(RUN_TIMEOUT))) if RUN_TIMEOUT else 15
    if TIMEOUT is not None:
        diag_timeout_min = min(diag_timeout_min, max(1, int(TIMEOUT)))
    bmin = max(2, min(10, diag_timeout_min // 2))
    banner = ("> [Controller Note] Preliminary unscored diagnostic probe (single-seed exploratory check, not evaluated by the locked harness). "
              "Treat findings as hypothesis and regime guidance; verify all claims in the pilot and main loop.\n\n")
    git("checkout", "-q", BRANCH)
    git("reset", "--hard", STATE["base_commit"])
    git("clean", "-fd")
    try:
        text = agent("diagnostic", dslot, prompt(
            "phase1_diagnostic.md", spec=SPEC_TEXT, recon=read(OUT / "01_recon.md"),
            lessons=past_lessons(), diag_dir=diag_dir, budget_min=bmin),
            OUT / "01_diagnostic.md", "full", env=ENV, timeout_s=diag_timeout_min * 60)
        body = text.strip() or "Diagnostic probe returned empty output; proceeding to ideation."
        (OUT / "01_diagnostic.md").write_text(banner + body + "\n")
    except Exception as e:
        msg = f"Diagnostic probe failed ({e}); proceeding to ideation without empirical diagnosis.\n"
        print(f"  [Diagnostic] {msg.strip()}", flush=True)
        (OUT / "01_diagnostic.md").write_text(banner + msg)
    finally:
        # 진단 중 작업 트리에 생긴 임시 파일은 지우고, git 제외 경로 아래의 01_diagnostic 산출물만 남긴다
        git("checkout", "-q", BRANCH)
        git("reset", "--hard", STATE["base_commit"])
        git("clean", "-fd")


# ---- 트랙 D: 논문 읽기 → 재현할 주장 고르기 (아이디어 토론 대신)
CLAIMS_SCHEMA = ('```json\n{"claims": [{"id": "C1", "where": "표 2, 3행", "claim": "...", "paper_value": "...", '
                 '"trend": "...", "settings": "...", "missing": ["..."], "cost": "..."}]}\n```')


def parse_claims(text):
    j = block_json(text)
    if not isinstance(j.get("claims"), list) or not j["claims"] or any(not isinstance(c, dict) or not c.get("id")
                                                                       for c in j["claims"]):
        raise ValueError("claims 형식이 틀림")
    return j


def claims():
    # 사용자가 고른 주장 목록
    return json.loads(read(OUT / "01_claims_selected.json") or "{}").get("claims") or []


def phase_paper():
    # 사용자가 준 논문 PDF를 클론의 .ar_refs/로 복사하고(push하지 않음) 글자로 뽑는다. reader가 재현할 주장을 뽑고,
    # 다른 벤더의 cross_reader가 논문과 하나씩 대조해 빠진 주장을 더하고 틀린 값을 고친다
    st, d = STAGES["phase1_paper"], OUT / "01_paper"
    d.mkdir(parents=True, exist_ok=True)
    ex = REPO / ".git" / "info" / "exclude"
    if "/.ar_refs/" not in ex.read_text():
        with open(ex, "a") as f:
            f.write("/.ar_refs/\n")
    pdf = REPO / ".ar_refs" / "paper" / PAPER.name
    pdf.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(PAPER, pdf)
    txt = pdf.parent / "paper.txt"   # 추출 전문도 PDF와 함께 .ar_refs/에 두어 커밋/push에서 제외한다
    if shutil.which("pdftotext"):
        sh(["pdftotext", "-layout", str(pdf), str(txt)], check=False)
    where = f"PDF: {pdf}" + (f"\n글자로 뽑은 것(pdftotext, 표와 수식이 깨졌으면 PDF를 본다): {txt}" if txt.exists() else "")
    code = CFG.get("author_code") or "없음"
    _, a = agent_json("paper_reader", st["reader"], prompt("track_d_claims.md", spec=SPEC_TEXT, paper=where, author_code=code,
                                                           draft="없음 (처음 뽑는다)"), d / "claims_reader.md", "readonly",
                      parse_claims, CLAIMS_SCHEMA)
    _, b = agent_json("paper_cross", st["cross_reader"], prompt("track_d_claims.md", spec=SPEC_TEXT, paper=where,
                                                                author_code=code, draft=json.dumps(a, ensure_ascii=False, indent=1)),
                      d / "claims_cross.md", "readonly", parse_claims, CLAIMS_SCHEMA)
    (OUT / "01_claims.json").write_text(json.dumps(b, ensure_ascii=False, indent=2))


def phase_claims_gate():
    # 확인 단계: 뽑은 주장 가운데 재현할 것을 사람이 고른다
    cs = json.loads(read(OUT / "01_claims.json"))["claims"]
    table = "| ID | Location | Claim | Missing Details |\n|---|---|---|---|\n" + "".join(
        f"| {c['id']} | {str(c.get('where', ''))[:30]} | {str(c.get('claim', ''))[:60]} | {len(c.get('missing') or [])} |\n"
        for c in cs)
    say(f"[{RUN_ID}] Extracted {len(cs)} reproducible claims from the paper. Select claims to test:\n\n{table}\n"
        f"Full list: {OUT / '01_claims.json'}")
    ids = {c["id"] for c in cs}
    while True:
        a = ask("Enter: reproduce all | comma-separated IDs (e.g. C1,C3) | q: stop > ")
        if a.lower() == "q":
            raise Stop("Stopped by user at claim selection", by_user=True)
        pick = [x.strip() for x in a.split(",") if x.strip()] or [c["id"] for c in cs]
        if set(pick) <= ids:
            break
        print(f"Unknown ID(s): {', '.join(sorted(set(pick) - ids))}", flush=True)
    (OUT / "01_claims_selected.json").write_text(json.dumps({"claims": [c for c in cs if c["id"] in pick]},
                                                            ensure_ascii=False, indent=2))


# ---- Phase 2: 아이디어 토론 → 선별. diverger마다 critic 한 명과 1:1로 최대 max_ideation_rounds회 주고받고,
# 보완 요청이 남지 않으면 그 토론은 끝난다. 통과 후보가 없으면 탈락 사유를 알리고 멈춘다
def pair_critics(divs, crits):
    # diverger마다 critic 한 명. 다른 벤더(계획서가 쓰는 벤더가 하나뿐이면 다른 모델) critic을 우선하고, 덜 배정된 critic을 고른다
    used, out = [0] * len(crits), []
    for dv in divs:
        js = [j for j, c in enumerate(crits) if kin(c) != kin(dv)] or list(range(len(crits)))
        j = min(js, key=lambda j: (used[j], j))
        used[j] += 1
        out.append(j)
    return out


def past_lessons():
    # 같은 프로젝트의 지난 실행에서 버려진 것 (이번 실행의 절은 뺀다)
    t = re.sub(rf"^## {re.escape(RUN_ID)} .*?(?=^## |\Z)", "", read(LESSONS), flags=re.S | re.M).strip()
    return "\n".join(t.splitlines()[-120:]) or "없음 (이 프로젝트의 첫 실행)"


def write_lessons():
    # 실행이 끝나면 버려진 것과 그 이유를 원문 그대로(요약하지 않고) 프로젝트 교훈 파일에 남긴다.
    # 이 실행의 절은 통째로 다시 쓰므로 --resume으로 여러 번 끝나도 한 번만 남는다
    sel = json.loads(read(OUT / "02_ideation" / "02_selected.json") or "{}")
    lines = [f"- Dropped in debate {c.get('id')}" + (f" ({c['title']})" if c.get("title") else "") + f": {c.get('reason', '')}"
             for c in sel.get("dropped_candidates") or []]
    lines += [ln for ln in read(MAIN / "notes.md").splitlines() if re.search(r"\[(discard|crash|skip)\]", ln)]
    lines += [f"- Final test guard failed {k}: {v.get('guard_reason', '')[:200]}"
              for k, v in json.loads(read(MAIN / "final_test.json") or "{}").items() if not v.get("guard_pass")]
    v = (STATE.get("track_C") or {}).get("verdict")
    keys = ("logic_sound", "scope_realistic", "non_trivial", "tightness_ok")
    if v and (v.get("counterexamples_found") or v.get("coverage_missing") or not all(v.get(k) for k in keys)):
        more = ("counterexamples_found", "coverage_missing", "fatal_flaws")
        lines.append(f"- Track C last verdict: {json.dumps({k: v.get(k) for k in keys + more}, ensure_ascii=False)}")
    lines += [f"- Fatal audit finding ({x['who']}): {x['text']} -> reporter {x.get('verdict') or 'no verdict'}. {x.get('note', '')}"
              for x in json.loads(read(OUT / "05_audit" / "fatal.json") or "{}").get("items") or []]
    lines += [f"- Reproduction verdict {k}: {x}" for k, x in json.loads(read(MAIN / "reproduction.json") or "{}").items()
              if not x.startswith(("Reproduced", "재현됨"))]
    if STATE["status"] == "STOPPED" and STATE["phase"] != "final":
        lines.append(f"- Stopped ({STATE['phase']}): {STATE.get('stop_reason', '')[:300]}")
    if (MAIN / "mid_review.json").exists():
        try:
            mr = json.loads((MAIN / "mid_review.json").read_text())
            if mr.get("diagnosis"):
                lines.append(f"- Mid-run review ({mr.get('verdict', '?')}): {str(mr['diagnosis'])[:240]}")
        except (json.JSONDecodeError, OSError):
            pass
    mech_lines = [m[1].strip() for ln in read(MAIN / "notes.md").splitlines()
                  if "[keep]" in ln and (m := re.search(r"\|\s*mechanism:\s*(.+)$", ln))]
    for ml in mech_lines[-4:]:
        lines.append(f"- Mechanism noted by the experimenter (written before that attempt was scored, not verified): {ml[:240]}")
    rep = read(OUT / "06_report.md")
    m = re.search(r"^##\s*1\.[^\n]*\n(.*?)(?=^##\s|\Z)", rep, re.S | re.M)
    if m:                                                # 정상 실행으로 입증·반증된 결론도 다음 실행에 남긴다
        concl = [ln.strip() for ln in m[1].splitlines() if ln.strip()][:6]
        lines += [f"- Conclusion summary: {ln[:250]}" for ln in concl]
    title = next((re.sub(r"^(?:연구 (?:명세|계획서)|Research Plan):\s*", "", ln[2:].strip(), flags=re.I)
                  for ln in SPEC_TEXT.splitlines() if ln.startswith("# ")), "")
    block = f"## {RUN_ID} (Track {TRACKS[0]}, {STATE['status']})\n- Spec: {title}\n" + "\n".join(lines or ["- No items recorded"])
    LESSONS.parent.mkdir(parents=True, exist_ok=True)
    with open(LESSONS.with_suffix(".lock"), "a+") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        old = re.sub(rf"^## {re.escape(RUN_ID)} .*?(?=^## |\Z)", "", read(LESSONS), flags=re.S | re.M).strip()
        tmp = LESSONS.with_suffix(".md.tmp")
        tmp.write_text((old + "\n\n" if old else "") + block + "\n")
        os.replace(tmp, LESSONS)


def debate_turn(t, r, R, st, recon, d):
    # 토론 하나의 r회차: diverger 차례 → critic 차례. 비평자 판정 목록을 돌려준다 (형식을 끝내 못 맞추면 None)
    i, final = t["n"], r == R
    dslot, cslot = st["divergers"][i - 1], st["critics"][t["critic"]]
    rule = "이번이 마지막 판정이다. revise는 쓸 수 없다. 완벽하지 않아도 지금 내용으로 accept나 reject를 정한다." if final else ""
    diag = read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략 또는 해당 없음)")
    if r == 1:
        body = prompt("phase2_diverge.md", n=i, track=",".join(TRACKS), lens=dslot.get("lens", "자유"), spec=SPEC_TEXT,
                      recon=recon, diagnostic=diag, max_rounds=R, lessons=past_lessons())
    else:
        body = prompt("phase2_revise.md", round=r, max_rounds=R, critique=read(d / f"t{i:02d}_r{r - 1}_critic.md"),
                      last=" 이번 답 뒤의 판정이 마지막이고, 그때는 보완 요청 없이 채택이나 탈락으로 끝난다." if final else "")
    reply = agent(f"ideation_d{i}", dslot, body, d / f"t{i:02d}_r{r}_diverger.md", "readonly", session=t["dsess"])
    if r == 1:
        cbody = prompt("phase2_critic.md", spec=SPEC_TEXT, recon=recon, diagnostic=diag, ideas=reply, max_rounds=R,
                       final_rule=rule, lessons=past_lessons())
    else:
        cbody = prompt("phase2_recritic.md", round=r, max_rounds=R, reply=reply, final_rule=rule,
                       open_ids=", ".join(k for k, v in t["verdicts"].items() if v["verdict"] == "revise"))
    try:
        return agent_json(f"ideation_c{i}", cslot, cbody, d / f"t{i:02d}_r{r}_critic.md", "readonly",
                          parse_critique(final), CRITIC_SCHEMA, session=t["csess"])[1]
    except ValueError:
        return None


def debate_log(t, d, rounds):
    # 선별자에게 넘길 토론 기록: 회차별 발산자 답과 비평자 판정, 후보별 최종 판정
    st, n = STAGES["phase2_ideation"], t["n"]
    dv, cr = st["divergers"][n - 1], st["critics"][t["critic"]]
    parts = [f"## 토론 {n}: diverger {dv['provider']}/{dv['model']} ↔ critic {cr['provider']}/{cr['model']}"]
    for r in range(1, rounds + 1):
        dfile, cfile = d / f"t{n:02d}_r{r}_diverger.md", d / f"t{n:02d}_r{r}_critic.md"
        if dfile.exists():
            parts += [f"### {r}회차 발산자\n{read(dfile)}", f"### {r}회차 비평자\n{read(cfile, '없음')}"]
    parts.append("### 최종 판정\n" + ("".join(f"- {k}: {v['verdict']} ({v['round']}회차) {v.get('reason', '')}\n"
                                          for k, v in t["verdicts"].items()) or "판정 JSON 없음. 기록을 보고 판단한다\n"))
    return "\n\n".join(parts)


def phase_known_c():
    # 트랙 C: 조사가 계획서의 정리를 이미 증명됐거나 반증됐다고 판정하면, 토론과 증명에 들어가기 전에 사람에게 묻는다
    m = re.search(r"^##\s*(?:(?:명세|계획서)의 정리는 이미 알려져 있는가|Is the target theorem already known\??)\s*\n+(.+?)(?=^##?\s|\Z)",
                  read(OUT / "01_recon.md"), re.S | re.M | re.I)
    body = m[1].strip() if m else ""
    lead = body.lstrip("*- ").lower()
    if not (lead.startswith(("이미 증명됨", "반증됨", "already proven", "disproven"))):
        return
    say(f"[{RUN_ID}] Track C: Literature survey indicates the target theorem may already be known.\n\n{body[:800]}\n\n"
        f"Full report: {OUT / '01_recon.md'}\nContinuing will propose stronger or more general variants instead.",
        f"[{RUN_ID}] Track C: the target theorem may already be known. Answer in tmux.\n{clip(body, 300)}")
    if ask("Enter: continue with stronger variant | q: stop > ", ("", "y", "q")).lower() == "q":
        raise Stop("Stopped by user because the target theorem is already known", by_user=True)


def phase_ideation():
    st, recon, d = STAGES["phase2_ideation"], read(OUT / "01_recon.md"), OUT / "02_ideation"
    R = int(BUDGET.get("max_ideation_rounds", 2))
    I = STATE.setdefault("ideation", {"round": 0, "threads": [
        {"n": i, "critic": j, "open": True, "verdicts": {}, "dsess": {"history": str(d / f"t{i:02d}_diverger.history.md")},
         "csess": {"history": str(d / f"t{i:02d}_critic.history.md")}}
        for i, j in enumerate(pair_critics(st["divergers"], st["critics"]), 1)]})
    while I["round"] < R and any(t["open"] for t in I["threads"]):
        r = I["round"] + 1
        opened = [t for t in I["threads"] if t["open"]]
        print(f"  Debate round {r}/{R}: {len(opened)} active thread(s)", flush=True)
        with ThreadPoolExecutor(len(opened)) as ex:
            res = list(ex.map(lambda t: debate_turn(t, r, R, st, recon, d), opened))
        for t, vs in zip(opened, res):               # state는 모든 토론의 차례가 끝난 뒤 여기서만 고친다
            for v in vs or []:
                t["verdicts"][str(v.get("id"))] = {**v, "round": r}
            t["open"] = bool(vs) and any(v["verdict"] == "revise" for v in vs)
        I["round"] = r
        save_state()
    logs = "\n\n".join(debate_log(t, d, I["round"]) for t in I["threads"])
    (d / "debates.md").write_text(logs)
    diag = read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략 또는 해당 없음)")
    _, sel = agent_json("selector", st["selector"], prompt("phase2_select.md", spec=SPEC_TEXT, recon=recon, diagnostic=diag, debates=logs),
                        d / "selector.md", "readonly", parse_selection, SELECT_SCHEMA)
    (d / "02_selected.json").write_text(json.dumps(sel, ensure_ascii=False, indent=2))
    if not sel.get("selected_candidates"):   # 토론을 처음부터 다시 하지 않는다. 사유를 보고 계획서를 고쳐 새로 실행한다
        raise Stop("Zero candidates passed ideation. Rejection reasons:\n" + "\n".join(
            f"- {c.get('id')}: {c.get('reason', '')}" for c in sel.get("dropped_candidates") or []))


# ---- Phase 3: 평가 하네스 작성 → 자동 점검 → 파일럿 (트랙 A/B)
def harness_check():
    to = RUN_TIMEOUT * 60 if RUN_TIMEOUT else None
    for attempt in range(BUDGET["max_crash_repairs"] + 1):
        shutil.rmtree(HIDDEN, ignore_errors=True)       # 정답은 매번 prepare.py로 새로 만든다
        HIDDEN.mkdir(parents=True)
        _clean_eval_caches()
        r1 = sh([PY, str(EVAL / "prepare.py")], cwd=EVAL, check=False, env=SCORE_ENV, timeout=to)
        before = _eval_snapshot() if r1.returncode == 0 else {}
        r2 = sh([PY, str(EVAL / "test_gate.py")], cwd=EVAL, check=False, env=SCORE_ENV, timeout=to) if r1.returncode == 0 else r1
        _clean_eval_caches()
        log = f"[prepare.py rc={r1.returncode}]\n{r1.stdout}{r1.stderr}\n[test_gate.py rc={r2.returncode}]\n{r2.stdout}{r2.stderr}"
        miss, dirty, leaks = [], [], []
        if r1.returncode == 0 and r2.returncode == 0:
            after = _eval_snapshot()
            dirty = sorted(k for k, v in after.items() if before.get(k) != v)
            if dirty:
                log += ("\n[Controller check] test_gate.py created or modified files inside evaluation/: "
                        + ", ".join(dirty[:20])
                        + ". Use tempfile.TemporaryDirectory() outside evaluation/ and delete leftover test artifacts in evaluation/.")
            if "A" in TRACKS:        # 트랙 A는 regime마다 최종 시험 입력과 정답도 있어야 한다
                regs = sorted(p.name for p in (EVAL / "inputs").glob("*") if p.is_dir()) or ["main"]
                miss = [name for r in regs for name, d in ((f"{EVAL}/inputs/{r}", EVAL / "inputs" / r),
                                                           (f"$AR_HIDDEN_DIR/final/inputs/{r}", HIDDEN / "final" / "inputs" / r),
                                                           (f"$AR_HIDDEN_DIR/final/{r}", HIDDEN / "final" / r)) if not d.is_dir()]
                if miss:
                    log += "\n[Controller check] Missing Track A input or final-test directories: " + ", ".join(miss)
            leaks = _scan_leaks(sorted(p for p in EVAL.rglob("*") if p.is_file()))
            if leaks:
                log += ("\n[Controller check] evaluation/ contains files that fail pre-push scan (local paths, hostname, tokens, or oversized files): "
                        + ", ".join(leaks[:20])
                        + ". Remove leftover logs/artifacts from evaluation/ and avoid hardcoded local paths or hostnames.")
        (OUT / "03_pilot" / "test_gate.log").write_text(log)
        if r1.returncode == 0 and r2.returncode == 0 and not miss and not dirty and not leaks:
            return
        if attempt < BUDGET["max_crash_repairs"]:
            try:
                repair(OUT / "03_pilot", f"cd {EVAL} && python prepare.py && python test_gate.py", log, attempt + 1, env=BUILD_ENV)
            finally:
                shutil.rmtree(SELFTEST, ignore_errors=True)
    raise RuntimeError("prepare.py or test_gate.py failed self-check after max crash repairs")


def pilot_runs():
    pilot = OUT / "03_pilot"
    if "D" in TRACKS:   # 트랙 D: run.sh 하나가 주장마다 폴더를 만들고, 주장마다 채점한다
        s = run_case(pilot / "run", pilot / "run.sh", by_case=True)
        rows = {k: {**v, "status": s["status"]} for k, v in (s.get("cases") or {}).items()} or {"run.sh": s}
    else:
        if "A" in TRACKS:
            cases = {p.name: p / "run.sh" for p in sorted(pilot.iterdir()) if (p / "run.sh").exists()}
        else:  # ponytail: 트랙 B 파일럿은 현재 코드 측정만. 최적화 후보는 Phase 4 루프에서 시도한다
            cases = {"current_code": EVAL / "run_bench.sh"}
        pre = {}
        if "A" in TRACKS and SEED_PAR and len(cases) > 1:
            gpus = detect_gpus()
            k = min(len(cases), len(gpus) if len(gpus) >= 2 else 2, os.cpu_count() or 1)
            base_ex = _thread_env(k)
            items = list(cases.items())
            with ThreadPoolExecutor(k) as ex:
                pre = dict(ex.map(lambda it: (
                    it[1][0], run_once(it[1][1], pilot / it[1][0] / "result", 0,
                                       dict(base_ex, CUDA_VISIBLE_DEVICES=gpus[it[0] % len(gpus)]) if len(gpus) >= 2 else base_ex)),
                    enumerate(items)))
        rows = {name: run_case(pilot / name, script, done=pre.get(name) if pre.get(name, (1,))[0] == 0 else None)
                for name, script in cases.items()}
        if "B" in TRACKS:   # 교대 측정 라운드가 쓰는 guard 생략 모드도 현재 코드에서 통과해야 한다
            rows["current_code_bench_only"] = run_case(pilot / "current_code_bench_only", EVAL / "run_bench.sh",
                                                       extra={"AR_BENCH_ONLY": "1"})
    what = _case_descriptions()
    g4 = lambda x: f"{x:.4g}" if isinstance(x, float) else x
    row_secs = {k: _extract_secondary(v) for k, v in rows.items()}
    has_sec = any(row_secs.values())
    sh, sd = (" Secondary |" if has_sec else ""), ("---|" if has_sec else "")
    table = "Pilot: minimal smoke check (not a performance ranking)\n\n" \
        f"| Case | Description | Status | Guard | Metric |{sh} Time(s) |\n|---|---|---|---|---|{sd}---|\n" + "".join(
        f"| {k} | {_case_label(k, what)} | {v['status']} | {'PASS' if v.get('guard_pass') else 'FAIL'} | {g4(v.get('primary_metric'))} |"
        + (f" {_fmt_secondary(row_secs[k])} |" if has_sec else "")
        + f" {g4(v.get('wall_time_sec'))} |\n" for k, v in rows.items())
    (pilot / "pilot_table.md").write_text(table)
    (pilot / "pilot_brief.md").write_text(   # Slack 알림용 표: 무엇인지, guard, 주 지표만
        "| Case | Description | Guard | Metric |\n|---|---|---|---|\n" + "".join(
            f"| {k} | {_case_label(k, what)} | {'PASS' if v.get('guard_pass') else 'FAIL'} | {g4(v.get('primary_metric'))} |\n"
            for k, v in rows.items()))
    return rows, table


def phase_pilot():
    try:
        track_tasks = prompt(f"phase3_build_{TRACKS[0].lower()}.md", eval_dir=EVAL, pilot_dir=OUT / "03_pilot",
                             author_code=CFG.get("author_code") or "none")
        agent("builder", STAGES["phase3_pilot"]["builder"], prompt(
            "phase3_build.md", track=",".join(TRACKS), spec=SPEC_TEXT, recon=read(OUT / "01_recon.md"),
            diagnostic=read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략 또는 해당 없음)"),
            selected=read(OUT / ("01_claims_selected.json" if "D" in TRACKS else "02_ideation/02_selected.json")),
            track_tasks=track_tasks, eval_dir=EVAL, pilot_dir=OUT / "03_pilot", author_code=CFG.get("author_code") or "none"),
            OUT / "03_pilot" / "builder.md", "full", env=BUILD_ENV)
    finally:
        shutil.rmtree(SELFTEST, ignore_errors=True)     # 자기 점검용 정답은 남기지 않는다
    harness_check()
    rows, table = pilot_runs()
    if "A" in TRACKS:   # 트랙 A는 선별 후보 중 하나 이상이 guard를 통과해야 한다. 기준선은 세지 않는다
        base_ids = {b.get("id") for b in json.loads(read(OUT / "02_ideation" / "02_selected.json", "{}"))
                    .get("sota_baselines") or []}
        ok, why = any(v.get("guard_pass") for k, v in rows.items() if k not in base_ids), \
            "No selected candidate passed guard (baselines excluded)"
    elif "B" in TRACKS:
        ok, why = all(v.get("guard_pass") for v in rows.values()), "Current code failed guard (full or AR_BENCH_ONLY mode)"
    else:
        ok, why = any(v.get("guard_pass") for v in rows.values()), "0 cases passed guard"
    if not ok:
        raise Stop(f"No pilot signal: {why}\n{table}")


def _pilot_auditor_slot():
    # 잠금 전 채점 코드 감사자: 계획서에 명시되면 그것을 쓰고, 없으면 phase5_audit.auditors 등에서 builder와 다른 벤더를 고른다
    st = STAGES["phase3_pilot"]
    if st.get("auditor"):
        return st["auditor"]
    b_kin = kin(st["builder"])
    for s in STAGES["phase5_audit"].get("auditors") or []:
        if kin(s) != b_kin:
            return s
    for cand in (st.get("explainer"), STAGES["phase5_audit"].get("checker")):
        if cand and kin(cand) != b_kin:
            return cand
    for _, s in slots_in(STAGES):
        if kin(s) != b_kin:
            return s
    return None


def explain_scoring():
    # 채점 코드가 실제로 하는 일을 다른 모델이 읽고 자연어로 설명한다. 사람이 코드를 읽지 않고 확인 단계에서 판단하도록.
    # explainer가 계획서에 없으면 metrics.py 원문을 보여 준다. 채점 코드가 바뀌었을 때만 다시 부른다
    ex, out = STAGES["phase3_pilot"].get("explainer"), OUT / "03_pilot" / "scoring_explained.md"
    if not ex:
        return f"metrics.py\n```\n{read(EVAL / 'metrics.py')}\n```"
    codes = sorted(p for p in EVAL.iterdir() if p.suffix in (".py", ".sh"))
    meta = {}
    if not out.exists() or any(p.stat().st_mtime > out.stat().st_mtime for p in codes):
        agent("explainer", ex, prompt("phase3_explain.md", tracks=",".join(TRACKS), spec=SPEC_TEXT,
                                      recon=read(OUT / "01_recon.md"),
                                      selected=read(OUT / ("01_claims_selected.json" if "D" in TRACKS else "02_ideation/02_selected.json")),
                                      contract=json.dumps(CONTRACT, ensure_ascii=False),
                                      pilot_check=(CFG.get("falsification") or {}).get("pilot_check", "-"),
                                      code="\n\n".join(f"### {p.name}\n```\n{read(p)}\n```" for p in codes)),
              out, "readonly", human=True, meta=meta)
    else:
        meta = _actual_meta(out, ex)
    return (f"Scoring summary (by {_fmt_model(meta, ex, with_effort=False)}, read directly from scoring code):\n{read(out).strip()}\n\n"
            f"Source files: {EVAL}/ ({', '.join(p.name for p in codes)})")


def audit_scoring():
    # 채점 코드를 잠그기 전에 builder와 다른 벤더 모델이 채점 코드와 파일럿 결과를 사전 감사한다. 코드나 파일럿 표가 바뀌면 다시 돌린다
    aud = _pilot_auditor_slot()
    if not aud:
        res = {"verdict": "pass", "fatal": [], "major": [], "auditor": None, "independence_warning": ""}
        return "Pre-lock scoring audit skipped (no separate vendor/model configured).", res
    out, jout = OUT / "03_pilot" / "pilot_audit.md", OUT / "03_pilot" / "pilot_audit.json"
    codes = sorted(p for p in EVAL.iterdir() if p.suffix in (".py", ".sh"))
    ptab = OUT / "03_pilot" / "pilot_table.md"
    watch = codes + ([ptab] if ptab.exists() else [])
    if not out.exists() or not jout.exists() or any(p.stat().st_mtime > out.stat().st_mtime for p in watch):
        meta = {}
        text = agent("pilot_auditor", aud, prompt(
            "phase3_audit.md", tracks=",".join(TRACKS), spec=SPEC_TEXT, recon=read(OUT / "01_recon.md"),
            diagnostic=read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략 또는 해당 없음)"),
            selected=read(OUT / ("01_claims_selected.json" if "D" in TRACKS else "02_ideation/02_selected.json")),
            contract=json.dumps(CONTRACT, ensure_ascii=False),
            pilot_check=(CFG.get("falsification") or {}).get("pilot_check", "-"),
            pilot_table=read(ptab, "none"), eval_dir=EVAL,
            code="\n\n".join(f"### {p.name}\n```\n{read(p)}\n```" for p in codes)),
            out, "readonly", human=True, meta=meta)
        j = last_json(text)
        if isinstance(j, dict):
            fatal = [str(x) for x in (j.get("fatal") or [])]
            major = [str(x) for x in (j.get("major") or [])]
            verdict = "block" if fatal else ("warn" if major else str(j.get("verdict") or "pass").lower())
            if verdict not in ("pass", "warn", "block"):
                verdict = "warn"
        else:
            fatal, major, verdict = [], ["Pre-lock audit did not return structured verdict JSON; review 03_pilot/pilot_audit.md"], "warn"
        eff_aud = meta if meta.get("provider") else aud
        ind_warn = ""
        if kin(eff_aud) == kin(STAGES["phase3_pilot"]["builder"]):
            ind_warn = f"Pre-lock audit independence degraded: quota fallback ran on the same {UNIT} as builder ({_fmt_model(meta, aud, with_effort=False)})"
        res = {"verdict": verdict, "fatal": fatal, "major": major, "auditor": eff_aud, "independence_warning": ind_warn}
        jout.write_text(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        res = json.loads(jout.read_text())
    who = _fmt_model(res.get("auditor"), aud, with_effort=False)
    lines = [f"Pre-lock scoring audit (by {who}): {res.get('verdict', 'unknown').upper()}"]
    if res.get("independence_warning"):
        lines.append(f"  WARNING: {res['independence_warning']}")
    fatals, majors = res.get("fatal") or [], res.get("major") or []
    for x in fatals:
        lines.append(f"  - [FATAL] {clip(x, 240)}")
    for x in majors[:5]:
        lines.append(f"  - [MAJOR] {clip(x, 200)}")
    if len(majors) > 5:
        lines.append(f"  - (+{len(majors) - 5} more major items; see {out.name})")
    if not (fatals or majors):
        lines.append("  - No fatal or major scoring defects found.")
    lines.append(f"Full pre-lock audit: {out}")
    return "\n".join(lines), res


def _write_pilot_caveats(aud_res, overridden=False, pilot_failed=False):
    # 승인 시점의 채점 코드 설명과 사전 감사 결과를 파일로 고정해 Phase 5 감사와 최종 보고서에 전달한다
    codes = sorted(p.name for p in EVAL.iterdir() if p.suffix in (".py", ".sh"))
    verdict = (aud_res or {}).get("verdict", "unknown").upper()
    parts = [
        "# Pilot Approval & Pre-Lock Scoring Record",
        f"- Approved at: {time.strftime('%Y-%m-%d %H:%M:%S')}",
        f"- Locked evaluation scripts: {', '.join(codes) or '(none)'}",
        f"- Pre-lock audit verdict: {verdict}" + (" (approved by user despite fatal findings)" if overridden else ""),
    ] + (["- Pilot: current code failed guard; approved by user anyway"] if pilot_failed else [])
    if (aud_res or {}).get("auditor"):
        parts.append(f"- Pre-lock auditor: {_fmt_model(aud_res.get('auditor'))}")
    if (aud_res or {}).get("independence_warning"):
        parts.append(f"- Independence warning: {aud_res['independence_warning']}")
    if (aud_res or {}).get("fatal"):
        parts.append("\n## Unresolved Pre-Lock Fatal Findings\n" + "\n".join(f"- {x}" for x in aud_res["fatal"]))
    if (aud_res or {}).get("major"):
        parts.append("\n## Pre-Lock Major Caveats\n" + "\n".join(f"- {x}" for x in aud_res["major"]))
    exp = read(OUT / "03_pilot" / "scoring_explained.md").strip()
    if exp:
        parts.append(f"\n## Scoring Explanation Shown at Approval\n{exp}")
    (OUT / "03_pilot" / "pilot_caveats.md").write_text("\n".join(parts).strip() + "\n")


def gate_input(a):
    # 확인 단계에서 Enter, y, q가 아닌 입력을 안내 모델(explainer, 없으면 builder)에게 보여 주고 답을 그대로 출력한다.
    # 수정 지시로 판정했을 때만 참. 실수나 질문이면 거짓이고, 부른 쪽이 같은 질문을 다시 한다
    st = STAGES["phase3_pilot"]
    out = OUT / "03_pilot" / f"gate_input_{time.strftime('%H%M%S')}.md"
    try:
        text = agent("gate_input", st.get("explainer") or st["builder"], prompt(
            "phase3_gate_input.md", input=a, explained=read(OUT / "03_pilot" / "scoring_explained.md", "none"),
            pilot_audit=read(OUT / "03_pilot" / "pilot_audit.md", "none"),
            pilot=read(OUT / "03_pilot" / "pilot_table.md")), out, "readonly", human=True)
    except RuntimeError as e:
        print(f"Failed to invoke input classifier model ({e}). Please try again.", flush=True)
        return False
    m = re.match(r"\s*VERDICT:\s*(fix|question|mistake)\s*\n?(.*)", text, re.S)
    print((m[2] if m else text).strip() + "\n", flush=True)
    return bool(m) and m[1] == "fix"


def phase_gate_pilot():
    while True:
        exp_text = explain_scoring()
        aud_text, aud_res = audit_scoring()
        audit_blocked = aud_res.get("verdict") == "block"
        pilot_failed = "B" in TRACKS and "| FAIL |" in read(OUT / "03_pilot" / "pilot_table.md")   # 트랙 B: 수정 뒤 파일럿에서 현재 코드가 guard 실패
        blocked = audit_blocked or pilot_failed
        tab = read(OUT / "03_pilot" / "pilot_table.md")
        fatals, majors = aud_res.get("fatal") or [], aud_res.get("major") or []
        say(f"[{RUN_ID}] Pilot complete. Review and approve the scoring harness.\n\n{tab}\n"
            f"Pilot check: {(CFG.get('falsification') or {}).get('pilot_check', '-')}\n\n{exp_text}\n\n{aud_text}",
            f"[{RUN_ID}] Pilot done. Approve the scoring harness in tmux.\n"
            f"Guard: {tab.count('| PASS |')} pass, {tab.count('| FAIL |')} fail. "
            f"Pre-lock audit: {str(aud_res.get('verdict', 'unknown')).upper()} ({len(fatals)} fatal, {len(majors)} major)\n"
            + "".join(f"- [FATAL] {clip(x, 140)}\n" for x in fatals) + "".join(f"- {clip(x, 140)}\n" for x in majors[:3])
            + (f"- (+{len(majors) - 3} more)\n" if len(majors) > 3 else "")
            + f"\n{lead(read(OUT / '03_pilot' / 'scoring_explained.md'))}\n\n{read(OUT / '03_pilot' / 'pilot_brief.md')}")
        while True:                                  # 그 밖의 글은 안내 모델이 읽고 실수, 질문, 수정 지시를 가린다
            why = " and ".join(x for x, on in (("Pre-lock audit flagged fatal issue(s)", audit_blocked),
                                               ("Current code failed guard in the pilot", pilot_failed)) if on)
            msg = (f"{why}. y: lock anyway | q: stop | other text: ask or revise evaluation > "
                   if blocked else "Enter or y: lock & start main loop | q: stop | other text: ask or revise evaluation > ")
            a = ask(msg)
            if blocked and a == "":
                print(f"Bare Enter is disabled ({why}). Type 'y' to lock anyway, 'q' to stop, or enter fix instructions.", flush=True)
                continue
            if a.lower() in ("", "y", "q") or gate_input(a):
                break
        if a.lower() in ("", "y"):
            _write_pilot_caveats(aud_res, overridden=audit_blocked, pilot_failed=pilot_failed)
            lock_eval()
            git("add", "-A")                             # 파일럿 코드를 기준 커밋으로 (Phase 4의 reset·clean이 지우지 않게)
            git("commit", "--allow-empty", "-q", "-m", "pilot: evaluation harness approved")
            STATE["best_commit"] = git("rev-parse", "HEAD")
            save_state()
            print("Evaluation files locked read-only and SHA-256 hashes recorded.", flush=True)
            return
        if a.lower() == "q":
            raise Stop("Stopped by user at pilot approval checkpoint", by_user=True)
        try:
            agent("builder", STAGES["phase3_pilot"]["builder"], prompt(
                "phase3_fix.md", instruction=a, eval_dir=EVAL,
                pilot_audit=read(OUT / "03_pilot" / "pilot_audit.md", "none")),
                OUT / "03_pilot" / f"fix_{time.strftime('%H%M%S')}.md", "full", env=BUILD_ENV)
        finally:
            shutil.rmtree(SELFTEST, ignore_errors=True)
        harness_check()
        pilot_runs()


def _track_a_director_slot():
    # 트랙 A 중간 연구 리뷰, 2막 실패 돌파 자문, 종료 검토를 맡을 다른 계열 모델.
    # 계획서에 phase4_track_a.director가 있으면 우선 쓰고, 없으면 experimenter와 다른 계열 중
    # 최종 감사자(phase5_audit.auditors)와 겹치지 않는 슬롯을 최우선으로 고른다.
    # 3벤더 표준 구성처럼 모든 타 계열이 감사자에 들어가 있으면 run_limits에 묶이지 않은 감사 슬롯으로 폴백한다.
    st = STAGES.get("phase4_track_a") or {}
    if st.get("director"):
        return st["director"]
    e_kin = kin(st["experimenter"])
    aud_kins = {kin(a) for a in (STAGES["phase5_audit"].get("auditors") or [])}
    non_aud, aud_fb, seen = [], [], set()
    pool = [STAGES["phase5_audit"].get("checker"), (STAGES.get("phase3_pilot") or {}).get("explainer")] \
        + [s for _, s in slots_in(STAGES)]
    for s in pool:
        if not s or kin(s) == e_kin:
            continue
        k = (s["provider"], s["model"], s.get("effort"))
        if k in seen:
            continue
        seen.add(k)
        (aud_fb if kin(s) in aud_kins else non_aud).append(s)
    def _pick(lst):
        unlim = [s for s in lst if s["provider"] not in LIMITS and s["model"] not in LIMITS]
        return unlim[0] if unlim else lst[0]
    if non_aud:
        return _pick(non_aud)
    if aud_fb:
        return _pick(aud_fb)
    return (STAGES["phase5_audit"].get("auditors") or [None])[0]


def _format_act2_plan(rev, user_dir=""):
    parts = [f"Verdict: {str(rev.get('verdict', 'deepen')).upper()} (message level: {rev.get('message_level', 'unknown')})"]
    if rev.get("diagnosis"):
        parts.append(f"Act 1 diagnosis: {rev['diagnosis']}")
    if rev.get("act2_focus"):
        parts.append(f"Act 2 focus: {rev['act2_focus']}")
    if rev.get("new_candidates"):
        parts.append("2nd-gen candidates:")
        for c in rev["new_candidates"]:
            if isinstance(c, dict):
                parts.append(f"- {c.get('id', 'P2')}: {c.get('title', '')} | mechanism: {c.get('mechanism', '')} "
                             f"| fixes: {c.get('fixes_failure', '')} | kill_if: {c.get('kill_if', '')}")
    if rev.get("crucial_experiments"):
        parts.append("Crucial Act 2 experiments:")
        for e in rev["crucial_experiments"]:
            parts.append(f"- {e}")
    if user_dir:
        parts.append(f"\n[User Direction (Highest Priority)]\n{user_dir}")
    return "\n".join(parts)


def _mid_review_table(cases, max_rows=12):
    # 중간 연구 리뷰 알림용 1막 결과 요약 표 (Slack 네이티브 table 블록으로 렌더링됨)
    if not cases:
        return ""
    desc = _case_descriptions()
    # main 구간(@ 없음)을 먼저 보여 주고, 나머지는 이름순으로 채워 최대 max_rows행까지 표시
    ordered = sorted(cases.items(), key=lambda kv: ("@" in kv[0], kv[0]))
    shown = ordered[:max_rows]
    g4 = lambda x: f"{x:.4g}" if isinstance(x, (int, float)) else str(x)
    lines = ["| Case | Description | Mean | SE | Guard |", "|---|---|---|---|---|"]
    for k, v in shown:
        d = _case_label(k, desc, limit=36)
        guard = "PASS" if v.get("guard_pass") else "FAIL"
        lines.append(f"| {k} | {d} | {g4(v.get('primary_metric'))} | {g4(v.get('spread'))} | {guard} |")
    if len(ordered) > max_rows:
        lines.append(f"\n(+{len(ordered) - max_rows} more rows in 04_main/comparison_all.md)")
    return "\n".join(lines)


def _run_mid_review_a(T):
    # 트랙 A 1막 종료 후 중간 연구 리뷰 및 피벗 게이트.
    # 이미 mid_review.json이 최신 상태로 있으면(--resume으로 사람 입력에서 재개 시) 디렉터 모델 호출을 재사용한다.
    remaining = max(0, BUDGET["max_iterations"] - T["iter"])
    if remaining <= 0:
        T["mid_reviewed"], T["pending_mid_review"] = True, False
        save_state()
        return
    director = _track_a_director_slot()
    out_md, out_json = MAIN / "mid_review.md", MAIN / "mid_review.json"
    comp = MAIN / "comparison_all.md"
    regimes = ", ".join(sorted(p.name for p in (EVAL / "inputs").glob("*") if p.is_dir())) or "main"
    need_call = not (out_md.exists() and out_json.exists()) or (comp.exists() and comp.stat().st_mtime > out_json.stat().st_mtime)
    if need_call:
        print("\n== Phase 4 Mid-Review: Cross-vendor Research Director review (Act 1 -> Act 2)", flush=True)
        meta = {}
        try:
            _, rev = agent_json("A_mid_review", director, prompt(
                "track_a_mid_review.md", spec=SPEC_TEXT, remaining_iters=remaining,
                diagnostic=read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략)"),
                selected=read(OUT / "02_ideation" / "02_selected.json"),
                comparison_all=read(comp, "없음"), notes=tail(MAIN / "notes.md", 80), regimes=regimes),
                out_md, "readonly", parse_mid_review, MID_REVIEW_SCHEMA, meta=meta, human=True)
        except ValueError:
            raw = read(out_md)
            rev = {"verdict": "deepen", "message_level": "promising_incomplete",
                   "diagnosis": "Director review did not return structured JSON; check 04_main/mid_review.md",
                   "act2_focus": raw[-600:].strip() or "Deepen mechanism ablation and operating-boundary tests.",
                   "new_candidates": [], "crucial_experiments": []}
        eff = meta if meta.get("provider") else director
        rev["director"] = eff
        out_json.write_text(json.dumps(rev, ensure_ascii=False, indent=2))
    else:
        rev = json.loads(out_json.read_text())
    who = _fmt_model(rev.get("director"), director, with_effort=False)
    verdict = str(rev.get("verdict") or "deepen").lower()
    summary_lines = [
        f"[{RUN_ID}] Track A Mid-Run Research Review (after iter {T['iter']}/{BUDGET['max_iterations']}, {remaining} left)",
        f"Director ({who}): {verdict.upper()}",
        f"Diagnosis: {rev.get('diagnosis', '-')}",
        f"Act 2 focus: {rev.get('act2_focus', '-')}",
    ]
    tbl = _mid_review_table(T.get("cases") or {})
    if tbl:
        summary_lines.append("\n**Act 1 Results**\n" + tbl)
    if rev.get("new_candidates"):
        summary_lines.append("\n**Proposed 2nd-gen candidates**")
        for c in rev["new_candidates"]:
            if isinstance(c, dict):
                summary_lines.append(f"- {c.get('id', 'candidate')}: {c.get('title', '')} (fixes: {c.get('fixes_failure', '')})")
    if rev.get("crucial_experiments"):
        summary_lines.append("\n**Crucial Act 2 experiments**")
        for e in rev["crucial_experiments"][:5]:
            summary_lines.append(f"- {e}")
    summary_lines.append(f"\nFull review: {out_md}")
    banner = "\n".join(summary_lines)
    notes = MAIN / "notes.md"
    if MID_REVIEW_GATE == "ask":
        say(banner, "\n".join(summary_lines[:2] + [
            f"Diagnosis: {clip(rev.get('diagnosis', '-'), 200)}", f"Act 2 focus: {clip(rev.get('act2_focus', '-'), 200)}",
            f"Proposed: {len(rev.get('new_candidates') or [])} new candidates, {len(rev.get('crucial_experiments') or [])} experiments. "
            "Answer in tmux."]) + (f"\n\n{tbl}" if tbl else ""))
        msg = ("Mid-run review verdict is READY. Enter or y: proceed to final test | q: stop | other text: override with Act 2 instructions > "
               if verdict == "ready" else
               "Enter or y: start Act 2 with proposed plan | done: finish now & run final test | q: stop | other text: custom Act 2 direction > ")
        a = ask(msg)
        if a.lower() == "q":
            raise Stop("Stopped by user at mid-run research meeting. Pass --resume to continue.", by_user=True)
        if a.lower() in ("done", "finish") or (verdict == "ready" and a.lower() in ("", "y")):
            T["mid_reviewed"], T["pending_mid_review"], T["finish_early"] = True, False, True
            T["act2_plan"] = _format_act2_plan(rev)
            with open(notes, "a") as f:
                f.write(f"- [Mid-review -> Finish] {verdict.upper()}: proceeding to final holdout test.\n")
            save_state()
            return
        user_dir = "" if a.lower() in ("", "y") else a
    else:
        print("\n" + banner, flush=True)
        if verdict == "ready":
            T["mid_reviewed"], T["pending_mid_review"], T["finish_early"] = True, False, True
            T["act2_plan"] = _format_act2_plan(rev)
            with open(notes, "a") as f:
                f.write("- [Mid-review -> Finish (auto)] READY: proceeding to final holdout test.\n")
            save_state()
            return
        user_dir = ""
    T["act"] = 2
    T["mid_reviewed"], T["pending_mid_review"], T["finish_early"] = True, False, False
    T["act2_plan"] = _format_act2_plan(rev, user_dir)
    T["advice"] = "없음"
    T["stale"] = 0
    with open(notes, "a") as f:
        tag = f"user override: {user_dir[:160]}" if user_dir else f"{verdict.upper()}: {str(rev.get('act2_focus', ''))[:160]}"
        f.write(f"- [Mid-review -> Act 2] {tag}\n")
    save_state()


# ---- Phase 4 트랙 A/B: 시도 1회 = 에이전트 수정 → 제어기 실행·채점 → 채택(commit) 또는 원복(reset)
def phase_track_ab(track):
    st = STAGES[f"phase4_track_{track.lower()}"]
    role = {"A": "experimenter", "B": "worker", "D": "reproducer"}[track]
    tsv, notes = MAIN / "results.tsv", MAIN / "notes.md"
    MAIN.mkdir(parents=True, exist_ok=True)
    if not tsv.exists():
        tsv.write_text("iter\tcommit\tstatus\tguard_pass\tprimary_metric\tspread\twall_time_sec\tdelta_pct\tsummary\n")
    T = STATE.setdefault(f"track_{track}", {"iter": 0, "stale": 0, "best_metric": None, "advice": "없음"})
    if track == "A":
        T.setdefault("act", 1)
        T.setdefault("mid_reviewed", False)
        T.setdefault("pending_mid_review", False)
        T.setdefault("finish_early", False)
        T.setdefault("act2_plan", "")
    git("checkout", "-q", BRANCH)                       # 트랙 B 교대 측정 중에 끊겼으면 detached 상태일 수 있다
    git("reset", "--hard", STATE["best_commit"])        # 중단된 시도가 남아 있으면 정리 (--resume 대비)
    git("clean", "-fd")

    if track == "A":
        if T.get("pending_mid_review") and not T.get("mid_reviewed"):
            _run_mid_review_a(T)
        if T.get("finish_early"):
            return

    def row(it, commit, status, s, delta, summary):
        with open(tsv, "a") as f:
            f.write("\t".join(map(str, [f"{track}{it}", commit, status, s.get("guard_pass"), s.get("primary_metric"),
                                        s.get("spread"), s.get("wall_time_sec"), delta,
                                        re.sub(r"\s+", " ", summary)[:300]])) + "\n")

    if track == "B" and T["best_metric"] is None:       # 기준: 수정 전 코드
        s = run_case(MAIN / "B_iter_00_baseline", EVAL / "run_bench.sh")
        if not s.get("guard_pass"):
            raise RuntimeError("Baseline code failed guard. Check the evaluation harness.")
        T["best_metric"], T["start_commit"] = s["primary_metric"], STATE["best_commit"]
        row(0, STATE["best_commit"][:9], "keep", s, None, "Baseline measurement")
        save_state()

    # 트랙 B는 선별 후보를 유망한 순서(selector가 정한 순서)대로 시도마다 하나씩 배정한다
    cands = (json.loads(read(OUT / "02_ideation" / "02_selected.json", "{}")).get("selected_candidates") or []) \
        if track == "B" else []
    if len(cands) > BUDGET["max_iterations"] and not T.get("warned"):
        skipped = ", ".join(str(c.get("id", "?")) for c in cands[BUDGET["max_iterations"]:])
        print(f"[{RUN_ID}] {len(cands)} candidates selected, max_iterations={BUDGET['max_iterations']}; "
              f"lower-ranked candidate(s) not tried: {skipped}", flush=True)
        with open(notes, "a") as f:
            f.write(f"- Untried selected candidates (max_iterations={BUDGET['max_iterations']}): {skipped}\n")
        T["warned"] = True
        save_state()

    while T["iter"] < BUDGET["max_iterations"]:
        it, t_start = T["iter"] + 1, time.time()
        work = MAIN / f"{track}_iter_{it:02d}"
        cur = slot(f"{track}_{role}", st[role])
        cand = cands[it - 1] if it <= len(cands) else None
        assigned = json.dumps(cand, ensure_ascii=False, indent=1) if cand else \
            "없음. 선별 후보는 모두 시도했다. 결과와 노트를 보고 다음 방법을 직접 고른다."
        regimes = ", ".join(sorted(p.name for p in (EVAL / "inputs").glob("*") if p.is_dir())) or "main"
        act = T.get("act", 1) if track == "A" else 1
        act_guide = (
            "1막(1차 검증과 원인 해부): 선별된 1세대 후보, SoTA 기준선, 반증 대조군을 실행하고 승패나 실패의 지배적 원인을 해부한다. "
            "후보가 기각되더라도 여기서 연구가 끝나는 것이 아니라 중간 연구 리뷰를 거쳐 2막에서 피벗 또는 심화한다."
            if act == 1 else
            "2막(2세대 돌파와 메시지 완성): 중간 연구 리뷰에서 확정된 2막 목표(2세대 피벗 후보 검증, 소거 실험, 작동 경계 매핑)를 최우선 수행한다. "
            "새로 만든 2세대 후보에도 반증 대조군과 공정 비교를 반드시 붙이고, 효용, 메커니즘, 작동 경계를 모두 판정할 근거를 확보한 뒤 NEXT: done을 쓴다."
        )
        text = llm.call(cur, prompt(
            f"track_{track.lower()}.md", iter=it, max_iter=BUDGET["max_iterations"], spec=SPEC_TEXT,
            selected=read(OUT / ("01_claims_selected.json" if track == "D" else "02_ideation/02_selected.json")),
            diagnostic=read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략)"),
            pilot=read(OUT / "03_pilot" / "pilot_table.md"), author_code=CFG.get("author_code") or "없음",
            results=tail(tsv), notes=tail(notes, 60), advice=T["advice"], iter_dir=work, eval_dir=EVAL,
            best_commit=STATE["best_commit"], best_metric=T["best_metric"], direction=DIRECTION,
            min_pct=CONTRACT.get("min_improvement_pct", 1.0), build_cmd=CFG.get("build_cmd") or "없음",
            seeds=BUDGET.get("seeds"), rounds=BUDGET.get("bench_rounds"), assigned=assigned,
            act=act, act_guide=act_guide, act2_plan=T.get("act2_plan") or "없음",
            comparison_all=read(MAIN / "comparison_all.md", "아직 없음 (첫 시도)"),
            regimes=regimes),
            work / "agent.md", mode="full", cwd=REPO, env=ENV)
        t_model = time.time()
        if track in ("A", "D"):
            s = attempt_a(work)
            delta = None
            keep = bool(s.get("guard_pass"))
        elif not git("status", "--porcelain"):
            # 바뀐 파일이 없는 시도(상한 실측으로 포기 등)는 측정하지 않는다. SKIP이라고 적었어도 코드를 고쳤으면 잰다
            m = re.search(r"^SKIP:\s*(.+)", text, re.M)
            s = {"status": "skip", "guard_pass": None, "guard_reason": "Not implemented: " + (m[1].strip() if m else "no file changes")}
            delta, keep, simpler = None, False, False
            work.mkdir(parents=True, exist_ok=True)
            (work / "score.json").write_text(json.dumps(s, ensure_ascii=False, indent=2))   # 재개 시 이전 회차 점수가 남지 않게
        else:
            s = attempt_b(work)
            delta, mp = s.get("delta_pct"), CONTRACT.get("min_improvement_pct", 1.0)
            simpler = delta is not None and 0 <= delta < mp and (s.get("net_lines") or 0) < 0   # 성능 저하 없이 코드가 줄면 채택
            keep = bool(s.get("guard_pass")) and delta is not None and (delta >= mp or simpler or bool(s.get("case_win")))
        disc = [ln.split(":", 1)[1].strip() for ln in text.splitlines() if ln.startswith("DISCOVERY:")][:3]
        mech = [ln.split(":", 1)[1].strip() for ln in text.splitlines() if ln.startswith("MECHANISM:")][:2]
        win = s.get("case_win") if track == "B" and keep and not simpler and (delta or 0) < CONTRACT.get("min_improvement_pct", 1.0) else None
        summary = ("(simplified) " if track == "B" and keep and simpler else "") \
            + (f"(one case: {win} +{s['case_gain'][win]['gain_pct']:.1f}%) " if win else "") + (f"[{cand.get('id')}] " if cand else "") \
            + ("; ".join(disc) or s.get("guard_reason", ""))
        if keep:
            if track in ("A", "D"):
                git("add", "-A")
                git("commit", "--allow-empty", "-q", "-m", f"{track} iter {it}: {summary[:60]}")
            else:                                       # 후보는 attempt_b에서 이미 커밋됨. 메시지만 바꾼다
                git("commit", "--amend", "--allow-empty", "-q", "-m", f"B iter {it}: {summary[:60]}")
            STATE["best_commit"] = git("rev-parse", "HEAD")
            if track in ("A", "D"):                     # 채택된 시도의 경우를 누적표에 합친다 (같은 경우는 최신 값으로)
                T.setdefault("cases", {}).update({k: {**v, "attempt": f"{track}{it}", "commit": STATE["best_commit"]}
                                                 for k, v in (s.get("cases") or {}).items()
                                                 if track == "A" or v["guard_pass"]})
                (MAIN / "comparison_all.md").write_text(case_table(T["cases"]))
            if track == "B":
                T["best_metric"] = s["primary_metric"]
            T["advice"] = "none"
            T["stale"] = 0
        else:
            git("reset", "--hard", STATE["best_commit"])
            git("clean", "-fd")
            T["stale"] += 1
        status = "keep" if keep else (s["status"] if s["status"] in ("crash", "skip") else "discard")
        if track in ("A", "D") and s.get("cases"):      # 트랙 A는 경우(모델 × regime)마다, 트랙 D는 주장마다 한 줄
            for i, (name, c) in enumerate(s["cases"].items()):
                row(f"{it}:{name}", STATE["best_commit"][:9] if keep else "-", status, c, None, summary if i == 0 else "")
        else:
            row(it, STATE["best_commit"][:9] if keep else "-", status, s, delta, summary)
        fail_why = f" | reason: {s.get('guard_reason')}" if (not keep or track == "D") and s.get("guard_reason") and s.get("guard_reason") not in summary else ""
        mech_str = f" | mechanism: {'; '.join(mech)}" if mech else ""
        cd = sorted((s.get("case_gain") or {}).items(), key=lambda kv: -abs(kv[1]["gain_pct"]))[:4]   # 트랙 B 제어기 실측 (worker 추정과 구분)
        case_str = " | measured vs best (%, + is better): " + ", ".join(f"{k} {v['gain_pct']:+.1f}" for k, v in cd) if cd else ""
        with open(notes, "a") as f:
            f.write(f"- {track} iter {it} [{status}] {summary}{mech_str}{case_str}{fail_why}\n")
        model_sec, exec_sec = round(t_model - t_start, 1), round(time.time() - t_model, 1)
        T.setdefault("timing", []).append({"iter": it, "model_sec": model_sec, "exec_sec": exec_sec, "status": status})
        if (work / "score.json").exists():
            sc_obj = json.loads((work / "score.json").read_text())
            sc_obj.update(model_sec=model_sec, exec_sec=exec_sec)
            (work / "score.json").write_text(json.dumps(sc_obj, ensure_ascii=False, indent=2))
        # 회차가 끝날 때마다 화면에: 판정과 시간, 사람용 요약(최대 5줄) + 제어기 채점 결과
        metric_lines = ""
        if track in ("A", "D") and s.get("cases"):
            fmt = lambda v: f"{v:.4g}" if isinstance(v, (int, float)) else str(v)
            shown = list(s["cases"].items())[:8]
            metric_lines = "  [Score] " + ", ".join(
                f"{k}={fmt(c.get('primary_metric'))}" + (f"+-{fmt(c.get('spread'))}" if c.get("spread") is not None else "")
                + ("" if c.get("guard_pass") else " (guard FAIL)") for k, c in shown) + (
                f" (+{len(s['cases']) - len(shown)} more)\n" if len(s["cases"]) > len(shown) else "\n")
        elif track == "B" and s.get("primary_metric") is not None:
            metric_lines = f"  [Score] metric={s['primary_metric']:.4g}, delta={delta:.2f}%\n" if delta is not None else ""
        def _fmt_dur(sec):
            return f"{int(round(sec))}s" if sec < 60 else f"{sec / 60:.1f}m"

        act_tag = f" Act {act}" if track == "A" else ""
        print(f"\n[{track} {it}/{BUDGET['max_iterations']}{act_tag} done] "
              f"{ {'keep': 'KEPT', 'discard': 'DISCARDED', 'crash': 'CRASH', 'skip': 'SKIPPED'}[status]}"
              f"{'' if keep else ' (' + (s.get('guard_reason') or 'below threshold')[:120] + ')'}, "
              f"model {_fmt_dur(model_sec)} + exec/score {_fmt_dur(exec_sec)}\n"
              + "".join(f"  - {m[:300]}\n" for m in re.findall(r"^SUMMARY:\s*(.+)", text, re.M)[:5]) + metric_lines,
              end="", flush=True)
        T["iter"] = it                                   # 회차가 끝난 뒤에 증가 (--resume 시 미완료 회차 유실 방지)
        save_state()
        if T["stale"] >= 2 and it < BUDGET["max_iterations"]:                              # 두 번 연속 실패나 정체: 더 강한 모델로 바꾸고, (A/B) 다른 계열 자문
            STATE["slots"][f"{track}_{role}"] = llm.escalate(cur)
            if track == "B" and st.get("unstuck_peer"):
                T["advice"] = agent("B_unstuck", st["unstuck_peer"], prompt(
                    "track_b_unstuck.md", spec=SPEC_TEXT, results=tail(tsv), notes=tail(notes, 60),
                    best_commit=STATE["best_commit"]), work / "unstuck.md", "readonly")
            elif track == "A":
                d_slot = _track_a_director_slot()
                if d_slot:
                    T["advice"] = agent("A_unstuck", d_slot, prompt(
                        "track_a_unstuck.md", spec=SPEC_TEXT, act2_plan=T.get("act2_plan") or "없음",
                        comparison_all=read(MAIN / "comparison_all.md", "없음"),
                        results=tail(tsv), notes=tail(notes, 60), regimes=regimes),
                        work / "unstuck.md", "readonly")
            T["stale"] = 0
            save_state()
        wants_done = keep and bool(re.search(r"^NEXT:\s*done\s*$", text, re.M | re.I)) and it >= len(cands)
        can_mid = (track == "A" and MID_REVIEW_GATE != "off" and BUDGET["max_iterations"] >= 5
                   and not T.get("mid_reviewed") and it < BUDGET["max_iterations"])
        half_pt = max(3, BUDGET["max_iterations"] // 2)
        if can_mid and (wants_done or it >= half_pt):
            T["pending_mid_review"] = True
            save_state()
            _run_mid_review_a(T)
            if T.get("finish_early"):
                break
            continue
        if wants_done:                                   # 되돌려진 회차나 후보 잔여 시 done 무시
            if track == "A" and T.get("done_checks", 0) < 2 and it < BUDGET["max_iterations"]:
                aud, aud_meta = _track_a_director_slot() or STAGES["phase5_audit"]["auditors"][0], {}
                chk = agent("A_done_check", aud, prompt(
                    "track_a_done_check.md", spec=SPEC_TEXT, selected=read(OUT / "02_ideation" / "02_selected.json"),
                    act2_plan=T.get("act2_plan") or "없음",
                    comparison_all=read(MAIN / "comparison_all.md", "none"), notes=tail(notes, 60)),
                    work / "done_check.md", "readonly", meta=aud_meta)
                T["done_checks"] = T.get("done_checks", 0) + 1
                if re.search(r"^VERDICT:\s*CONTINUE\b", chk, re.M | re.I):
                    m = re.search(r"^REASON:\s*(.+)", chk, re.M | re.I)
                    T["advice"] = (m[1].strip() if m else chk.strip()[-400:])
                    print(f"  [Done check] Continuing ({_fmt_model(aud_meta, aud, with_effort=False)}): {T['advice'][:200]}", flush=True)
                    save_state()
                    continue
                save_state()
            break
        done = T.get("cases") or {}
        if track == "D" and all(done.get(c["id"], {}).get("trend_ok") and done.get(c["id"], {}).get("scale_ok")
                                for c in claims()):   # 고른 주장이 모두 재현되면 끝
            break


# ---- 트랙 D 끝: 주장마다 판정하고, 재현되지 않은 주장은 저자에게 물어볼 것을 정리한다
def phase_verdict_d():
    cases, rows, verdicts = (STATE.get("track_D") or {}).get("cases") or {}, [], {}
    for c in claims():
        k, v = c["id"], cases.get(c["id"])
        att = v.get("attempt", "") if v else ""
        # 축소 표시: 그 주장의 폴더에 있는 것, 또는 결과 폴더 바로 아래에 있는 것(그 시도 전체에 해당)
        reduced = bool(att) and any(any(MAIN.glob(f"D_iter_{int(att[1:]):02d}/seed_*/result/{sub}reduced.txt")) for sub in (f"{k}/", ""))
        if not v or not v.get("guard_pass"):
            verdict, notes = "Undetermined", ["run or scoring failed"]
        elif v.get("trend_ok") and v.get("scale_ok"):
            verdict, notes = "Reproduced", []
        else:
            verdict, notes = "Not reproduced", [f"{lab} ok in {v[f'{key}_seeds']} seeds" for lab, key in
                                                (("trend", "trend_ok"), ("scale", "scale_ok")) if v.get(f"{key}_seeds")]
        notes += ["reduced scale"] if reduced else []
        verdict += f" ({'; '.join(notes)})" if notes else ""
        verdicts[k] = verdict
        rows.append(f"| {k} | {str(c.get('where', ''))[:30]} | {str(c.get('claim', ''))[:60]} | {(v or {}).get('paper_value')} | "
                    f"{(v or {}).get('primary_metric')} | {_ok_seeds(v, 'trend_ok')} | {_ok_seeds(v, 'scale_ok')} | {verdict} |\n")
    (MAIN / "reproduction.json").write_text(json.dumps(verdicts, ensure_ascii=False, indent=2))
    (MAIN / "reproduction.md").write_text(
        "Per-claim reproduction verdicts (Reproduced when both trend and order of magnitude match across all seeds)\n\n"
        "| Claim | Location | Description | Paper Value | Repro Mean | Trend | Scale | Verdict |\n|---|---|---|---|---|---|---|---|\n" + "".join(rows))
    bad = [k for k, x in verdicts.items() if not x.startswith(("Reproduced", "재현됨"))]
    if bad:
        agent("authors_note", STAGES["phase5_audit"]["reporter"], prompt(
            "track_d_questions.md", spec=SPEC_TEXT, claims=read(OUT / "01_claims_selected.json"),
            table=read(MAIN / "reproduction.md"), results=tail(MAIN / "results.tsv", 80), notes=tail(MAIN / "notes.md", 80),
            bad=", ".join(bad), author_code=CFG.get("author_code") or "none"),
              MAIN / "questions_for_authors.md", "readonly", human=True)


# 두 측 95% Student-t 임계값 (df=1..30). df>30은 큰 자유도 근사식을 쓴다 (오차 < 1e-4)
_T95_TABLE = {
    1: 12.7062, 2: 4.3027, 3: 3.1824, 4: 2.7764, 5: 2.5706, 6: 2.4469, 7: 2.3646, 8: 2.3060, 9: 2.2622, 10: 2.2281,
    11: 2.2010, 12: 2.1788, 13: 2.1604, 14: 2.1448, 15: 2.1314, 16: 2.1199, 17: 2.1098, 18: 2.1009, 19: 2.0930, 20: 2.0860,
    21: 2.0796, 22: 2.0739, 23: 2.0687, 24: 2.0639, 25: 2.0595, 26: 2.0555, 27: 2.0518, 28: 2.0484, 29: 2.0452, 30: 2.0423,
}


def _t95(df):
    return _T95_TABLE[df] if df in _T95_TABLE else 1.959964 + 2.37227 / df + 2.8225 / (df * df)


def _is_reference_id(mid, ref_ids):
    # 정답을 알아야 계산할 수 있는 참고선(오라클 등). 표에는 남기지만 최고 기준선으로 뽑지 않는다
    return mid.startswith("reference_") or any(mid == r or mid.startswith(f"{r}_") for r in ref_ids)


def _is_baseline_id(mid, base_ids, cand_ids=None):
    if mid.endswith("_noisy"):
        return False
    if cand_ids and (mid in cand_ids or any(mid.startswith(f"{c}_") for c in cand_ids)):
        return False
    return (mid in base_ids or any(mid.startswith(f"{b}_") for b in base_ids)
            or bool(re.match(r"^(?:base|baseline|reference)(?:[_\-\d]|$)", mid, re.I)))


def _problem_diffs(cand_runs, base_runs):
    # metrics.py가 문제별 점수("items")를 냈으면 (시드별 평균 차이, 문제별 평균 차이). 시드마다 문제 목록이 같지 않으면 None
    its = [r.get("items") for r in cand_runs + base_runs]
    if not its or len(cand_runs) != len(base_runs) or not all(isinstance(x, dict) and x for x in its):
        return None
    keys = sorted(its[0])
    if len(keys) < 2 or any(set(x) != set(keys) or len(nums([x], k)) != 1 for x in its for k in keys):
        return None
    d = [[c["items"][k] - b["items"][k] for k in keys] for c, b in zip(cand_runs, base_runs)]
    return [statistics.mean(row) for row in d], [statistics.mean(col) for col in zip(*d)]


def _paired_vs_baselines(per, fc, base_ids, cand_ids=None, ref_ids=()):
    # 같은 regime과 같은 시드에서 각 후보와 최고 기준선의 짝지은 차이(후보 - 기준선)와 95% Student-t 신뢰구간을 계산한다.
    # 문제별 점수가 있으면 시드 변동과 문제 변동의 분산을 더하고 자유도는 Welch-Satterthwaite 식으로 구한다. 없으면 시드 변동만 본다
    by_reg = {}
    for k in per:
        reg = k.split("@", 1)[1] if "@" in k else "main"
        by_reg.setdefault(reg, []).append(k)
    rows = []
    for reg, keys in sorted(by_reg.items()):
        bases = [k for k in keys if _is_baseline_id(k.split("@", 1)[0], base_ids, cand_ids)]
        cands = [k for k in keys if k not in bases]
        if not bases or not cands:
            continue
        real_b = [b for b in bases if not _is_reference_id(b.split("@", 1)[0], ref_ids)]
        valid_b = [b for b in real_b if fc.get(b, {}).get("guard_pass") and fc[b].get("primary_metric") is not None]
        if not valid_b:
            valid_b = [b for b in real_b if fc.get(b, {}).get("primary_metric") is not None]
        if not valid_b:
            continue
        best_b = (max if DIRECTION == "higher_is_better" else min)(valid_b, key=lambda b: fc[b]["primary_metric"])
        for ck in sorted(cands):
            diffs = []
            for cr, br in zip(per.get(ck, []), per.get(best_b, [])):
                cv, bv = cr.get("primary_metric"), br.get("primary_metric")
                if (isinstance(cv, (int, float)) and not isinstance(cv, bool) and math.isfinite(cv)
                        and isinstance(bv, (int, float)) and not isinstance(bv, bool) and math.isfinite(bv)):
                    diffs.append(cv - bv)
            by_problem = _problem_diffs(per.get(ck, []), per.get(best_b, []))
            diffs, probs = by_problem or (diffs, [])
            n = len(diffs)
            mean_d = statistics.mean(diffs) if diffs else None
            # 변동 원인마다 (평균의 분산, 자유도)
            parts = [(statistics.variance(x) / len(x), len(x) - 1) for x in (diffs, probs) if len(x) >= 2]
            if n >= 2 or probs:
                var = sum(v for v, _ in parts)
                se = var ** 0.5
                half = _t95(max(1, int(var ** 2 / sum(v ** 2 / df for v, df in parts)))) * se if var else 0.0
                lo, hi = mean_d - half, mean_d + half
                if DIRECTION == "higher_is_better":
                    verdict = "better (95% CI > 0)" if lo > 0 else ("worse (95% CI < 0)" if hi < 0 else "indistinguishable (95% CI includes 0)")
                else:
                    verdict = "better (95% CI < 0)" if hi < 0 else ("worse (95% CI > 0)" if lo > 0 else "indistinguishable (95% CI includes 0)")
            else:
                se, lo, hi, verdict = None, None, None, "insufficient pairs (n < 2)"
            if not (fc.get(ck, {}).get("guard_pass") and fc.get(best_b, {}).get("guard_pass")):
                verdict += " [guard FAIL]"
            rows.append({
                "regime": reg, "candidate": ck.split("@", 1)[0], "baseline": best_b.split("@", 1)[0],
                "candidate_case": ck, "baseline_case": best_b, "diff_mean": mean_d, "paired_se": se,
                "ci_low": lo, "ci_high": hi, "n_pairs": n, "n_problems": len(probs) or None, "verdict": verdict,
            })
    return rows


def _paired_table(rows):
    if not rows:
        return ""
    g4 = lambda x: f"{x:.4g}" if isinstance(x, float) else "-"
    head = (f"\n\n## Paired Difference vs Best Baseline per Regime (95% t-CI)\n\n"
            f"Direction: {DIRECTION}. Diff = Candidate - Best Baseline on matched seeds (two-sided 95% Student-t CI). "
            "Reference lines that need the hidden answer are never picked as the best baseline.\n"
            "CI Covers: 'seeds + problems' includes variation across test problems (Diff is the mean per-problem score difference). "
            "'seeds only' does not: the interval is too narrow and says nothing about other test problems.\n"
            f"{len(rows)} comparisons, no multiple-comparison correction.\n\n"
            "| Regime | Candidate | Best Baseline | Diff Mean | Paired SE | 95% CI | Pairs | CI Covers | Verdict |\n"
            "|---|---|---|---|---|---|---|---|---|\n")
    body = "".join(
        f"| {r['regime']} | {r['candidate']} | {r['baseline']} | {g4(r['diff_mean'])} | {g4(r['paired_se'])} | "
        + (f"[{g4(r['ci_low'])}, {g4(r['ci_high'])}]" if r["ci_low"] is not None else "-")
        + f" | {r['n_pairs']} | " + (f"seeds + {r['n_problems']} problems" if r["n_problems"] else "seeds only")
        + f" | {r['verdict']} |\n" for r in rows)
    return head + body


# ---- Phase 4 끝: 결론 수치를 위한 마지막 측정 (모델 호출 없음)
def phase_final_test_a():
    # 본 실험은 검증 입력의 점수를 보며 시도를 고르므로 그 점수는 실제보다 좋게 나온다. 끝난 뒤 한 번만,
    # 누적표의 경우마다 그 값을 낸 시도의 코드(커밋과 run.sh)를 처음 보는 최종 시험 입력과 새 시드로 다시 채점한다.
    # 최종 입력은 검증 입력 자리(inputs/)에 잠시 바꿔 끼운다. 실험 코드는 그대로 두고, 수리도 하지 않는다
    val, fin, park = EVAL / "inputs", HIDDEN / "final" / "inputs", EVAL / "inputs_val"
    if park.exists():                                   # 바꿔 끼운 채로 끊긴 실행이면 먼저 되돌린다
        if val.exists() and not fin.exists():
            val.rename(fin)
        park.rename(val)
    cases = STATE["track_A"].get("cases") or {}
    if not cases:
        (MAIN / "final_test.md").write_text("No kept attempts; final holdout test skipped.\n")
        return
    verify_locks()
    groups = {}
    for name, c in cases.items():
        groups.setdefault((c["attempt"], c.get("commit") or STATE["best_commit"]), []).append(name)
    per, base, seeds = {}, MAIN / "final_test", [1000 + sd for sd in range(BUDGET["seeds"])]
    gpus = detect_gpus() if SEED_PAR else []
    val.rename(park)
    fin.rename(val)
    try:
        for (att, commit), names in sorted(groups.items()):
            git("checkout", "-q", "-f", "--detach", commit)
            git("clean", "-fd")
            script = MAIN / f"A_iter_{int(att[1:]):02d}" / "run.sh"
            extra = {"AR_CASES": ",".join(names)}        # 하위 호환: run.sh가 지원하면 필요한 경우만 실행한다
            # 끝까지 돌고 채점된 시드는 done.json에 남긴다. 중간에 끊겨 재개하면 같은 커밋과 경우일 때 그 점수를 그대로 쓴다
            key, scores, runs = {"commit": commit, "cases": sorted(names)}, {}, {}
            for sd in seeds:
                old = json.loads(read(base / att / f"seed_{sd}" / "done.json") or "{}")
                if old.get("key") == key:
                    scores[sd] = old["scores"]
                else:
                    shutil.rmtree(base / att / f"seed_{sd}", ignore_errors=True)
            todo = [sd for sd in seeds if sd not in scores]
            if SEED_PAR and len(todo) > 2:
                first_res = base / att / f"seed_{todo[0]}" / "result"
                r0, k = measure_parallel(lambda: run_once(script, first_res, todo[0], extra), len(todo) - 1, gpus)
                runs[todo[0]] = r0
                if k > 1:
                    runs.update(run_parallel_seeds(
                        script, [(sd, base / att / f"seed_{sd}" / "result") for sd in todo[1:]], k, gpus, extra))
            for sd in todo:
                res = base / att / f"seed_{sd}" / "result"
                rc, log, wall = runs[sd] if sd in runs else run_once(script, res, sd, extra)
                if rc:                                   # 일시 오류(메모리, 동시 실행 등)일 수 있어 혼자 한 번 더 돌린다
                    rc, log, wall = run_once(script, res, sd, extra)
                res.parent.mkdir(parents=True, exist_ok=True)
                (res.parent / "run.log").write_text(log)
                scores[sd] = {n: score(res / n, wall, n.split("@", 1)[1] if "@" in n else None, final=True)
                              if rc == 0 and (res / n).is_dir() else
                              {"guard_pass": False, "primary_metric": None,
                               "guard_reason": f"Crashed: {log[-200:]}" if rc else "Case directory missing"} for n in names}
                if rc == 0:
                    tmp = res.parent / "done.tmp"
                    tmp.write_text(json.dumps({"key": key, "scores": scores[sd]}, ensure_ascii=False))
                    tmp.replace(res.parent / "done.json")
            for n in names:
                per[n] = [scores[sd][n] for sd in seeds]
    finally:
        val.rename(fin)
        park.rename(val)
        git("checkout", "-q", "-f", BRANCH)
        git("clean", "-fd")
    verify_locks()
    fc = summarize(per)
    (MAIN / "final_test.json").write_text(json.dumps(fc, ensure_ascii=False, indent=2))
    sel = json.loads(read(OUT / "02_ideation" / "02_selected.json", "{}"))
    rev = json.loads(read(MAIN / "mid_review.json", "{}"))
    base_ids = {str(b.get("id")) for b in (sel.get("sota_baselines") or []) if b.get("id")}
    cand_ids = {str(c.get("id")) for c in (sel.get("selected_candidates") or []) + (rev.get("new_candidates") or [])
                if isinstance(c, dict) and c.get("id")}
    ref_ids = {str(b["id"]) for b in (sel.get("sota_baselines") or []) if b.get("id") and b.get("reference") is True}
    pair_rows = _paired_vs_baselines(per, fc, base_ids, cand_ids, ref_ids)
    if pair_rows:
        (MAIN / "final_test_pairs.json").write_text(json.dumps(pair_rows, ensure_ascii=False, indent=2))
    m = CONTRACT.get("metric", "metric")
    desc = _case_descriptions()
    has_sec = any(v.get("secondary_metrics") for v in fc.values())
    sh, sd = (" Final Secondary |" if has_sec else ""), ("---|" if has_sec else "")
    (MAIN / "final_test.md").write_text(
        f"Final holdout test (unseen inputs, seeds {seeds[0]}..{seeds[-1]})\n\n"
        f"| Case | Description | Val {m} Mean | Final {m} Mean | Final SE |{sh} Seeds | Guard | Attempt |\n|---|---|---|---|---|{sd}---|---|---|\n"
        + "".join(f"| {k} | {_case_label(k, desc)} | {cases[k]['primary_metric']} | {v['primary_metric']} | {v['spread']} |"
                  + (f" {_fmt_secondary(v.get('secondary_metrics'))} |" if has_sec else "")
                  + f" {v['n_seeds']} | {v['guard_pass']} | {cases[k]['attempt']} |\n" for k, v in sorted(fc.items()))
        + _paired_table(pair_rows))


def phase_confirm_b():
    # 시도마다 '그때의 최고' 대비로 채택하므로, 측정 잡음으로 우연히 좋게 나온 채택이 쌓이면 개선 폭이 부풀려진다.
    # 끝난 뒤 한 번만, 수정 전 코드와 최종 코드를 번갈아 재서(라운드는 시도 때의 두 배) 중앙값을 비교한다
    T = STATE["track_B"]
    start, best = T["start_commit"], STATE["best_commit"]
    if start == best:
        (MAIN / "B_confirm.md").write_text("No kept attempts; direct final confirmation skipped.\n")
        return
    work, rounds = MAIN / "B_confirm", 2 * BUDGET["bench_rounds"]
    shutil.rmtree(work, ignore_errors=True)
    runs = bench_pair(work, {"original": start, "final": best}, rounds)
    vals = {k: nums([x for x in v if x.get("guard_pass")]) for k, v in runs.items()}
    med = {k: statistics.median(v) if v else None for k, v in vals.items()}
    ok = {k: all(x.get("guard_pass") for x in v) and len(vals[k]) == len(v) for k, v in runs.items()}
    out = {"original_commit": start, "final_commit": best, "rounds": rounds, "original_median": med["original"],
           "final_median": med["final"], "delta_pct": pct(med["final"], med["original"]), "final_guard_pass": ok["final"],
           "values": vals, "case_gain": case_gains(runs["final"], runs["original"])}
    (MAIN / "B_confirm.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
    m = CONTRACT.get("metric", "metric")
    (MAIN / "B_confirm.md").write_text(
        f"Direct final confirmation (alternating original vs final for {rounds} rounds)\n\n"
        f"| Code | Commit | {m} Median | Samples | Guard |\n|---|---|---|---|---|\n"
        + "".join(f"| {name} | {c[:9]} | {med[k]} | {nums(runs[k])} | {ok[k]} |\n"
                  for name, k, c in (("Original", "original", start), ("Final", "final", best)))
        + f"\nImprovement (positive = better): {out['delta_pct']}%\n"
        + ("\n| Case | Improvement % (positive = better) | Every round |\n|---|---|---|\n" + "".join(
            f"| {k} | {g['gain_pct']:+.2f} | {'better' if g['all_better'] else 'WORSE' if g['all_worse'] else 'mixed'} |\n"
            for k, g in out["case_gain"].items()) if out["case_gain"] else ""))


# ---- Phase 4 트랙 C: 증명 ↔ 반박·반례 탐색을 라운드로 반복
HUNT_CATS = ("extreme", "singular", "equality", "typical")   # 양극단, 특이점, 등호 근처, 평범한 값


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def run_hunter(rd):
    script = rd / "counterexample_hunter.py"
    to = (RUN_TIMEOUT or 30) * 60                       # 반례 탐색은 끝나지 않을 수 있어 기본 30분에서 끊는다
    for attempt in range(BUDGET["max_crash_repairs"] + 1):
        r = sh([PY, str(script)], cwd=rd, check=False, timeout=to) if script.exists() else None
        log = f"{r.stdout}{r.stderr}" if r else "counterexample_hunter.py not found"
        (rd / "hunter.log").write_text(log)
        j = last_json(r.stdout) if r else None
        # 비정상 종료여도 반례를 찾았다고 적었으면 그 결과를 쓴다 (반례를 찾은 뒤 assert나 종료 코드 1로 끝나는 스크립트)
        found = bool(j) and _is_int(j.get("counterexamples_found")) and j["counterexamples_found"] > 0
        if j and (r.returncode == 0 or found):
            # 네 범주를 모두 시험해야 한다. 등호 근처는 등호가 성립하는 입력이 없다는 이유를 적으면 0이어도 된다
            cats = j.get("by_category") if isinstance(j.get("by_category"), dict) else {}
            miss = [c for c in HUNT_CATS if not (_is_int(cats.get(c)) and cats[c] > 0)
                    and not (c == "equality" and j.get("no_equality_reason"))]
            return {**{k: j.get(k) for k in ("tested_cases", "counterexamples_found", "worst_counterexample",
                                              "tightness_ok", "no_equality_reason")},
                    "by_category": cats, "coverage_missing": miss}
        if attempt < BUDGET["max_crash_repairs"]:
            repair(rd, f"cd {rd} && python counterexample_hunter.py", log, attempt + 1)
    return {"tested_cases": 0, "counterexamples_found": None, "worst_counterexample": None, "tightness_ok": False,
            "coverage_missing": list(HUNT_CATS)}


def summary_of(text):
    # 증명·반박 글의 '## 요약' 또는 '## Summary' 절 (사람이 확인 단계에서 읽는 부분). 판정 JSON 줄은 뺀다. 없으면 None
    m = re.search(r"^##\s*(?:요약|Summary)\s*\n(.*?)(?=^##\s|\Z)", text or "", re.S | re.M | re.I)
    return "\n".join(ln for ln in m[1].strip().splitlines() if not ln.lstrip().startswith("{")).strip() if m else None


def _c_sound(v):
    # 증명이 틀리지 않았는가: 논리 오류와 반례가 없고 실제로 시험했다
    return bool(v["logic_sound"]) and not v.get("fatal_flaws") and _is_int(v["counterexamples_found"]) \
        and v["counterexamples_found"] == 0 and _is_int(v["tested_cases"]) and v["tested_cases"] > 0


def phase_track_c():
    st = STAGES["phase4_track_c"]
    C = STATE.setdefault("track_C", {"round": 0, "verdict": None})
    while C["round"] < BUDGET["max_debate_rounds"]:
        n = C["round"] + 1
        rd, prev = MAIN / f"C_round_{n:02d}", MAIN / f"C_round_{n - 1:02d}"
        proof = agent("C_prover", st["prover"], prompt(
            "track_c_prove.md", n=n, spec=SPEC_TEXT, selected=read(OUT / "02_ideation" / "02_selected.json"),
            known=read(OUT / "01_recon.md"),
            prev_proof=read(prev / "proof.md", "없음 (첫 라운드)"), objections=read(prev / "refute.md", "없음"),
            verdict=json.dumps(C["verdict"], ensure_ascii=False) if C["verdict"] else "없음"),
            rd / "proof.md", "readonly")
        try:
            _, logic = agent_json("C_refuter", st["refuter"], prompt(
                "track_c_refute.md", n=n, spec=SPEC_TEXT, proof=proof, round_dir=rd, known=read(OUT / "01_recon.md"),
                prev_missing=", ".join((C["verdict"] or {}).get("coverage_missing") or []) or "없음"),
                rd / "refute.md", "full", parse_verdict, VERDICT_SCHEMA)
        except ValueError:
            logic = {"logic_sound": False, "fatal_flaws": ["Refuter did not return a valid verdict JSON after retry"]}
        v = {**run_hunter(rd), **{k: logic.get(k) for k in ("logic_sound", "scope_realistic", "non_trivial", "fatal_flaws")}}
        (MAIN / f"round_{n}_verdict.json").write_text(json.dumps(v, ensure_ascii=False, indent=2))
        C["verdict"], C["round"] = v, n
        save_state()
        if _c_sound(v) and v["scope_realistic"] and v["non_trivial"] and v["tightness_ok"] and not v["coverage_missing"]:
            return
    vs = {n: json.loads((MAIN / f"round_{n}_verdict.json").read_text()) for n in range(1, C["round"] + 1)}
    sound = [n for n, x in vs.items() if _c_sound(x)]
    if not sound:
        raise Stop(f"Track C rejected: logic flaw or numerical counterexample\n{json.dumps(C['verdict'], ensure_ascii=False)}")
    n = C["adopted"] = sound[-1]
    save_state()
    v, last = vs[n], MAIN / f"C_round_{n:02d}"
    older = f" Using the round {n} proof; the later round(s) had a logic flaw or counterexample." if n < C["round"] else ""
    names = {"extreme": "extreme", "singular": "singular", "equality": "equality", "typical": "typical"}
    cat, miss = v.get("by_category") or {}, v.get("coverage_missing") or []
    ok = lambda k: "PASS" if v.get(k) else "FAIL"
    lines = [f"- Logic: {ok('logic_sound')}",
             f"- Numerical counterexamples: {v.get('counterexamples_found')} (tested {v.get('tested_cases')}: "
             + ", ".join(f"{n} {cat.get(c, 0)}" for c, n in names.items()) + ")",
             f"- Realistic scope: {ok('scope_realistic')}", f"- Non-triviality: {ok('non_trivial')}",
             f"- Bound tightness: {ok('tightness_ok')}",
             "- Probe coverage: " + ("PASS" if not miss else "missing " + ", ".join(names.get(c, c) for c in miss))]
    proof, ref = read(last / "proof.md"), read(last / "refute.md")
    say(f"[{RUN_ID}] Track C: logic and numerical probes passed, but some secondary checks failed.{older}\n\n**Verdict**\n" + "\n".join(lines)
        + f"\n\n**Proof summary**\n{summary_of(proof) or proof[:800]}"
        + f"\n\n**Refutation summary**\n{summary_of(ref) or ref[-800:]}\n\nFull files: {last}/proof.md, refute.md",
        f"[{RUN_ID}] Track C: logic and numerical probes passed, but some secondary checks failed.{older} Answer in tmux.\n" + "\n".join(lines))
    if ask("Enter: proceed to Phase 5 audit | q: discard and stop > ", ("", "y", "q")).lower() == "q":
        raise Stop("Track C result discarded by user", by_user=True)


# ---- Phase 5: 다른 계열 모델의 감사 → 보고서
def _prioritized_files():
    # 핵심 파일 경로는 그대로 나열하고, 나머지 파일은 폴더 단위로 요약해 400개 절단으로 뒤 회차가 누락되는 문제를 막는다
    exts = {".json", ".tsv", ".csv", ".log", ".md", ".py", ".sh"}
    all_p = sorted(p for p in OUT.rglob("*") if p.is_file() and p.suffix in exts and p.relative_to(OUT).parts[0] != "05_audit")
    key_names = {"01_recon.md", "01_diagnostic.md", "02_selected.json", "01_claims_selected.json", "pilot_table.md",
                 "scoring_explained.md", "pilot_audit.md", "pilot_audit.json", "pilot_caveats.md",
                 "mid_review.md", "mid_review.json",
                 "comparison_all.md", "final_test.md", "final_test.json", "final_test_pairs.json", "B_confirm.md", "B_confirm.json",
                 "reproduction.md", "reproduction.json", "questions_for_authors.md", "results.tsv", "notes.md", "env.txt"}
    iter_summary_names = {"comparison.md", "score.json", "run.sh", "agent.md", "proof.md", "refute.md", "done_check.md", "unstuck.md"}
    prio, rest = [], []
    for p in all_p:
        parts = p.relative_to(OUT).parts
        is_key = len(parts) <= 2 and p.name in key_names
        is_eval_script = len(parts) == 2 and parts[0] == "evaluation" and p.suffix in (".py", ".sh")
        is_iter_summary = len(parts) == 3 and parts[0] == "04_main" and (
            p.name in iter_summary_names or bool(re.fullmatch(r"round_\d+_verdict\.json", p.name)))
        is_round_top = len(parts) == 2 and parts[0] == "04_main" and bool(re.fullmatch(r"round_\d+_verdict\.json", p.name))
        if is_key or is_eval_script or is_iter_summary or is_round_top:
            prio.append(str(p.relative_to(REPO)))
        else:
            rest.append(p)
    lines = ["[Key files]"] + (prio or ["(none)"])
    if rest:
        groups = {}
        for p in rest:
            rel = p.relative_to(OUT)
            g = Path(*rel.parts[:2]) if len(rel.parts) > 2 else rel.parent
            groups.setdefault(g, []).append(p)
        lines.append("")
        lines.append("[Additional files by directory]")
        for g in sorted(groups):
            ps = groups[g]
            ext_counts, subdirs = {}, set()
            for p in ps:
                ext_counts[p.suffix] = ext_counts.get(p.suffix, 0) + 1
                sub = p.relative_to(OUT / g).parts
                if len(sub) > 1:
                    subdirs.add(sub[0])
            ext_str = ", ".join(f"{n} {e}" for e, n in sorted(ext_counts.items(), key=lambda kv: (-kv[1], kv[0])))
            sub_str = (f"; subdirs: {', '.join(sorted(subdirs)[:8])}" + (f" (+{len(subdirs) - 8})" if len(subdirs) > 8 else "")) if subdirs else ""
            samples = [str(p.relative_to(OUT / g)) for p in ps[:3]]
            sample_str = f"; e.g. {', '.join(samples)}" if samples else ""
            lines.append(f"- {(OUT / g).relative_to(REPO)}/ ({len(ps)} files: {ext_str}{sub_str}{sample_str})")
    return lines


def phase_audit():
    st = STAGES["phase5_audit"]
    files = _prioritized_files()
    verdicts = "\n".join(f"{p.name}: {p.read_text()}" for p in sorted(MAIN.glob("round_*_verdict.json"))) or "없음"
    adopted = (STATE.get("track_C") or {}).get("adopted")
    if adopted:
        verdicts += f"\n최종 결과로 쓰는 증명: 라운드 {adopted} (04_main/C_round_{adopted:02d}/proof.md). 다른 라운드의 증명은 결론에 쓰지 않는다"
    final = "\n\n".join(read(MAIN / f) for f in ("final_test.md", "B_confirm.md", "reproduction.md",
                                                 "questions_for_authors.md") if (MAIN / f).exists()) or "없음"
    pilot_caveats = read(OUT / "03_pilot" / "pilot_caveats.md") or read(OUT / "03_pilot" / "scoring_explained.md") or "없음"
    ctx = dict(spec=SPEC_TEXT, tracks=",".join(TRACKS), files="\n".join(files), results=tail(MAIN / "results.tsv", 80),
               verdicts=verdicts, selected=read(OUT / ("01_claims_selected.json" if "D" in TRACKS else "02_ideation/02_selected.json")),
               diagnostic=read(OUT / "01_diagnostic.md", "없음 (사전 진단 생략 또는 해당 없음)"),
               mid_review=read(MAIN / "mid_review.md", "없음 (중간 연구 리뷰 생략 또는 해당 없음)"),
               out_dir=OUT, final=final, pilot_caveats=pilot_caveats)
    aud_metas = [{} for _ in st["auditors"]]
    texts = parallel([(s, prompt("phase5_audit.md", **ctx), OUT / "05_audit" / f"auditor_{i:02d}.md", "readonly", True, aud_metas[i - 1])
                      for i, s in enumerate(st["auditors"], 1)])
    actual_kins = [kin(m if m.get("provider") else s) for s, m in zip(st["auditors"], aud_metas)]
    ind_warns = []
    if len(actual_kins) > 1 and len(set(actual_kins)) < len(actual_kins):
        labels = ", ".join(f"auditor_{i:02d}={_fmt_model(m, s, with_effort=False)}"
                           for i, (s, m) in enumerate(zip(st["auditors"], aud_metas), 1))
        ind_warns.append(f"Audit independence degraded: quota fallback caused multiple auditors to run on the same {UNIT} ({labels})")
    overlap = _main_kins() & set(actual_kins)
    if overlap:
        ov_str = ", ".join("/".join(k) if SOLO else k for k in sorted(overlap))
        ind_warns.append(f"Audit independence degraded: quota fallback caused an auditor to share {UNIT} with a main-loop model ({ov_str})")
    if "A" in TRACKS and (MAIN / "mid_review.json").exists():
        try:
            mr_dir = json.loads((MAIN / "mid_review.json").read_text()).get("director")
        except (json.JSONDecodeError, OSError):
            mr_dir = None
        if isinstance(mr_dir, dict) and mr_dir.get("provider"):
            dir_kin = kin(mr_dir)
            shared = [f"auditor_{i:02d} ({_fmt_model(m, s, with_effort=False)})"
                      for i, (s, m, ak) in enumerate(zip(st["auditors"], aud_metas, actual_kins), 1) if ak == dir_kin]
            if shared:
                indep = len(actual_kins) - len(shared)
                ind_warns.append(
                    f"Mid-review overlap note: {', '.join(shared)} shared {UNIT} with Track A mid-run Research Director "
                    + (f"({indep} other auditor(s) remained independent)" if indep > 0
                       else "(no independent auditor remained; scrutinize Act 2 claims carefully)"))
    warn_head = ("> **WARNING**: " + " | ".join(ind_warns) + "\n\n") if ind_warns else ""
    (OUT / "05_audit.md").write_text(warn_head + "\n\n".join(
        f"# auditor_{i:02d} ({_fmt_model(m, s)})\n\n{t}"
        for i, (s, m, t) in enumerate(zip(st["auditors"], aud_metas, texts), 1)))
    items, unformatted = [], []                         # 치명 지적. 완료 알림에 reporter의 판단과 함께 띄운다
    for i, (s, m, t) in enumerate(zip(st["auditors"], aud_metas, texts), 1):
        who, j = f"auditor_{i:02d} ({_fmt_model(m, s, with_effort=False)})", last_json(t)
        if isinstance(j, dict) and isinstance(j.get("fatal"), list):
            items += [{"who": who, "text": str(x)} for x in j["fatal"]]
        else:
            unformatted.append(who)
    verify_locks()
    rep_meta = {}
    text = agent("reporter", st["reporter"], prompt(
        "phase5_report.md", **ctx, critique=read(OUT / "05_audit.md"), notes=tail(MAIN / "notes.md", 80),
        env=read(OUT / "env.txt")[:3000],
        fatal="".join(f"{n}. {x['who']}: {x['text']}\n" for n, x in enumerate(items, 1)) or "없음"),
        OUT / "06_report.md", "readonly", human=True, meta=rep_meta)
    blocks = JUDGE_RE.findall(text)                     # 판단 블록은 알림용이라 보고서에서 뗀다
    (OUT / "06_report.md").write_text(JUDGE_RE.sub("\n\n", text).strip() + "\n")
    if items:
        try:
            got = judgments(json.loads(blocks[-1]))
        except (IndexError, KeyError, TypeError, ValueError):
            got = {}                                    # 알림에 '판단 없음, 보고서 4절 확인'으로 나간다
        for n, x in enumerate(items, 1):
            x["verdict"], x["note"] = got.get(n, (None, ""))
    (OUT / "05_audit" / "fatal.json").write_text(
        json.dumps({"items": items, "unformatted": unformatted, "auditors": aud_metas,
                    "independence_warnings": ind_warns}, ensure_ascii=False, indent=2))
    if st.get("checker"):
        check_report(st["checker"], ctx, rep_meta=rep_meta)


NUM_RE = re.compile(r"(?<![\w.])-?(?:\d+\.\d+(?:[eE][-+]?\d+)?|\d+[eE][-+]?\d+)(?![\w.])")


def unmatched_numbers(report):
    # 보고서의 소수(소수점이나 지수가 있는 수) 가운데 채택·최종 결과 파일 어디에도 없는 값. 반올림과 % 변환은 같은 값으로 본다.
    # 버려진 회차, 탐색(exploratory), 감사·보고서, 선행연구 원문은 근거 풀에서 제외한다
    kept_dirs, kept_tsv_lines = set(), []
    if (MAIN / "results.tsv").exists():
        for ln in read(MAIN / "results.tsv").splitlines()[1:]:
            cols = ln.split("\t")
            if len(cols) >= 3 and cols[2] == "keep":
                kept_tsv_lines.append(ln)
                m = re.match(r"([ABD])(\d+)", cols[0])
                if m:
                    kept_dirs.add(f"{m[1]}_iter_{int(m[2]):02d}")
    top_names = {"comparison_all.md", "final_test.md", "final_test.json", "final_test_pairs.json", "B_confirm.md", "B_confirm.json",
                 "pilot_table.md", "reproduction.md", "reproduction.json"}
    srcs = []
    for p in OUT.rglob("*"):
        if not p.is_file() or p.stat().st_size >= 5e6:
            continue
        if any(x in p.parts for x in ("05_audit", "exploratory")):
            continue
        if p.name in top_names or re.fullmatch(r"round_\d+_verdict\.json", p.name):
            srcs.append(p)
        elif p.parent.name in kept_dirs and p.name in ("score.json", "comparison.md"):
            srcs.append(p)
        elif "final_test" in p.parts and p.suffix in (".json", ".csv", ".tsv"):
            srcs.append(p)
    known = sorted({float(x) for text_src in ([read(p) for p in srcs] + kept_tsv_lines)
                    for x in NUM_RE.findall(text_src) if math.isfinite(float(x))})

    def found(v, tol):
        i = bisect.bisect_left(known, v - tol)
        return i < len(known) and known[i] <= v + tol
    out = []
    for x in dict.fromkeys(NUM_RE.findall(report)):
        mant, _, exp = x.lower().partition("e")
        tol = 0.5 * 10 ** (int(exp or 0) - (len(mant.split(".")[1]) if "." in mant else 0))   # 마지막 자리의 반올림 폭
        v = float(x)
        if not math.isfinite(v):
            continue
        if not any(found(a, b) for a, b in ((v, tol), (v / 100, tol / 100), (v * 100, min(tol * 100, 0.5)))):
            out.append(x)
    return out


def check_report(ch, ctx, rep_meta=None):
    # 보고서를 다른 벤더 모델이 결과 파일과 대조한다. 검토자는 고칠 문장(원문 그대로)과 고친 문장만 내고,
    # 제어기가 그 문장만 바꾼다(나머지 글은 그대로). 원문 불일치로 빠진 수정안이 있으면 한 번만 다시 묻는다.
    draft = read(OUT / "06_report.md")
    (OUT / "06_report_draft.md").write_text(draft)
    miss = unmatched_numbers(draft)
    ch_meta = {}
    try:
        _, fixes = agent_json("checker", ch, prompt("phase5_check.md", **ctx, report=draft,
                                                    comparison=read(MAIN / "comparison_all.md", "없음"),
                                                    unmatched=", ".join(miss[:80]) or "없음",
                                                    fatal_json=read(OUT / "05_audit" / "fatal.json", "없음")),
                              OUT / "05_audit" / "report_check.md", "readonly", parse_fixes, FIX_SCHEMA, meta=ch_meta)
    except ValueError:
        fixes = None
    rep, done, missed = draft, [], []
    for f in fixes or []:
        if f["find"] and f["find"] in rep:
            rep = rep.replace(f["find"], f["replace"], 1)
            done.append(f)
        else:
            missed.append(f)
    retried, retry_applied, omitted = False, 0, []
    if missed:
        retried = True
        orig_missed = list(missed)
        try:
            _, rfixes = agent_json("checker_retry", ch, prompt(
                "phase5_check_retry.md", missed=json.dumps(orig_missed, ensure_ascii=False, indent=2), report=rep),
                OUT / "05_audit" / "report_check_retry.md", "readonly", parse_fixes, FIX_SCHEMA)
        except ValueError:
            rfixes = None
        if rfixes is not None:
            still_missed, matched_keys = [], set()
            for f in rfixes:
                if f["find"] and f["find"] in rep:
                    rep = rep.replace(f["find"], f["replace"], 1)
                    done.append(f)
                    retry_applied += 1
                else:
                    still_missed.append(f)
                matched_keys.add((f.get("replace", "").strip(), f.get("why", "").strip()))
            for orig in orig_missed:
                key = (orig.get("replace", "").strip(), orig.get("why", "").strip())
                if key not in matched_keys and not any(
                        orig.get("why", "").strip() and orig.get("why", "").strip() == f.get("why", "").strip()
                        for f in rfixes):
                    omitted.append(orig)
            missed = still_missed
    eff_ch = ch_meta if ch_meta.get("provider") else ch
    eff_rep = rep_meta if isinstance(rep_meta, dict) and rep_meta.get("provider") else STAGES["phase5_audit"]["reporter"]
    ind_note = ""
    if kin(eff_ch) == kin(eff_rep):
        ind_note = f" (WARNING: quota fallback caused checker to share {UNIT} with reporter)"
        fpath = OUT / "05_audit" / "fatal.json"
        if fpath.exists():
            fj = json.loads(fpath.read_text())
            fj.setdefault("independence_warnings", []).append(
                f"Checker independence degraded: quota fallback caused checker ({_fmt_model(ch_meta, ch, with_effort=False)}) to share {UNIT} with reporter")
            fpath.write_text(json.dumps(fj, ensure_ascii=False, indent=2))
    who = _fmt_model(ch_meta, ch, with_effort=False) + ind_note
    if fixes is None:
        log = f"Checker: {who}. Could not parse fixes JSON; report left unchanged."
    else:
        retry_note = f" (including {retry_applied} applied on 1 retry)" if retried else ""
        log = f"Checker: {who}. Cross-checked numbers and conclusions against raw files ({len(done)} fix(es) applied{retry_note}).\n" + "".join(
            f"- \"{f['find']}\" -> \"{f['replace']}\" ({f.get('why', '')})\n" for f in done) + "".join(
            f"- Unapplied fix (exact text not found in report): \"{f['find']}\" ({f.get('why', '')})\n" for f in missed) + "".join(
            f"- Unapplied fix (omitted on retry): \"{f['find']}\" ({f.get('why', '')})\n" for f in omitted)
    (OUT / "06_report.md").write_text(f"{rep.rstrip()}\n\n## Report Verification Log\n\n{log}")


# ---- 마지막: 보고서 확인 → 커밋 하나로 합쳐 원본 저장소의 새 브랜치로 가져와 push
def _exclude_from_commit(rel):
    # 결과 브랜치 커밋에서 제외할 임시/캐시/시드별 원출력 판정 (로컬 실행 폴더의 파일은 유지).
    # 잠긴 evaluation/ 파일과 양자 자원 요약(resources.json)은 커밋에 포함한다.
    parts = rel.parts
    if not parts or parts[0] == "evaluation":
        return False
    if parts == ("01_paper", "paper.txt"):
        return True
    if any(p in _CACHE_DIRS or p.startswith("_selftest") for p in parts[:-1]):
        return True
    if "result" in parts[:-1] and rel.name != "resources.json":
        return True
    return False


def scrub():
    # 커밋 대상 산출물 텍스트(잠긴 파일 제외)의 절대경로와 호스트명을 자리표시자로 바꾼다 (긴 문자열부터).
    # push_gate와 같은 기준으로, 확장자 목록 대신 크기 제한 이하의 정상 UTF-8 텍스트 파일 전체를 치환한다.
    m = {str(REPO): "<repo>", str(VENV): "<env>", str(RUN): "<run>", str(SRC): "<repo>", str(Path.home()): "~"}
    host = socket.gethostname()
    if len(host) >= 4:
        m[host] = "<host>"
    subs = sorted(m.items(), key=lambda kv: -len(kv[0]))
    locked = set((STATE.get("locks") or {}).keys())
    max_bytes = int(PROV["push"]["max_file_mb"] * 1e6)
    for p in OUT.rglob("*"):
        if p.is_symlink() or not p.is_file():
            continue
        if _exclude_from_commit(p.relative_to(OUT)):
            continue
        if str(p.relative_to(RUN)) in locked:
            continue
        if p.stat().st_size > max_bytes:
            continue
        raw = p.read_bytes()
        if b"\x00" in raw:
            continue
        try:
            t = raw.decode("utf-8")
        except UnicodeDecodeError:
            continue
        new = t
        for a, b in subs:
            new = new.replace(a, b)
        if new != t:
            if not os.access(p, os.W_OK):
                p.chmod(p.stat().st_mode | 0o200)
            p.write_text(new, encoding="utf-8")


def push_gate(ref):
    # ref에서 바뀐 파일의 절대경로, 호스트명, 토큰 꼴 문자열, 큰 파일을 찾는다. 찾은 줄의 내용은 보여 주지 않는다(토큰 노출 방지).
    # 작업 트리는 이때 (최고 커밋 + 산출물) 상태라 ref의 내용과 같다.
    return _scan_leaks([REPO / f for f in git("diff", "--name-only", STATE["base_commit"], ref).splitlines()], base=REPO)


def remote_is_private(remote):
    # GitHub 원격만 확인한다: 인증 없이 조회되면 공개 저장소다.
    r = sh(["git", "remote", "get-url", remote], cwd=SRC, check=False)
    if r.returncode:
        return False, f"remote '{remote}' not configured in source repo"
    url = r.stdout.strip()
    m = re.search(r"github\.com[:/]([^/]+)/([^/]+?)(?:\.git)?/?$", url)
    if not m:
        return False, f"not a GitHub remote; cannot verify privacy ({url})"
    try:
        urllib.request.urlopen(f"https://api.github.com/repos/{m[1]}/{m[2]}", timeout=10)
    except urllib.error.HTTPError as e:
        return (True, "") if e.code == 404 else (False, f"GitHub API error {e.code}")
    except OSError as e:
        return False, f"GitHub API lookup failed: {e}"
    return False, "public repository"


STEP_NAME = {"workspace": "Setup", "recon": "Survey", "diagnostic": "Diagnostic", "known_C": "Survey", "paper": "Paper Read",
             "claims_gate": "Paper Read", "ideation": "Debate", "pilot": "Pilot", "track_D": "Main Loop", "verdict_D": "Verdict",
             "gate_pilot": "Pilot",
             "track_A": "Main Loop", "track_B": "Main Loop", "track_C": "Main Loop", "final_test_A": "Final Test",
             "confirm_B": "Final Confirm", "audit": "Audit & Report"}


def cost_summary():
    # 완료 알림 끝에 붙이는 비용 요약: 벤더·모델별 호출 수, 단계별 시간(사람 대기 제외), 재시도와 한도 초과 대체
    calls, sec = STATE.get("calls", {}), {}
    for k, v in (STATE.get("phase_sec") or {}).items():
        if k in STEP_NAME:
            sec[STEP_NAME[k]] = sec.get(STEP_NAME[k], 0) + v
    mins = lambda s: f"{s / 60:.0f}m" if s >= 60 else "<1m"
    vend = [f"{k} {calls[k]} (" + ", ".join(f"{m} {calls[m]}" for m in v["aliases"] if calls.get(m)) + ")"
            for k, v in PROV["vendors"].items() if calls.get(k)]
    retry, subs = STATE.get("retries") or [], {}
    for x in STATE.get("fallbacks") or []:
        subs[x] = subs.get(x, 0) + 1
    lines = [f"Cost: {sum(calls.get(k, 0) for k in PROV['vendors'])} model calls, elapsed {mins(sum(sec.values()))}",
             ", ".join(vend), "By stage: " + ", ".join(f"{k} {mins(v)}" for k, v in sec.items()),
             f"Retries: {len(retry)}" + (f" ({', '.join(retry)})" if retry else "")
             + (", quota fallbacks: " + ", ".join(f"{k} {n}" for k, n in subs.items()) if subs else ", quota fallbacks: 0")]
    return lines[0] + "".join(f"\n- {x}" for x in lines[1:] if x)


def phase_final():
    rep = read(OUT / "06_report.md")
    heads = [m.start() for m in re.finditer(r"^## ", rep, re.M)]   # 알림에는 결론 절(첫 절)까지만 보낸다
    # 알림의 결론만 읽고 넘어가지 않게, 감사의 치명 지적과 그에 대한 reporter의 판단을 결론 앞에 붙인다
    fatal = json.loads(read(OUT / "05_audit" / "fatal.json", "{}"))
    items = fatal.get("items") or []
    warn = (f"Fatal audit findings: {len(items)}\n" + "".join(
        f"- {x['who']}: {x['text']}\n  -> reporter: "
        + (f"{x['verdict']}. {x['note']}\n" if x.get("verdict") else "no verdict; check Section 4 of report\n") for x in items)
        + "\n" if items else "") \
        + "".join(f"{who}: fatal list not returned in expected format; check 05_audit.md\n\n" for who in fatal.get("unformatted") or []) \
        + "".join(f"Warning: {w}\n" for w in fatal.get("independence_warnings") or []) \
        + ("\n" if fatal.get("independence_warnings") else "")
    warn += "".join(f"Note: {a}\n" for a in ADAPT) + ("\n" if ADAPT else "")
    concl = (rep[:heads[1]] if len(heads) > 1 else rep[:3000]).strip()
    say(f"[{RUN_ID}] Completed\n{warn}Report: {OUT / '06_report.md'}\n\n{concl}"
        + (f"\n\n**Questions for authors**\n{read(MAIN / 'questions_for_authors.md')[:1500].strip()}"
           if (MAIN / "questions_for_authors.md").exists() else "") + f"\n\n{cost_summary()}",
        f"[{RUN_ID}] Completed. Review the report and answer the push prompt in tmux.\n"
        + (f"Fatal audit findings: {len(items)}\n" + "".join(
            f"- {clip(x['text'], 140)} -> reporter: {x.get('verdict') or 'no verdict'}\n" for x in items) if items else "")
        + "".join(f"Warning: {clip(w, 200)}\n" for w in fatal.get("independence_warnings") or [])
        + "".join(f"Note: {a}\n" for a in ADAPT) + f"\n{concl}\n\n{cost_summary().splitlines()[0]}\nReport: {OUT / '06_report.md'}")
    if ask(f"Reviewed the report? Create branch {BRANCH} in {SRC} and push? [y/N] > ", ("", "y", "n")).lower() != "y":
        raise Stop("Push deferred. Run with --resume later to confirm.", by_user=True)
    final = f"{BRANCH}-final"
    git("checkout", "-q", BRANCH)
    git("reset", "--hard", STATE["best_commit"])
    git("clean", "-fd")
    STATE["status"] = "PUSHING"
    save_state()
    shutil.copy2(STATE_PATH, OUT / "state.json")
    scrub()
    # 시도별 커밋 이력은 클론에만 남기고, 원본에는 (최고 커밋 트리 + 산출물)을 커밋 하나로 보낸다.
    # 브랜치를 checkout하지 않고 임시 index로 만든다: checkout하면 산출물 폴더가 작업 트리에서 지워질 수 있다.
    genv = dict(ENV, GIT_INDEX_FILE=str(RUN / "final.index"))
    sh(["git", "read-tree", STATE["best_commit"]], env=genv)
    stage_files = [str(p.relative_to(REPO)) for p in sorted(OUT.rglob("*"))
                   if (p.is_file() or p.is_symlink()) and not _exclude_from_commit(p.relative_to(OUT))]
    if stage_files:
        r = subprocess.run(["git", "add", "-f", "--pathspec-from-file=-", "--pathspec-file-nul"],
                           cwd=REPO, env=genv, input="\0".join(stage_files), text=True, capture_output=True)
        if r.returncode:
            raise RuntimeError(f"git add failed (rc={r.returncode}): {r.stderr[-2000:]}")
    sh(["git", "rm", "-q", "--cached", "--ignore-unmatch", f"research_runs/{RUN_ID}/01_paper/paper.txt"], env=genv)   # 이전 실행 재개 시에도 논문 추출 전문은 커밋에서 제외
    tree = sh(["git", "write-tree"], env=genv).stdout.strip()
    commit = git("commit-tree", tree, "-p", STATE["base_commit"], "-m", f"autoresearch: {RUN_ID}")
    git("branch", "-f", final, commit)
    (RUN / "final.index").unlink()
    problems = push_gate(final)
    if problems:
        raise Stop("Pre-push scan failed (local paths, hostname, tokens, or oversized files). Fix in clone and --resume:\n" + "\n".join(problems[:50]),
                   by_user=True)
    remote = CFG.get("push_remote", "origin")
    ok, why = remote_is_private(remote)
    git("fetch", "-q", str(REPO), f"+{final}:{BRANCH}", cwd=SRC)   # 다시 시도하면 이 도구가 만든 브랜치를 덮어쓴다
    if not ok:
        raise Stop(f"Created local branch {BRANCH} in {SRC}, but skipped auto-push ({why}).\nTo push manually: git -C {SRC} push {remote} {BRANCH}",
                   by_user=True)
    git("push", "-q", remote, BRANCH, cwd=SRC)
    print(f"[{RUN_ID}] Pushed: {remote} {BRANCH}", flush=True)


# ---- 실행
PHASES = [("workspace", phase_workspace), ("recon", phase_recon)] \
    + ([("diagnostic", phase_diagnostic)] if "A" in TRACKS else []) \
    + ([("known_C", phase_known_c)] if "C" in TRACKS else []) \
    + ([("paper", phase_paper), ("claims_gate", phase_claims_gate)] if "D" in TRACKS else [("ideation", phase_ideation)])
if {"A", "B", "D"} & set(TRACKS):
    PHASES += [("pilot", phase_pilot), ("gate_pilot", phase_gate_pilot)]
for t in TRACKS:
    PHASES.append((f"track_{t}", phase_track_c if t == "C" else (lambda t=t: phase_track_ab(t))))
    if t == "A":
        PHASES.append(("final_test_A", phase_final_test_a))
    if t == "B":
        PHASES.append(("confirm_B", phase_confirm_b))
    if t == "D":
        PHASES.append(("verdict_D", phase_verdict_d))
PHASES += [("audit", phase_audit), ("final", phase_final)]

PHASE_LABELS = {
    "workspace": "Workspace setup (isolated clone, environment)",
    "recon": "Phase 1: Repository scan and literature survey",
    "diagnostic": "Phase 1.5: Track A empirical diagnostic probe",
    "known_C": "Phase 1 check: Known-theorem novelty gate",
    "paper": "Phase 1: Paper claim extraction and cross-check",
    "claims_gate": "Human checkpoint: Select paper claims to reproduce",
    "ideation": "Phase 2: Cross-vendor debate, claim tree, and candidate selection",
    "pilot": "Phase 3: Scoring harness build and pilot run",
    "gate_pilot": "Human checkpoint: Pilot approval and SHA-256 lock",
    "track_A": "Phase 4: Track A main loop (Act 1 -> Mid-Review Pivot -> Act 2)",
    "track_B": "Phase 4: Track B code optimization loop",
    "track_C": "Phase 4: Track C proof and refutation rounds",
    "track_D": "Phase 4: Track D paper reproduction loop",
    "final_test_A": "Phase 4.5: Track A unseen final holdout check",
    "confirm_B": "Phase 4.5: Track B direct original vs final confirmation",
    "verdict_D": "Phase 4.5: Track D claim verdicts and author questions",
    "audit": "Phase 5: Cross-vendor audit and report verification",
    "final": "Final checkpoint: Summary and branch creation",
}

def _on_signal(sig, frame):
    # Ctrl-C, kill, tmux 종료: 띄워 둔 CLI와 실험을 모두 끝내고 멈춘다. 남겨 두면 재개한 실행과 같은 클론을 함께 고친다
    llm.stop_all()
    raise KeyboardInterrupt


for _sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
    if signal.getsignal(_sig) != signal.SIG_IGN:        # nohup으로 띄웠으면 SIGHUP은 그대로 무시한다
        signal.signal(_sig, _on_signal)

save_state()
try:
    for name, fn in PHASES:
        if name in STATE["done"]:
            continue
        STATE["phase"] = name
        save_state()
        print(f"\n== {PHASE_LABELS.get(name, name)}", flush=True)
        t0, w0 = time.time(), STATE.get("wait_sec", 0)
        try:
            fn()
        finally:                                        # 단계별 시간 (사람을 기다린 시간은 뺀다). 비용 요약에 쓴다
            ps = STATE.setdefault("phase_sec", {})
            ps[name] = ps.get(name, 0) + time.time() - t0 - (STATE.get("wait_sec", 0) - w0)
        STATE["done"].append(name)
        save_state()
    STATE["status"] = "DONE"
except Stop as e:
    STATE["status"], STATE["stop_reason"] = "STOPPED", str(e)
    print(f"[{RUN_ID}] Stopped (phase {STATE['phase']}): {e}", flush=True)
    if not e.by_user:
        notify.send(f"[{RUN_ID}] Stopped (phase {STATE['phase']}): {clip((str(e).splitlines() or [''])[0], 300)}")
except Exception:
    STATE["status"] = "FAILED"
    say(f"[{RUN_ID}] Failed (phase {STATE['phase']}). Fix and rerun with --resume:\n```\n{traceback.format_exc()[-1500:]}\n```",
        f"[{RUN_ID}] Failed (phase {STATE['phase']}): {clip(traceback.format_exc().strip().splitlines()[-1], 300)}\n"
        "Fix and rerun with --resume.")
    raise
finally:
    save_state()
    if STATE["status"] in ("DONE", "STOPPED"):          # 오류가 아닌 끝: 버려진 것을 프로젝트 교훈 파일에 남긴다
        try:
            write_lessons()
        except Exception as x:
            print(f"Failed to write lessons.md: {x}", flush=True)

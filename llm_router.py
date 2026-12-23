# 세 CLI(claude, agy, codex)를 비대화형으로 부르는 라우터.
# 안전 수칙을 프롬프트 앞뒤에 붙이고, 실행당 호출 상한·한도 초과 대체를 처리한다. 더 강한 모델로 바꾸기(escalate)는 본 실험이 막혔을 때 제어기가 부른다.
import json
import os
import re
import shutil
import signal
import subprocess
import threading
import time
import uuid
from pathlib import Path

PROMPTS = Path(__file__).resolve().parent / "prompts"
P, LIMITS, STATE, CTX = {}, {}, {}, {}
SAVE = None
LOG_DIR = None
TIMEOUT = None    # 호출 한 번의 시간 제한(초). None이면 제한 없음
_lock = threading.Lock()


def setup(providers, limits, state, save, ctx, log_dir, timeout_s=None, prompts_dir=None):
    global P, LIMITS, STATE, CTX, SAVE, LOG_DIR, TIMEOUT, PROMPTS
    P, LIMITS, STATE, CTX, SAVE, LOG_DIR, TIMEOUT = providers, limits, state, ctx, save, Path(log_dir), timeout_s
    if prompts_dir is not None:
        PROMPTS = Path(prompts_dir)
    LOG_DIR.mkdir(parents=True, exist_ok=True)


def _killpg(pid):
    try:
        os.killpg(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


# 제어기가 새 프로세스 그룹으로 띄운 CLI와 실험. 제어기가 신호로 끝날 때 stop_all이 모두 끝낸다
_live, _stopping = set(), threading.Event()


def popen(cmd, **kw):
    if _stopping.is_set():
        raise KeyboardInterrupt
    p = subprocess.Popen(cmd, start_new_session=True, **kw)
    _live.add(p.pid)
    if _stopping.is_set():                      # 띄우는 사이에 신호가 왔으면 바로 끝낸다
        _killpg(p.pid)
    return p


def finished(p):
    # 끝난 프로세스를 목록에서 뺀다. 신호로 끝난 것이면 실패로 보고 다시 시도하지 않게 멈춘다
    _live.discard(p.pid)
    if _stopping.is_set():
        raise KeyboardInterrupt


def stop_all():
    _stopping.set()
    for pid in list(_live):
        _killpg(pid)


def _run(argv, stdin, cwd, env, timeout_s=None):
    # 새 프로세스 그룹으로 띄워, 시간 제한이나 Ctrl-C 때 CLI가 띄운 셸과 실험 프로세스까지 함께 끝낸다.
    # stdin이 없으면 DEVNULL: tmux 터미널 입력을 CLI가 가져가지 않게 한다.
    eff_to = TIMEOUT if timeout_s is None else (min(TIMEOUT, timeout_s) if TIMEOUT is not None else timeout_s)
    try:
        p = popen(argv, stdin=subprocess.PIPE if stdin is not None else subprocess.DEVNULL,
                  stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd=cwd, env=env)
    except FileNotFoundError:   # CLI 자동 업데이트 중에는 실행 파일이 잠깐 없다. 실패로 보고 다시 시도하게 한다
        return 127, "", f"[Executable not found: {argv[0]}]"
    try:
        out, err = p.communicate(stdin, timeout=eff_to)
        return p.returncode, out, err
    except subprocess.TimeoutExpired:
        _killpg(p.pid)
        out, err = p.communicate()
        return -9, out, f"{err}\n[Terminated: exceeded {eff_to}s call timeout]"
    except BaseException:
        _killpg(p.pid)
        p.wait()
        raise
    finally:
        finished(p)


def fill(text, ctx):
    # {{key}}를 한 번에 치환한다. 넣은 값 안의 {{...}}는 다시 치환하지 않는다.
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(ctx[m[1]]) if m[1] in ctx else m[0], text)


def _limited(slot):
    # 한도 초과는 모델 단위로 기록한다 (예: codex의 astra 한도가 다 차도 sol은 쓸 수 있다)
    calls, ex = STATE.setdefault("calls", {}), STATE.get("exhausted", [])
    if slot["provider"] in ex or f"{slot['provider']}/{slot['model']}" in ex:
        return True
    return any(k in LIMITS and calls.get(k, 0) >= LIMITS[k] for k in (slot["model"], slot["provider"]))


def _is_quota(text):
    # 순수 숫자 패턴(예: "429")은 오류 코드로 적힌 것만 본다 (토큰 수나 줄번호로 나온 429는 아니다)
    return any(re.search(rf"\b(?:error|status|http|\w*code)\W{{0,4}}{re.escape(q)}\b", text) if q.isdigit() else q in text
               for q in P["quota_patterns"])


def _refund(slot):
    # 한도 초과나 재시도로 취소된 호출은 호출 상한 차감을 되돌린다. _lock 안에서 부른다.
    calls = STATE.setdefault("calls", {})
    for k in (slot["model"], slot["provider"]):
        if calls.get(k, 0) > 0:
            calls[k] -= 1


def _json_field(line, key):
    try:
        return json.loads(line).get(key)
    except (json.JSONDecodeError, AttributeError):
        return None


def resolve(slot):
    # 상한에 닿았거나 한도 초과가 난 모델이면 after_quota → 벤더 fallback 순으로 바꾼다. _lock 안에서 부른다.
    orig, seen_slots, seen_vendors = slot, set(), []
    while _limited(slot):
        key = (slot["provider"], slot["model"], slot["effort"])
        if key in seen_slots:
            break
        seen_slots.add(key)
        if slot["provider"] not in seen_vendors:
            seen_vendors.append(slot["provider"])
        slot = slot.get("after_quota") or P["vendors"][slot["provider"]]["fallback_on_quota"]
    if _limited(slot):   # 대체 경로가 모두 막혔으면 거친 벤더들의 강한 순서 목록에서 한도가 남은 가장 강한 모델
        if slot["provider"] not in seen_vendors:
            seen_vendors.append(slot["provider"])
        for vp in seen_vendors:
            steps = [{"provider": vp, **s} for s in P["vendors"][vp].get("escalation_ladder") or []]
            cand = next((s for s in reversed(steps) if not _limited(s)), None)
            if cand is not None:
                slot = cand
                break
    if _limited(slot):
        raise RuntimeError(f"All fallback models hit quota limits: {slot}")
    if slot is not orig:                                # 완료 알림의 비용 요약에 쓴다
        STATE.setdefault("fallbacks", []).append(f"{orig['provider']}/{orig['model']} → {slot['provider']}/{slot['model']}")
    calls = STATE["calls"]
    for k in (slot["model"], slot["provider"]):
        calls[k] = calls.get(k, 0) + 1
    SAVE()
    return slot


def escalate(slot):
    # 강한 순서 목록에서 다음 모델. 목록에 없는 슬롯은 추론 단계만 한 단계 올린다.
    v = P["vendors"][slot["provider"]]
    steps = [(s["model"], s["effort"]) for s in v.get("escalation_ladder", [])]
    key = (slot["model"], slot["effort"])
    if key in steps and steps.index(key) + 1 < len(steps):
        return {**slot, **v["escalation_ladder"][steps.index(key) + 1]}
    i = v["efforts"].index(slot["effort"])
    up = v["efforts"][min(i + 1, len(v["efforts"]) - 1)]
    return slot if up == "max" else {**slot, "effort": up}   # max는 느린 데 비해 나아지는 폭이 작아 올리지 않는다


def _lang_rule(lang):
    lang = (lang or "en").strip().lower()
    if lang in ("ko", "kr", "korean"):
        return ("[출력 언어] 요약(SUMMARY, DISCOVERY, MECHANISM), 채점 설명, 토론, 감사, 보고서 본문 등 "
                "모든 자유 서술은 한국어로 통일해 쓴다. 단, 프롬프트가 지정한 구조화 태그(SUMMARY:, DISCOVERY:, MECHANISM:, NEXT:, VERDICT:), "
                "JSON 키, 고정 판정 문구는 지정된 형식 그대로 유지한다.")
    if lang in ("en", "english"):
        return ("[Output language] Write all free-form text (SUMMARY, DISCOVERY, MECHANISM, scoring explanations, "
                "debates, audit findings, and reports) consistently in English. Keep all required structural tags "
                "(SUMMARY:, DISCOVERY:, MECHANISM:, NEXT:, VERDICT:), JSON keys, and exact verdict keywords specified in the prompt unchanged.")
    return (f"[Output language] Write all free-form text (SUMMARY, DISCOVERY, MECHANISM, explanations, debates, audits, and reports) "
            f"consistently in '{lang}'. Keep all required structural tags, JSON keys, and exact verdict keywords specified in the prompt unchanged.")


def call(slot, body, out_file, *, mode, cwd, env, human=False, session=None, meta=None, timeout_s=None):
    # mode: "full"(권한 전체 허용) | "readonly". 결과 텍스트를 out_file에 쓰고 돌려준다.
    # session: 여러 번 주고받는 호출이면 호출자가 state에 보관하는 dict. {"history": 대화 기록 파일 경로}로 시작하고
    # 여기서 provider, model, id를 채운다. 같은 모델이면 그 세션을 이어 쓰고, 모델이 바뀌었거나 이어 쓰기가 실패했거나
    # 벤더에 세션 기능이 없으면 새 세션을 열고 대화 기록을 앞에 붙인다.
    # meta: 호출자가 넘긴 dict가 있으면 실제로 답한 모델 정보(provider, model, effort, requested, substituted)를 채운다.
    out_file = Path(out_file)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    safety = fill((PROMPTS / "_safety.md").read_text(), CTX)
    lang_rule = "\n\n" + _lang_rule(CTX.get("language"))
    code_rules = "\n\n" + (PROMPTS / "_code_rules.md").read_text() if mode == "full" and (PROMPTS / "_code_rules.md").exists() else ""
    rules = "\n\n" + (PROMPTS / "_writing_rules.md").read_text() if human else ""
    prompt = f"{safety}\n\n{body}{lang_rule}{code_rules}{rules}\n\n{safety}"
    orig = dict(slot)
    with _lock:
        slot = resolve(slot)
    fails, waited = 0, False
    while True:
        v = P["vendors"][slot["provider"]]
        if slot["effort"] not in v["efforts"]:
            raise RuntimeError(f"Unsupported effort '{slot['effort']}' for provider '{slot['provider']}'")
        s = v.get("session") if session is not None else None
        resume = bool(s and session.get("id") and session.get("provider") == slot["provider"]
                      and session.get("model") == slot["model"])
        msg = prompt
        if session is not None and not resume and Path(session["history"]).exists():
            msg = (f"아래는 이 작업의 앞선 대화 기록이다. 이어서 맨 아래 '이번 지시'에 답한다.\n\n"
                   f"{Path(session['history']).read_text()}\n\n## 이번 지시\n\n{prompt}")
        sid = session["id"] if resume else str(uuid.uuid4())   # 새 세션 번호는 claude만 미리 정해 넘긴다
        cmd = s["resume_cmd"] if resume and s.get("resume_cmd") else v["cmd"]
        argv = [a.replace("{model}", v["aliases"][slot["model"]]).replace("{effort}", slot["effort"])
                .replace("{out}", str(out_file)) for a in cmd]
        if mode == "full":
            argv += v["full_flags"]
        else:
            argv += s["resume_readonly_flags"] if resume and s.get("resume_readonly_flags") else v["readonly_flags"]
        if s:
            argv += [a.replace("{session}", sid) for a in s["resume" if resume else "new"]]
        stdin = None
        if v["prompt_via"] == "stdin":
            argv += v.get("tail", [])
            stdin = msg
        else:
            p = msg
            if len(p.encode()) > 100_000:  # ponytail: 리눅스 인자 하나의 상한(128KB) 때문에 파일로 우회
                pf = out_file.with_suffix(".prompt.md")
                pf.write_text(msg)
                p = f"다음 파일의 지시를 끝까지 읽고 그대로 수행하라: {pf}"
            argv.append(v["prompt_arg"].replace("{prompt}", p))
        base_dir = Path(CTX["out_dir"]) if CTX.get("out_dir") else None
        if base_dir and out_file.is_relative_to(base_dir):
            stem = str(out_file.relative_to(base_dir).with_suffix("")).replace("/", "_")
        else:
            stem = f"{out_file.parent.name}_{out_file.stem}"
        tag = f"{stem}.{slot['provider']}-{slot['model']}-{slot['effort']}" + (f".try{fails + 1}" if fails else "")
        (LOG_DIR / f"{tag}.prompt.md").write_text(msg)
        if v.get("output") == "file":
            out_file.unlink(missing_ok=True)
        t0 = time.perf_counter()
        rc, out, err = _run(argv, stdin, cwd, env, timeout_s=timeout_s)
        shown = argv if stdin is not None else argv[:-1] + ["-p=<prompt>"]
        (LOG_DIR / f"{tag}.log").write_text(f"argv: {' '.join(shown)}\nrc={rc} {time.perf_counter() - t0:.1f}s\n"
                                            f"--- stdout\n{out}\n--- stderr\n{err}")
        if rc == 127 and not waited:               # 실행 파일 없음: CLI 자동 업데이트 중이면 잠깐 없다. 다시 생길 때까지
            waited = True                          # 최대 5분 기다리고 실패로 세지 않는다
            for _ in range(20):
                if _stopping.wait(15) or shutil.which(argv[0]):
                    break
            continue
        text = out_file.read_text() if v.get("output") == "file" and out_file.exists() else out
        new_id = sid
        if s and s["id"] == "jsonl":            # codex --json: 첫 이벤트 줄의 thread_id
            new_id = next((tid for ln in out.splitlines() if ln.startswith("{") and "thread_id" in ln
                           and (tid := _json_field(ln, "thread_id"))), None)
        elif s and s["id"] == "json":           # agy --output-format json: {"conversation_id", "response", "status"}
            try:
                j = json.loads(out)
                new_id, text = j.get("conversation_id"), j.get("response", "") if j.get("status") == "SUCCESS" else ""
            except json.JSONDecodeError:
                new_id, text = None, ""
        # CLI가 한도 안내문만 출력하고 rc=0으로 정상 종료하는 경우를 짧은 응답에 한해 걸러낸다
        short_quota = rc == 0 and len(text.strip()) < 500 and _is_quota(text.lower())
        if rc == 0 and text.strip() and not short_quota and (not s or new_id):
            if v.get("output") != "file":
                out_file.write_text(text)
            actual = {
                "provider": slot["provider"],
                "model": slot["model"],
                "effort": slot["effort"],
                "requested": f"{orig['provider']}/{orig['model']}/{orig['effort']}",
                "substituted": (slot["provider"], slot["model"], slot["effort"])
                != (orig["provider"], orig["model"], orig["effort"]),
            }
            if meta is not None:
                meta.update(actual)
            with _lock:
                STATE.setdefault("actual_models", {})[stem] = actual
                if session is not None:
                    session.update(provider=slot["provider"], model=slot["model"], id=new_id if s else None)
                    with open(session["history"], "a") as f:
                        f.write(f"## 지시\n\n{body}\n\n## 너의 답\n\n{text}\n\n")
                if SAVE:
                    SAVE()
            return text
        tail = (out[-3000:] + err[-3000:]).lower()
        is_q = short_quota or _is_quota(tail)
        if not is_q:
            _stopping.wait(15)                     # 일시적 문제(CLI 업데이트, 네트워크)가 지나가게 잠깐 기다린다
        with _lock:
            if session is not None:
                session["id"] = None               # 이어 쓰기가 실패했으면 다음 시도는 새 세션 + 대화 기록
            _refund(slot)
            if is_q:
                ex = STATE.setdefault("exhausted", [])
                key = f"{slot['provider']}/{slot['model']}"
                if key not in ex:
                    ex.append(key)
                slot = resolve(slot)
                continue
            if fails:                              # 두 번째 실패면 멈춘다 (모델을 바꿔도 네트워크·CLI 문제는 안 풀린다)
                SAVE()
                raise RuntimeError(f"Model call failed rc={rc}: {slot}. Log: {LOG_DIR / (tag + '.log')}")
            fails = 1
            STATE.setdefault("retries", []).append(f"{slot['provider']}/{slot['model']} {out_file.stem}")
            slot = resolve(slot)                   # 같은 슬롯으로 한 번만 더

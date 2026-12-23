# 모델 호출 없이 제어기의 판정과 실패 처리를 확인한다. 저장소 어디서든: python tests/test_checks.py
# run_research.py는 가져오기만 해도 실행이 시작되므로 필요한 함수와 상수만 소스에서 뽑아 쓴다
import ast
import json
import math
import os
import re
import shutil
import signal
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
import yaml  # noqa: E402

import llm_router as llm  # noqa: E402

TREE = ast.parse((ROOT / "run_research.py").read_text())


def load(*names, **ns):
    # 이름이 names에 있는 최상위 함수와 상수를 ns 위에서 정의한다. ns에 넣은 값은 가짜(stub)로 쓰인다
    def target(n):
        t = n.targets[0] if isinstance(n, ast.Assign) else None
        return {e.id for e in (t.elts if isinstance(t, ast.Tuple) else [t]) if isinstance(e, ast.Name)} if t is not None else set()

    body = [n for n in TREE.body if (isinstance(n, ast.FunctionDef) and n.name in names) or target(n) & set(names)]
    ns = {"json": json, "math": math, "os": os, "re": re, "shutil": shutil, "statistics": statistics, "subprocess": subprocess,
          "sys": sys, "time": time, "Path": Path, "llm": llm, **ns}
    exec(compile(ast.Module(body, []), "run_research.py", "exec"), ns)
    missing = [n for n in names if n not in ns]
    assert not missing, missing
    return ns


def test_quota_patterns():
    llm.P = yaml.safe_load((ROOT / "providers.yaml").read_text())
    hit = ["your workspace is out of credits.", "you've hit your fable limit · resets 3pm", "error 429", '"status_code": 429',
           "exceeded retry limit, last status: 429 too many requests", "usage limit reached"]
    miss = ['"output_tokens":429', "run_research.py:429: error", "connection reset by peer"]
    assert [t for t in hit if not llm._is_quota(t)] == [] and [t for t in miss if llm._is_quota(t)] == []


def test_models():
    # 기본 계획서의 모델이 모두 providers.yaml에 있고, 연속 실패로 올릴 때 max까지 가지 않는다
    llm.P = yaml.safe_load((ROOT / "providers.yaml").read_text())
    spec = yaml.safe_load(re.search(r"```yaml\n(.*?)\n```", (ROOT / "templates/00_spec_template.md").read_text(), re.S)[1])
    slots = list(load("slots_in")["slots_in"](spec["stages"]))
    for where, s in slots + [(k, {"provider": k, **x}) for k, v in llm.P["vendors"].items() for x in [v["search"], *v["escalation_ladder"]]]:
        v = llm.P["vendors"][s["provider"]]
        assert s["model"] in v["aliases"] and s["effort"] in v["efforts"], (where, s)
        for _ in range(5):
            s = llm.escalate(s)
        assert s["effort"] != "max", (where, s)


def test_workspace_resume(tmp):
    # 입력 복사와 설치가 실패한 뒤 재개하면 빠진 것을 다시 한다
    src, run = tmp / "src", tmp / "run"
    src.mkdir(), run.mkdir()
    (run / "00_spec.md").write_text("x"), (run / "providers.yaml").write_text("x")
    subprocess.run("git init -q -b main && echo data/ > .gitignore && git add . && git -c user.email=a@b -c user.name=a commit -qm x"
                   " && mkdir data && echo 1 > data/a", shell=True, cwd=src, check=True)
    repo, venv = run / "repo", run / "venv"
    ns = load("phase_workspace", "sh", "git", REPO=repo, RUN=run, SRC=src, RUN_ID="t", BRANCH="ar/t", OUT=repo / "research_runs/t",
              VENV=venv, ENV=dict(os.environ), SPEC_PATH=run / "00_spec.md", PROV_PATH=run / "providers.yaml", TOOL=ROOT,
              PROMPTS_SNAP=run / "prompts", PY=sys.executable, STATE={"base_commit": None, "best_commit": None}, ADAPT=[],
              base_python=lambda e: sys.executable, _resolve_split_lock=lambda: None, save_state=lambda: None)
    for cfg, ok in (({"copy_inputs": ["typo/"]}, False), ({"copy_inputs": ["data/"], "setup_cmds": ["false"]}, False),
                    ({"copy_inputs": ["data/"], "setup_cmds": ["touch SETUP_RAN"]}, True)):
        ns["CFG"] = {"base_env": "x", **cfg}
        try:
            ns["phase_workspace"]()
            assert ok, cfg
        except (RuntimeError, OSError):
            assert not ok, cfg
    assert (repo / "data/a").exists() and (repo / "SETUP_RAN").exists()


def test_signals_stop_children(tmp):
    # 병렬 호출 중 신호가 오면 바로 끝나고, 띄운 프로세스가 남지 않고, 새 프로세스도 띄우지 않는다
    code = f"""import ast, signal, sys
sys.path.insert(0, {str(ROOT)!r})
import llm_router as llm
from concurrent.futures import ThreadPoolExecutor
t = ast.parse(open({str(ROOT / 'run_research.py')!r}).read())
body = [n for n in t.body if (isinstance(n, ast.FunctionDef) and n.name == '_on_signal')
        or (isinstance(n, ast.For) and getattr(n.target, 'id', '') == '_sig')]
assert len(body) == 2
exec(compile(ast.Module(body, []), 'x', 'exec'))
print('up', flush=True)
with ThreadPoolExecutor(2) as ex:
    [f.result() for f in [ex.submit(llm._run, ['bash', '-c', 'sleep 47.{os.getpid()} & wait'], None, '/', None) for _ in range(4)]]
"""
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        p = subprocess.Popen([sys.executable, "-B", "-c", code], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        assert p.stdout.readline() == "up\n"
        time.sleep(1)
        assert subprocess.run(["pgrep", "-f", f"sleep 47.{os.getpid()}"], capture_output=True).returncode == 0
        t0 = time.time()
        p.send_signal(sig)
        p.wait(timeout=10)
        p.stdout.close()
        left = subprocess.run(["pgrep", "-f", f"sleep 47.{os.getpid()}"], capture_output=True, text=True).stdout
        assert p.returncode != 0 and time.time() - t0 < 5 and not left, (sig, p.returncode, left)


def test_citations():
    # 마크다운 링크와 한글 조사가 붙은 DOI를 바로 뽑고, 실패한 조회는 다시 하고, 끝내 실패하면 캐시하지 않는다
    calls = []

    class Req:
        @staticmethod
        def Request(url, headers=None):
            return url

        @staticmethod
        def urlopen(url, timeout=None):
            calls.append(url)
            raise urllib.error.HTTPError(url, 503, "busy", {}, None)

    class Url:
        request, error = Req, urllib.error
        parse = __import__("urllib.parse").parse

    from concurrent.futures import ThreadPoolExecutor
    import xml.etree.ElementTree as ET
    ns = load("check_citations", "_CITE_CACHE", urllib=Url, ThreadPoolExecutor=ThreadPoolExecutor, ET=ET, CITE_WAITS=(0, 0, 0))
    out = ns["check_citations"]("[10.1103/PhysRevX.8.031027](https://doi.org/10.1103/PhysRevX.8.031027)은 arXiv:1901.00001 참고")
    assert sorted(set(re.findall(r"\| (doi:\S+|arXiv:\S+) \|", out))) == ["arXiv:1901.00001", "doi:10.1103/PhysRevX.8.031027"], out
    assert len(calls) == 6 and out.count("Lookup failed (HTTP 503)") == 2 and not ns["_CITE_CACHE"], (calls, out)


def judge_b(cand, best, metric):
    # 라운드별 경우 값(dict의 목록)으로 트랙 B 판정을 돌린다. 작을수록 좋은 지표
    with tempfile.TemporaryDirectory() as d:
        rows = lambda rs: [{"guard_pass": True, "primary_metric": metric(r), "cases": r} for r in rs]
        ns = load("attempt_b", "case_gains", "nums", "pct", "CASE_GAIN_PCT", DIRECTION="lower_is_better", EVAL=Path("."), BUDGET={"bench_rounds": 3},
                  STATE={"best_commit": "x"}, git=lambda *a: "", run_case=lambda *a: {"status": "ok", "guard_pass": True},
                  bench_pair=lambda *a: {"cand": rows(cand), "best": rows(best)})
        return ns["attempt_b"](Path(d))


def test_track_b_one_case_rule():
    gm = lambda r: math.exp(statistics.mean(map(math.log, r.values())))
    best = [{"a": 100 + i, "b": 100 + i, "c": 100 + i, "d": 100 + i} for i in range(3)]
    case = lambda a, rest: [{"a": a + i, "b": rest + i, "c": rest + i, "d": rest + i} for i in range(3)]
    assert judge_b(case(70, 100), best, gm)["case_win"] == "a"             # 한 경우만 크게 좋아짐
    assert judge_b(case(70, 104), best, gm)["case_win"] == "a"             # 나머지 악화가 5% 미만
    assert judge_b(case(70, 110), best, gm)["case_win"] is None            # 다른 경우가 5% 넘게 나빠짐
    r = judge_b(case(88, 104.8), best, gm)                                 # 경우별 문턱은 넘지 않아도 전체가 나빠짐
    assert r["delta_pct"] < 0 and r["case_win"] is None, r


def test_track_a_pairs():
    ns = load("_paired_vs_baselines", "_paired_table", "_problem_diffs", "_is_baseline_id", "_is_reference_id", "_t95", "_T95_TABLE",
              "nums", DIRECTION="lower_is_better")
    # 후보는 시드가 바뀌어도 같은 점수지만 문제에 따라 이기고 진다
    prob = lambda ds: [{"guard_pass": True, "primary_metric": statistics.mean(ds), "items": {str(i): x for i, x in enumerate(ds)}}] * 3
    per = {"new": prob([1.0, 3.0, 1.0, 2.8]), "plain": prob([2.0, 2.0, 2.0, 2.0]), "oracle": prob([0.1] * 4), "reference_x": prob([0.1] * 4)}
    fc = {k: {"guard_pass": True, "primary_metric": v[0]["primary_metric"]} for k, v in per.items()}
    rows = ns["_paired_vs_baselines"](per, fc, {"plain", "oracle"}, {"new"}, {"oracle"})
    assert [(r["candidate"], r["baseline"]) for r in rows] == [("new", "plain")], rows
    assert rows[0]["n_problems"] == 4 and rows[0]["verdict"].startswith("indistinguishable"), rows
    for v in per.values():                              # 문제별 점수가 없는 예전 채점 코드는 시드 변동만 본다
        v[:] = [{k: x for k, x in r.items() if k != "items"} for r in v]
    rows = ns["_paired_vs_baselines"](per, fc, {"plain", "oracle"}, {"new"}, {"oracle"})
    assert rows[0]["n_problems"] is None and "seeds only" in ns["_paired_table"](rows), rows


def test_track_d_claims_are_independent(tmp):
    # 채점에 실패한 주장과 주장이 아닌 폴더가 있어도 맞은 주장은 남고, 판정표에 시드 수와 축소 표시가 나온다
    main = tmp / "04_main"
    work = main / "D_iter_01"
    (work).mkdir(parents=True), (work / "run.sh").write_text("")
    trend = {"C2": [True, False, True]}

    def run_once(script, res, seed=0, extra=None):
        for d in ("C1", "C2", "C3", "cache"):
            (res / d).mkdir(parents=True, exist_ok=True)
        (res / "C2" / "reduced.txt").write_text("half")
        return 0, "", 1.0

    def score(res, wall, regime=None, verify=True, extra=None):
        assert res.name != "cache"
        seed = int(res.parts[-3].split("_")[1])
        return {"guard_pass": res.name != "C3", "primary_metric": 1.0, "trend_ok": trend.get(res.name, [True] * 3)[seed], "scale_ok": True}

    ids = [{"id": c} for c in ("C1", "C2", "C3")]
    ns = load("attempt_a", "run_case", "summarize", "nums", "_extract_secondary", "SCORE_RESERVED", "phase_verdict_d", "_ok_seeds",
              TRACKS=["D"], BUDGET={"seeds": 3, "max_crash_repairs": 0}, SEED_PAR=False, claims=lambda: ids, run_once=run_once,
              score=score, verify_locks=lambda: None, case_table=lambda c: "", MAIN=main, OUT=tmp, CFG={}, SPEC_TEXT="",
              STAGES={"phase5_audit": {"reporter": {}}}, agent=lambda *a, **k: "", prompt=lambda *a, **k: "", read=lambda *a: "",
              tail=lambda *a: "")
    s = ns["attempt_a"](work)
    assert s["guard_pass"] and set(s["cases"]) == {"C1", "C2", "C3"} and not s["cases"]["C3"]["guard_pass"], s
    ns["STATE"] = {"track_D": {"cases": {k: {**v, "attempt": "D1"} for k, v in s["cases"].items() if v["guard_pass"]}}}
    ns["phase_verdict_d"]()
    v = json.loads((main / "reproduction.json").read_text())
    assert v == {"C1": "Reproduced", "C2": "Not reproduced (trend ok in 2/3 seeds; scale ok in 3/3 seeds; reduced scale)",
                 "C3": "Undetermined (run or scoring failed)"}, v


def test_track_c_hunter(tmp):
    # 반례를 찾고 비정상 종료해도 반례를 남긴다. 반례 없이 비정상 종료하면 결과로 쓰지 않는다. 기본 시간 상한은 30분
    seen = []
    base = load("sh", REPO=tmp, ENV=dict(os.environ))["sh"]

    def sh(*a, **k):
        seen.append(k.get("timeout"))
        return base(*a, **k)

    ns = load("run_hunter", "_is_int", "HUNT_CATS", "last_json", RUN_TIMEOUT=None, BUDGET={"max_crash_repairs": 0}, PY=sys.executable,
              sh=sh, repair=None)
    for n, want in ((2, 2), (0, None)):
        (tmp / "counterexample_hunter.py").write_text(
            f"import json, sys\nprint(json.dumps({{'tested_cases': 9, 'counterexamples_found': {n}}}))\nsys.exit(1)\n")
        assert ns["run_hunter"](tmp)["counterexamples_found"] == want
    assert seen == [1800, 1800]


def test_json_array_is_retried():
    # 객체 대신 배열로 답하면 AttributeError로 죽지 않고 형식을 고쳐 다시 내라고 요청한다
    replies = iter(['```json\n[{"id": "C1"}]\n```', '{"claims": [{"id": "C1"}]}'])
    ns = load("agent_json", "block_json", "parse_claims", agent=lambda *a, **k: next(replies), prompt=lambda *a, **k: "")
    assert ns["agent_json"]("k", {}, "b", "x.md", "readonly", ns["parse_claims"], "")[1] == {"claims": [{"id": "C1"}]}


def test_main_kins_uses_actual_models():
    ns = load("_main_kins", MAIN_KINS={"claude"}, kin=lambda m: m["provider"], STATE={"actual_models": {
        "04_main_A_iter_02_agent": {"provider": "codex"}, "04_main_A_iter_02_unstuck": {"provider": "agy"}, "05_audit_auditor_01": {"provider": "agy"}}})
    assert ns["_main_kins"]() == {"claude", "codex"}


def test_track_b_confirm_cases(tmp):
    rows = lambda a, b: [{"guard_pass": True, "primary_metric": 1.0 + i / 100, "cases": {"x": a + i / 10, "y": b + i / 10}} for i in range(4)]
    ns = load("phase_confirm_b", "case_gains", "nums", "pct", DIRECTION="lower_is_better", MAIN=tmp, CONTRACT={}, BUDGET={"bench_rounds": 2},
              STATE={"track_B": {"start_commit": "a"}, "best_commit": "b"},
              bench_pair=lambda *a: {"original": rows(10, 10), "final": rows(5, 11)})
    ns["phase_confirm_b"]()
    md = (tmp / "B_confirm.md").read_text()
    assert re.search(r"\| x \| \+\d+\.\d+ \| better \|", md) and re.search(r"\| y \| -\d+\.\d+ \| WORSE \|", md), md


def test_final_test_resume(tmp):
    # 죽은 시드는 한 번 더 돌리고, 채점 도중 끊긴 뒤 재개하면 끝난 시드는 다시 돌리지 않는다. 입력은 늘 제자리로 돌아온다
    ev, hid, main = tmp / "eval", tmp / "hidden", tmp / "04_main"
    (ev / "inputs").mkdir(parents=True), (hid / "final/inputs").mkdir(parents=True), main.mkdir()
    (ev / "inputs/which").write_text("val"), (hid / "final/inputs/which").write_text("final")
    ran, stop = [], {1002}

    def run_once(script, res, seed=0, extra=None):
        assert (ev / "inputs/which").read_text() == "final"
        ran.append(seed)
        if seed in stop:
            raise KeyboardInterrupt
        if ran.count(seed) == 1 and seed == 1001:
            return 1, "out of memory", None
        (res / "new").mkdir(parents=True, exist_ok=True)
        return 0, "", 1.0

    ns = load("phase_final_test_a", "summarize", "nums", "_extract_secondary", "SCORE_RESERVED", EVAL=ev, HIDDEN=hid, MAIN=main, OUT=tmp,
              STATE={"best_commit": "c", "track_A": {"cases": {"new": {"attempt": "A1", "commit": "c", "primary_metric": 1.0}}}},
              BUDGET={"seeds": 3}, SEED_PAR=False, BRANCH="b", CONTRACT={}, git=lambda *a: "", verify_locks=lambda: None, run_once=run_once,
              score=lambda res, wall, regime=None, final=False: {"guard_pass": True, "primary_metric": float(res.parts[-3].split("_")[1])},
              read=lambda p, default="": Path(p).read_text() if Path(p).exists() else default,
              _paired_vs_baselines=lambda *a: [], _paired_table=lambda r: "", _case_descriptions=dict, _case_label=lambda k, d: "")
    try:
        ns["phase_final_test_a"]()
        raise AssertionError("not interrupted")
    except KeyboardInterrupt:
        pass
    assert ran == [1000, 1001, 1001, 1002] and (ev / "inputs/which").read_text() == "val", ran
    ran.clear(), stop.clear()
    ns["phase_final_test_a"]()
    r = json.loads((main / "final_test.json").read_text())["new"]
    assert ran == [1002] and r["guard_pass"] and r["primary_metric"] == 1001.0 and (ev / "inputs/which").read_text() == "val", (ran, r)


def test_track_c_uses_earlier_sound_proof(tmp):
    good = {"logic_sound": True, "fatal_flaws": [], "counterexamples_found": 0, "tested_cases": 9, "scope_realistic": True,
            "non_trivial": True, "tightness_ok": False, "coverage_missing": []}
    bad, said = {**good, "logic_sound": False}, []

    class Stop(Exception):
        pass

    for first, ok in ((good, True), (bad, False)):
        for n, v in ((1, first), (2, bad)):
            (tmp / f"round_{n}_verdict.json").write_text(json.dumps(v))
        ns = load("phase_track_c", "_c_sound", "_is_int", "summary_of", STAGES={"phase4_track_c": {}}, BUDGET={"max_debate_rounds": 2}, MAIN=tmp,
                  STATE={"track_C": {"round": 2, "verdict": bad}}, save_state=lambda: None, read=lambda *a: "", RUN_ID="t",
                  say=lambda *a: said.append(a[0]), ask=lambda *a: "", Stop=Stop)
        try:
            ns["phase_track_c"]()
            assert ok and ns["STATE"]["track_C"]["adopted"] == 1 and "C_round_01" in said[-1] and "round 1 proof" in said[-1], said
        except Stop:
            assert not ok


if __name__ == "__main__":
    for name, fn in [(k, v) for k, v in globals().items() if k.startswith("test_")]:
        if fn.__code__.co_argcount:
            with tempfile.TemporaryDirectory() as d:
                fn(Path(d))
        else:
            fn()
        print("ok", name)

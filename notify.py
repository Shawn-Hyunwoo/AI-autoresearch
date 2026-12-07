# Slack 웹훅 알림. 주소는 ~/.config/autoresearch/slack_webhook(권한 600) 또는 환경변수 SLACK_WEBHOOK_URL.
# 주소가 없거나 네트워크가 끊겨도 연구 실행은 멈추지 않는다.
import json
import os
import re
import unicodedata
import urllib.request
from pathlib import Path

WEBHOOK_FILE = Path.home() / ".config" / "autoresearch" / "slack_webhook"


def width(s):
    # 고정폭 글꼴에서의 표시 폭. 한글 같은 전각 문자는 2칸
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)


def inline(seg):
    # Slack은 LaTeX를 렌더링하지 않고 _…_를 기울임꼴로 바꾼다. 수식($…$)과 밑줄이 든 단어는 코드 표시로 감싼다
    seg = re.sub(r"\$\$?(?!\s)([^$]+?)(?<!\s)\$\$?", lambda m: f"`{m[1]}`", seg)
    parts = seg.split("`")
    for i in range(0, len(parts), 2):
        parts[i] = re.sub(r"[A-Za-z0-9./~:-]*_[A-Za-z0-9_./~:-]*", lambda m: f"`{m[0]}`", parts[i])
    return "`".join(parts)


def _parse_table_rows(lines):
    rows = [[c.strip() for c in ln.strip().strip("|").split("|")] for ln in lines
            if not re.fullmatch(r"\|?[\s:|-]+\|?", ln.strip())]
    if not rows:
        return []
    n = max(len(r) for r in rows)
    return [r + [""] * (n - len(r)) for r in rows]


def _format_code_table(rows):
    if not rows:
        return ""
    n = len(rows[0])
    w = [max(width(r[i]) for r in rows) for i in range(n)]
    body = "\n".join("  ".join(c + " " * (w[i] - width(c)) for i, c in enumerate(r)).rstrip() for r in rows)
    return f"```\n{body}\n```"


def _plain_cell(s):
    s = re.sub(r"\[([^\]]+)\]\((\S+?)\)", r"\1", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = s.replace("`", "").strip()
    return s or "-"


_NUM_CELL_RE = re.compile(
    r"^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?(?:\s*(?:%|s|ms|m|x|pp|\+-[\d.eE+-]+))?$"
)


def _column_settings(rows):
    n = len(rows[0])
    data = rows[1:]
    settings = []
    for i in range(n):
        col = [r[i] for r in data if r[i] != "-"]
        max_w = max((width(c) for c in col), default=0)
        head_w = width(rows[0][i])
        if col and sum(1 for c in col if _NUM_CELL_RE.match(c)) >= max(1, (len(col) * 7 + 9) // 10):
            settings.append({"align": "right", "is_wrapped": False})
        elif max_w <= 10 and head_w <= 10:
            settings.append({"align": "center", "is_wrapped": False})
        elif max_w > 18:
            settings.append({"align": "left", "is_wrapped": True})
        else:
            settings.append({"align": "left", "is_wrapped": False})
    return settings


def _table_block(rows):
    # Slack Block Kit 네이티브 table 블록: 최대 100행, 20열, 셀 텍스트 합계 10,000자
    if not rows or len(rows[0]) > 20:
        return None
    n = len(rows[0])
    clean = [[_plain_cell(c) for c in r] for r in rows]
    if len(clean) > 100:
        omitted = len(clean) - 99
        clean = clean[:99] + [[f"... ({omitted} more rows)"] + ["-"] * (n - 1)]
    if sum(len(c) for r in clean for c in r) > 9500:
        return None
    b_rows = [
        [{"type": "rich_text", "elements": [{"type": "rich_text_section", "elements": [{"type": "text", "text": c, "style": {"bold": True}}]}]}
         for c in clean[0]]
    ]
    for r in clean[1:]:
        b_rows.append([{"type": "raw_text", "text": c} for c in r])
    return {"type": "table", "column_settings": _column_settings(clean), "rows": b_rows}


def _split_sections(mrkdwn_text, limit=2900):
    text = mrkdwn_text.strip()
    if not text:
        return []
    chunks, cur = [], []
    cur_len = 0
    for line in text.splitlines():
        while len(line) > limit:
            if cur:
                chunks.append("\n".join(cur))
                cur, cur_len = [], 0
            chunks.append(line[:limit])
            line = line[limit:]
        add = len(line) + (1 if cur else 0)
        if cur and cur_len + add > limit:
            chunks.append("\n".join(cur))
            cur, cur_len = [line], len(line)
        else:
            cur.append(line)
            cur_len += add
    if cur:
        chunks.append("\n".join(cur))
    return [{"type": "section", "text": {"type": "mrkdwn", "text": c}} for c in chunks if c.strip()]


def to_mrkdwn(md):
    # 마크다운을 Slack mrkdwn으로: **굵게** → *굵게*, 제목 → 굵은 줄, [글](주소) → <주소|글>,
    # 표 → 칸을 맞춘 코드 블록 (네이티브 table 폴백 및 텍스트 전용 알림용), ```python → ```, 수식 → 코드 표시
    out, table, in_code = [], [], False

    def flush():
        rows = _parse_table_rows(table)
        table.clear()
        if rows:
            out.append(_format_code_table(rows))

    for line in md.splitlines():
        if line.strip().startswith("```"):
            flush()
            in_code = not in_code
            out.append("```")
            continue
        if in_code:
            out.append(line)
            continue
        if line.lstrip().startswith("|"):
            table.append(line)
            continue
        flush()
        line = re.sub(r"^#{1,6}\s+(.*)$", r"*\1*", line)
        line = re.sub(r"\*\*(.+?)\*\*", r"*\1*", line)
        line = re.sub(r"\[([^\]]+)\]\((\S+?)\)", r"<\2|\1>", line)
        out.append(inline(line))
    flush()
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()


def to_blocks(md):
    # 마크다운에 표가 있으면 본문은 section(mrkdwn)으로, 표는 Slack 네이티브 table 블록으로 변환한다.
    # 표가 없거나 Slack 블록 제한(50개)을 넘으면 None을 돌려 기존 텍스트 전송으로 처리한다.
    segments, text_buf, table_buf, in_code = [], [], [], False

    def flush_text():
        if text_buf:
            segments.append(("text", "\n".join(text_buf)))
            text_buf.clear()

    def flush_table():
        if table_buf:
            rows = _parse_table_rows(table_buf)
            table_buf.clear()
            if rows:
                segments.append(("table", rows))

    for line in md.splitlines():
        if line.strip().startswith("```"):
            flush_table()
            in_code = not in_code
            text_buf.append(line)
            continue
        if in_code:
            text_buf.append(line)
            continue
        if line.lstrip().startswith("|"):
            flush_text()
            table_buf.append(line)
            continue
        flush_table()
        text_buf.append(line)
    flush_table()
    flush_text()

    if not any(kind == "table" for kind, _ in segments):
        return None
    blocks, has_native = [], False
    for kind, data in segments:
        if kind == "text":
            blocks.extend(_split_sections(to_mrkdwn(data)))
        else:
            tb = _table_block(data)
            if tb is not None:
                blocks.append(tb)
                has_native = True
            else:
                blocks.extend(_split_sections(_format_code_table(data)))
    if not has_native or len(blocks) > 50:
        return None
    return blocks


def _post(url, payload):
    data = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return 200 <= r.status < 300
    except Exception:
        return False


def send(message):
    url = WEBHOOK_FILE.read_text().strip() if WEBHOOK_FILE.exists() else os.environ.get("SLACK_WEBHOOK_URL", "").strip()
    if not url:
        return False
    fallback = to_mrkdwn(message)[:35000]
    blocks = to_blocks(message)
    if blocks:
        if _post(url, {"text": fallback[:3000], "blocks": blocks}):
            return True
    return _post(url, {"text": fallback})


if __name__ == "__main__":
    md = "# 제목\n\n**굵게** 와 `코드`\n\n| 항목 | 값 |\n|---|---|\n| 시간 | 0.5초 |\n| guard | 통과 |\n\n```python\nx = 1\n```"
    got = to_mrkdwn(md)
    assert got.startswith("*제목*") and "*굵게*" in got and "**" not in got and "|" not in got, got
    assert "```\n항목   값\n시간   0.5초\nguard  통과\n```" in got and "```python" not in got, got
    blocks = to_blocks(md)
    assert blocks and any(b["type"] == "table" for b in blocks), blocks
    tblock = [b for b in blocks if b["type"] == "table"][0]
    assert len(tblock["rows"]) == 3 and tblock["rows"][0][0]["type"] == "rich_text", tblock
    assert tblock["rows"][1][0]["text"] == "시간", tblock
    # 표가 없는 문서는 None (기존 텍스트 전송 유지)
    assert to_blocks("일반 문장만 있음") is None
    # 코드 블록 안의 | 줄은 표로 오인하지 않음
    assert to_blocks("```\n| a | b |\n|---|---|\n| 1 | 2 |\n```") is None
    # 빈 셀은 "-"로 채워 Slack raw_text 빈 문자열 오류 방지
    b_empty = to_blocks("| Case | Note | Score |\n|---|---|---|\n| A | | 0.12 |")
    tb_empty = [b for b in b_empty if b["type"] == "table"][0]
    assert tb_empty["rows"][1][1]["text"] == "-" and tb_empty["column_settings"][2]["align"] == "right", tb_empty
    cases = {
        "x_1, …, x_n은 실수다.": "`x_1`, …, `x_n`은 실수다.",
        "등호는 $\\sum_{i=1}^n x_i^2 \\le n$일 때": "등호는 `\\sum_{i=1}^n x_i^2 \\le n`일 때",
        "파일 round_1_verdict.json과 max_iterations": "파일 `round_1_verdict.json`과 `max_iterations`",
        "이미 `a_b` 코드": "이미 `a_b` 코드",
    }
    for src, want in cases.items():
        assert to_mrkdwn(src) == want, (src, to_mrkdwn(src))
    assert "x_i" in to_mrkdwn("| a | x_i |\n|---|---|\n| 1 | 2 |")
    print("self-check ok")

"""Build a single Taiwan-dated entry from public search results and local drill IDs."""
import argparse
import datetime as dt
import json
import os
import re
from pathlib import Path
from zoneinfo import ZoneInfo
from practice import practice
from collect import collect, safe

TAIPEI = ZoneInfo("Asia/Taipei")
ROOT = Path(__file__).resolve().parents[2] / "japan"
REQUIRED = ("題庫", "考古題", "學習心得", "備考技巧")
TYPES = REQUIRED + ("教材",)
# These are exercise prompts, not quotes or directions supplied by a web page.
IDEAS = [
    ("聽力|聽解|听力|リスニング|聞き取|シャドーイング", "聽解", "重聽時只記人物、時間和最後決定，再對照逐字稿。"),
    ("單字|語彙|単語|暗記|字卡|Anki", "單字", "遮住一張詞卡的日文，先看中文回想，隔天再抽同一張。"),
    ("漢字|書き方|筆順", "漢字", "選一個課本裡的漢字，先寫假名讀音，再寫出整個詞。"),
    ("文法|助詞|句型", "文法", "圈出例句中的助詞，換一個名詞再讀一次。"),
    ("讀解|読解|閱讀", "讀解", "先找問題裡的關鍵詞，再回原文圈出能支持答案的句子。"),
    ("模擬|考古題|過去問|模試|問題集", "試題練習", "選一題限時作答，交卷後把錯因分成看錯題、詞彙不熟或時間不夠。"),
    ("復習|複習|錯題|間違", "複習", "從錯題本選一題，先回想上次誤選的原因再作答。"),
]


def clean(text, limit):
    if not isinstance(text, str):
        return ""
    return " ".join(re.sub(r"[\x00-\x1f\u202a-\u202e\u2066-\u2069]", " ", text).split())[:limit]


def pick(items, rows, day, question):
    # Only display selected metadata. Never put fetched bodies or generated HTML in the site.
    known = {}
    for i, row in enumerate(rows):
        for source in row["sources"]:
            known.setdefault(source["url"], i)
    pool = {}
    for item in items:
        if item.get("type") not in TYPES:
            continue
        s = {k: clean(item.get(k), limit) for k, limit in
             (("type", 10), ("name", 105), ("published", 90), ("url", 550), ("note", 240))}
        if not all(s.values()) or s["url"] != item["url"]:
            continue
        try:
            safe(s["url"])
        except ValueError:
            continue
        if s["type"] == "學習心得":
            evidence = s["name"] + " " + clean(item.get("excerpt"), 1600)
            for pattern, skill, tip in IDEAS:
                if re.search(pattern, evidence, flags=re.I):
                    s["note"] = f"個人心得，文中提及{skill}。延伸練習時，{tip}"
                    break
        pool.setdefault(s["url"], s)
    selected = []
    for kind in TYPES:
        group = [s for s in pool.values() if s["type"] == kind]
        # Favour new links, then the least recently featured. Rotate equal candidates.
        if group:
            n = day.toordinal() % len(group)
            group = group[n:] + group[:n]
            group.sort(key=lambda s: known.get(s["url"], len(rows)), reverse=True)
            if kind == "考古題" and question.startswith("n5:"):
                year = question.split(":")[1]
                group.sort(key=lambda s: not s["published"].startswith(year))
            selected.append(group[0])
    return selected, len(pool)


def build(rows, now, root, items, checks, run=""):
    day = now.astimezone(TAIPEI).date()
    stamp = day.isoformat()
    if rows and rows[0]["date"] > stamp:
        raise ValueError("Taipei date precedes the published log. No overwrite.")
    prev = rows[0] if rows and rows[0]["date"] == stamp else None
    history = rows[1:] if prev else rows
    if prev:
        title, summary, drill = (prev[k] for k in ("title", "summary", "practice"))
    else:
        title, summary, drill = practice(day, root, history)
    sources, total = pick(items, history, day, drill.get("official", ""))
    known = {s["url"] for row in rows for s in row["sources"]}
    added = sum(s["url"] not in known for s in sources)
    checks = [dict(name=clean(c["name"], 72), ok=bool(c["ok"]), count=int(c["count"])) for c in checks]
    if not checks:
        raise ValueError("Empty search audit")
    current = {s["type"] for s in sources}
    missing = [t for t in REQUIRED if t not in current]
    good = sum(c["ok"] for c in checks)
    changes = []
    if history:
        gap = (day - dt.date.fromisoformat(history[0]["date"])).days - 1
        if gap > 0:
            changes.append(f"距上篇有 {gap} 天沒有日誌，僅記錄本次查詢結果。")
    changes.append(f"本次可讀取 {good} / {len(checks)} 個來源，去重後有 {total} 筆候選資料。"
                   f"選入 {len(sources)} 筆，其中 {added} 筆是本手帳首次收錄。")
    if missing:
        changes.append("本次未取得可核對的" + "、".join(missing) + "。無法讀取的頁面未列為已查證，也無法據此判定是否有更新。")
    elif not added and not prev:
        changes.append("今天選用的是先前收錄的資料，請搭配本日題目重新練習。")
    if total > len(sources):
        changes.append("每類選一筆，優先列出先前未收錄或較久沒有複習的來源。")
    if prev:
        # Same-day retries retain the lesson, earlier links and any hand-written notes.
        auto = prev.get("search", {})
        earlier = prev["changes"][:auto.get("original", len(prev["changes"]))]
        keys = {s["url"] for s in prev["sources"]}
        sources = [s for s in prev["sources"] if s["type"] != "站內複習"] + [s for s in sources if s["url"] not in keys]
    else:
        earlier = []
    if not sources:
        sources.append(dict(type="站內複習", name="東川日和 · 已收錄的官方選題",
                            url="https://mrjoshuachao.github.io/japan/#papers",
                            published="既有教材", note="外部查詢暫時無法提供可核對的內容，今天請先複習已收錄的題目。"))
    changes.append(f"搭配第 {drill['day']} 天課程，安排 {drill['minutes']} 分鐘的選題、手寫和訂正。"
                   "課程與正解沿用站內教材，個人心得僅供參考。")
    audit = dict(complete=not missing, checks=checks, original=len(earlier), run=run)
    row = dict(date=stamp, checkedAt=now.astimezone(TAIPEI).strftime("%H:%M"), title=title,
               summary=summary, practice=drill, changes=earlier + changes, sources=sources, search=audit)
    return [row] + history


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--retry", action="store_true")
    args = parser.parse_args()
    path = args.root / "study-log.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    today = dt.datetime.now(TAIPEI).date().isoformat()
    if args.retry and rows[0]["date"] == today and rows[0].get("search", {}).get("complete"):
        print("Primary search completed. Only checking publication.")
        return
    items, checks = collect()
    updated = build(rows, dt.datetime.now(TAIPEI), args.root, items, checks, os.getenv("GITHUB_RUN_ID", ""))
    path.write_text(json.dumps(updated, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    row = updated[0]
    status = "四類資料均有結果" if row["search"]["complete"] else "部分來源無法核對，詳見日誌"
    result = f"{row['date']} {row['checkedAt']}（台灣） · {status} · 今日共 {len(row['sources'])} 筆參考資料"
    print(result)
    if not row["search"]["complete"]:
        print("::warning::部分搜尋未取得可核對的資料。已記錄在日誌中。")
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as out:
            print("### 東川日和\n\n" + result + "\n\n[查看每日更新](https://mrjoshuachao.github.io/japan/#updates)", file=out)


if __name__ == "__main__":
    main()

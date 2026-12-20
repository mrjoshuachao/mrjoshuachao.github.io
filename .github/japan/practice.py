"""Pick one short drill using only the website's own lesson and exam indexes."""
import datetime as dt
import json
import re
from functools import lru_cache

START = dt.date(2027, 1, 1)
DAYS = (dt.date(2028, 10, 1) - START).days
# Textbook indexes are zero-based. Keep a seventh day for lessons 1, 9 and 12.
INTRO = tuple(no - 1 for no in range(1, 19)
              for _ in range(7 if no in (1, 9, 12) else 6))
N5_START = len(INTRO) + 1
ELEMENTARY_START = N5_START + 74
CONVERSATION_START = ELEMENTARY_START + 36 * 7

# One pass through all 14 formats per book, alternating skills.
SKILLS = {
    "L4": ("即時應答", "聽完第一句，先判斷是在問問題、提出邀請，還是打招呼，再選能接話的回應。"),
    "V1": ("漢字讀音", "先不看選項，試唸畫線詞。再比較各項的清濁音和音拍，找出差異。"),
    "L3": ("看圖選說法", "看箭頭指向誰，先猜這個人想表達什麼，再聽三種說法。"),
    "V3": ("上下文選詞", "先遮住選項猜空格的意思，再把最可能的兩個詞分別放回句子裡讀。"),
    "G1": ("文法形式", "先看空格前後的詞，選出符合句意和接續方式的一項，最後讀完整句。"),
    "L2": ("聽解重點", "先記下問題在問誰或什麼事。聽完再從筆記裡找出屬於那個對象的資訊。"),
    "V2": ("文字寫法", "先看讀音，在紙上試寫一次。對照每個選項，找出自己最容易寫錯的地方。"),
    "R4": ("短文理解", "先讀問題，再在短文裡找一句支持答案的話。留意時間或人物是否被換掉。"),
    "G2": ("句子排序", "把四個片段排成完整句，唸一遍確認意思，最後只填星號位置的選項。"),
    "V4": ("近義改寫", "用中文說出原句大意，再比較選項，刪去改變了頻率、對象或動作的說法。"),
    "L1": ("聽懂任務", "先看圖中各選項的差別，再聽對話。追蹤說話者最後確定的條件。"),
    "R6": ("資訊檢索", "把問題中的限制逐項寫下，再沿著表格逐一排除不符的選項。"),
    "G3": ("篇章文法", "空格的前後各讀一句，先猜兩句的關係，再把選項放回文章確認語氣。"),
    "R5": ("中篇理解", "每段只記一個重點。看完問題，回到最相關的一段找出答案的依據。"),
}
WARMUPS = (
    "聽兩張詞卡，遮住翻譯，用中文說出意思。",
    "挑一張詞卡先看中文，試著說出日文，再播放語音核對。",
    "聽一個詞，寫下假名，對照詞卡圈出漏寫的字。",
    "挑一句課本對話，聽完一遍，再跟著錄音唸兩次。",
    "選兩個詞，各說一個在東川町可能用到它的情境。",
    "先自己唸出詞卡，再播放語音，跟著原本的節奏唸一次。",
    "把最難記的詞寫一次，蓋住它，過半分鐘再默寫一次。",
)
REVIEW = (
    "讀解析，挑一個容易誤選的選項，說出它不合適的原因。",
    "先用一句話解釋自己的選擇，再讀解析，核對漏掉的線索。",
    "讀解析後關掉答案，憑記憶再答一次，說出這次用到的線索。",
    "從解析找一個想記住的詞或句型，手寫一遍，明天再遮住答案回想。",
)


def lesson_index(day):
    """Mirror the website's default day-to-textbook mapping."""
    if day < N5_START:
        return INTRO[day - 1]
    if day < ELEMENTARY_START:
        return (day - N5_START) % 18
    if day < CONVERSATION_START:
        return 18 + (day - ELEMENTARY_START) // 7
    offset = day - CONVERSATION_START
    return (7 * offset + offset // 54) % 54


@lru_cache(maxsize=4)
def _catalog(root):
    def text(file):
        return (root / file).read_text(encoding="utf-8")

    # Only parse data, never run JavaScript from the checkout.
    lessons = json.loads(re.sub(r",?\s*\];?\s*$", "]", text("irodori.js").split("=", 1)[1]))
    if len(lessons) != 54:
        raise ValueError("Unexpected Irodori course count")
    n5 = {(int(y), c): n for c, y, n in re.findall(
        r"code:'(\w+)',year:(\d+),num:(\d+)", text("official.js"))}
    questions = []
    for year in (2018, 2012):
        for code, (name, action) in SKILLS.items():
            num = n5[year, code]
            label = f"JLPT N5 {year} 年出版問題集，問題 {code[1]}（{name}）第 {num} 題"
            if code.startswith("L"):
                action = "播放例題後的第一題。" + action + "選完才看逐字稿。"
            questions.append((f"n5:{year}:{code}:{num}", name, label, action))

    # The website's playable J.TEST items use the B booklet script, not audio.
    issues = re.findall(r"(\d{3}):\['([^']+)','[^']+',\s*'([^']+)'", text("papers.js"))
    fg = []
    # Interleave conversation and immediate-response practice across booklets.
    for offset in range(24):
        for j, (issue, month, topics) in enumerate(issues):
            num = 8 + (offset * 11 + j * 7) % 24
            name = topics.split("|")[num - 1]
            label = f"J.TEST F–G {month}第 {issue} 回 B 卷，聽力稿第 {num} 題"
            action = ("先讀第一句，判斷對方的用意，再讀三個回應選出最合適的一句。"
                      if num < 22 else "分角色讀聽力稿，記下每個人提到的線索，再讀問題作答。")
            fg.append((f"fg:{issue}:{num}", name, label, action))
    if len(fg) != 120:
        raise ValueError("Unexpected J.TEST catalog size")
    return lessons, questions, fg


def practice(date, root, rows):
    """Return a title, summary and practice object for a Taipei calendar date."""
    lessons, n5, fg = _catalog(root)
    elapsed = max(0, (date - START).days)
    # Once the default plan ends, revisit its lessons without invalid day IDs.
    day = elapsed % DAYS + 1
    lesson = lessons[lesson_index(day)]
    course = f"《いろどり》{lesson['level']} 第 {lesson['no']} 課"
    block, slot = divmod(elapsed, 5)
    bank, pos = (fg, block) if slot == 4 else (n5, block * 4 + slot)
    # Ignore the current row on reruns. Avoid the last three drills after gaps.
    recent = [r["practice"].get("official") for r in rows if r["date"] < date.isoformat()][:3]
    for i in range(len(bank)):
        qid, skill, label, action = bank[(pos + i) % len(bank)]
        if qid not in recent:
            break
    minutes = 7 if qid.startswith("fg:") or ":R" in qid or ":G3:" in qid else 5
    exam = "J.TEST 讀稿" if qid.startswith("fg:") else "N5"
    title = f"{exam} 練習｜{skill}"
    summary = f"從{course}「{lesson['title']}」暖身。今天選練 {label}。"
    steps = [
        f"用 1 分鐘打開第 {day} 天課程。{WARMUPS[elapsed % len(WARMUPS)]}",
        f"用 {minutes - 2} 分鐘做下方的官方選題。{action}",
        "用 1 分鐘完成手寫並交卷。" + REVIEW[elapsed % len(REVIEW)],
    ]
    return title, summary, dict(day=day, minutes=minutes, steps=steps, official=qid)

"""Offline checks against the shipped question and lesson indexes."""
import datetime as dt
import os
import re
import unittest
from pathlib import Path

from practice import DAYS, START, lesson_index, practice

ROOT = Path(os.environ.get("JAPAN_ROOT", Path(__file__).resolve().parents[2] / "japan"))


class PracticeTest(unittest.TestCase):
    def test_lessons(self):
        for day, ix in [(1, 0), (7, 0), (8, 1), (126, 17), (127, 0), (200, 1),
                        (201, 18), (326, 35), (327, 36), (452, 53), (453, 0),
                        (454, 7), (507, 1), (639, 9)]:
            with self.subTest(day=day):
                self.assertEqual(lesson_index(day), ix)
        self.assertEqual(START, dt.date(2027, 1, 1))
        self.assertEqual(DAYS, 639)
        for date, day in [(dt.date(2026, 12, 31), 1), (dt.date(2027, 1, 1), 1),
                          (dt.date(2027, 1, 2), 2), (dt.date(2028, 9, 30), 639), (dt.date(2028, 10, 1), 1)]:
            self.assertEqual(practice(date, ROOT, [])[2]["day"], day)

    def test_full_catalog(self):
        known = {f"n5:{year}:{code}:{n}" for code, year, n in re.findall(
            r"code:'(\w+)',year:(\d+),num:(\d+)", (ROOT / "official.js").read_text(encoding="utf-8"))}
        self.assertEqual(len(known), 28)
        known.update(f"fg:{r}:{n}" for r in (183, 184, 185, 186, 189) for n in range(8, 32))
        used = set()
        rows = []
        for offset in range(2 * DAYS):
            date = START + dt.timedelta(days=offset)
            title, summary, p = practice(date, ROOT, rows)
            q = p["official"]
            self.assertIn(q, known)
            self.assertTrue(title)
            self.assertIn("《いろどり》", summary)
            self.assertIn("出版" if q.startswith("n5:") else "B 卷", summary)
            self.assertEqual(p["day"], offset % DAYS + 1)
            self.assertEqual(len(p["steps"]), 3)
            self.assertEqual(sum(int(re.match(r"用 (\d+) 分鐘", s).group(1))
                                 for s in p["steps"]), p["minutes"])
            self.assertNotIn(q, [r["practice"]["official"] for r in rows])
            used.add(q)
            if offset == 599:
                self.assertEqual(known, used)
            rows.insert(0, {"date": date.isoformat(), "practice": p})
            self.assertEqual(practice(date, ROOT, rows), (title, summary, p))
            rows = rows[:3]

    def test_gap(self):
        # A late run after one complete N5 rotation must not repeat yesterday's drill.
        p = practice(START, ROOT, [])[2]
        next_date = START + dt.timedelta(days=35)
        rows = [{"date": START.isoformat(), "practice": p}]
        self.assertNotEqual(practice(next_date, ROOT, rows)[2]["official"], p["official"])


if __name__ == "__main__":
    unittest.main()

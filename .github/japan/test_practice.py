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
        for day, ix in [(1, 0), (7, 0), (8, 1), (13, 1), (14, 2),
                        (49, 7), (50, 8), (56, 8), (57, 9), (68, 10),
                        (69, 11), (75, 11), (76, 12), (111, 17), (112, 0),
                        (185, 1), (186, 18), (311, 35), (312, 36), (437, 53),
                        (438, 0), (439, 7), (492, 1), (639, 6)]:
            with self.subTest(day=day):
                self.assertEqual(lesson_index(day), ix)
        self.assertEqual(START, dt.date(2027, 1, 1))
        self.assertEqual(DAYS, 639)
        for date, day in [(dt.date(2026, 12, 31), 1), (dt.date(2027, 1, 1), 1),
                          (dt.date(2027, 1, 2), 2), (dt.date(2028, 9, 30), 639), (dt.date(2028, 10, 1), 1)]:
            self.assertEqual(practice(date, ROOT, [])[2]["day"], day)

    def test_schedule(self):
        intro = [lesson_index(d) for d in range(1, 112)]
        self.assertEqual(intro, sorted(intro))
        self.assertEqual([intro.count(i) for i in range(18)],
                         [7, 6, 6, 6, 6, 6, 6, 6, 7, 6, 6, 7, 6, 6, 6, 6, 6, 6])
        self.assertEqual([lesson_index(d) for d in range(112, 186)],
                         list(range(18)) * 4 + [0, 1])
        self.assertEqual([lesson_index(d) for d in range(186, 438)],
                         [i for i in range(18, 54) for _ in range(7)])
        for date, day, course in [
            ("2027-04-21", 111, "入門 第 18 課"),
            ("2027-04-22", 112, "入門 第 1 課"),
            ("2027-07-04", 185, "入門 第 2 課"),
            ("2027-07-05", 186, "初級1 第 1 課"),
            ("2027-11-08", 312, "初級2 第 1 課"),
            ("2028-03-12", 437, "初級2 第 18 課"),
            ("2028-03-13", 438, "入門 第 1 課"),
        ]:
            with self.subTest(date=date):
                _, summary, details = practice(dt.date.fromisoformat(date), ROOT, [])
                self.assertEqual(details["day"], day)
                self.assertIn("《いろどり》" + course + "「", summary)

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

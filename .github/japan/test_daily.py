import datetime as dt
import unittest
from unittest.mock import patch
from collect import safe, page
from daily import REQUIRED, build

SAMPLE = [dict(type=t, name="N5 " + t, published="2020", url=f"https://note.com/n/{i}",
               note="整理", excerpt="not-for-publication") for i,t in enumerate(REQUIRED)]
CHECKS = [dict(name="note", ok=True, count=4)]
TIME = dt.datetime(2026,12,31,20,30,tzinfo=dt.timezone.utc)
DRILL = ("練習", "說明", dict(day=16, minutes=5, steps=["跟讀"], official="n5:2018:L4:1"))


class JournalTest(unittest.TestCase):
    def test_blocked(self):
        for url in ("https://note.com.evil.com/", "https://evil.com@note.com/", "file:///tmp",
                    "http://note.com/", "https://127.0.0.1/"):
            with self.assertRaises(ValueError):
                safe(url)
        with self.assertRaises(ValueError):
            page("<title>メンテナンス</title>" + "a" * 400)

    @patch("daily.practice", return_value=DRILL)
    def test_taipei_retry(self, _):
        rows = build([], TIME, None, [], [dict(name="test", ok=False, count=0)])
        self.assertEqual((rows[0]["date"], rows[0]["checkedAt"]), ("2027-01-01", "04:30"))
        self.assertFalse(rows[0]["search"]["complete"])
        rows = build(rows, TIME, None, SAMPLE + SAMPLE, CHECKS)
        self.assertEqual(len(rows), 1)
        self.assertTrue(rows[0]["search"]["complete"])
        self.assertEqual(len(rows[0]["sources"]), 4)
        self.assertNotIn("not-for-publication", str(rows))
        merged = build(rows, TIME, None, SAMPLE, CHECKS)
        self.assertEqual(len(merged[0]["changes"]), len(rows[0]["changes"]))
        self.assertEqual(merged[0]["sources"], rows[0]["sources"])
        rows2 = build(rows, TIME + dt.timedelta(days=3), None, SAMPLE, CHECKS)
        self.assertIn("2 天", rows2[0]["changes"][0])
        self.assertEqual(rows2[1:], rows)
        with self.assertRaises(ValueError):
            build(rows2, TIME, None, SAMPLE, CHECKS)

    def test_preserve_original(self):
        old = dict(date="2027-01-01", title="原文", summary="原摘要", changes=["原記錄"],
                   sources=[SAMPLE[0]], practice=DRILL[2])
        updated = build([old], TIME, None, SAMPLE, CHECKS)
        self.assertEqual(updated[0]["title"], "原文")
        self.assertEqual(updated[0]["changes"][0], "原記錄")
        self.assertEqual(len(updated[0]["sources"]), 4)
        self.assertIn("3 筆是", updated[0]["changes"][1])


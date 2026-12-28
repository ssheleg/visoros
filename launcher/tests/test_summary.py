from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from summary import summarize


class Snapshot(unittest.TestCase):
    def make(self, rows, cursor=None):
        return summarize(dict(tasks=rows, nextCursor=cursor), "orchard", "Orchard",
                         "2025-01-01T10:00:00+00:00")

    def test_counts_only(self):
        result = self.make([dict(id="hidden-1", status="done", title="hidden name"),
                            dict(id="hidden-2", status="review", detail="hidden")])
        self.assertNotIn("hidden", str(result))
        self.assertEqual([x["value"] for x in result["metrics"]], [0, 0, 1, 1, 0, 0])

    def test_bad_rows(self):
        r = dict(id="a", status="backlog")
        for rows in [[], [r, r], [dict(r, project_id="other")], [dict(r, status="invalid")]]:
            with self.assertRaises(ValueError):
                self.make(rows)

    def test_truncated(self):
        with self.assertRaises(ValueError):
            self.make([dict(id="a", status="done")], "more")

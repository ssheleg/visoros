import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from homedroid_snapshot import snapshot


class ServerSnapshot(unittest.TestCase):
    stamp = '2025-01-01T10:00:00Z'

    def setUp(self):
        self.data = dict(running=True, ramFreeMb=400, ramTotalMb=1600, storageFreeMb=550,
                         storageTotalMb=1000, battery=-1, node={"name": "excluded"})

    def test_only_aggregate(self):
        source = dict(status=self.data, services=[dict(name='excluded', state='running', restarts=2),
                                                  dict(name='excluded', state='backoff', restarts=1)])
        result = snapshot(source, self.stamp)
        self.assertNotIn("excluded", json.dumps(result))
        self.assertEqual([x['value'] for x in result['metrics']], [1, 2, 1, 3, 1, 75, 45])

    def test_missing_is_not_zero(self):
        data = snapshot(self.data, self.stamp)
        self.assertEqual([x["id"] for x in data["metrics"]], ["server", "ram", "storage"])

    def test_reject_incomplete(self):
        for entry in [dict(self.data, ramFreeMb=True), dict(self.data, storageFreeMb=1200),
                      dict(self.data, running=1), dict(status=self.data, services=[{}])]:
            with self.assertRaises(ValueError):
                snapshot(entry, self.stamp)
        with self.assertRaises(ValueError):
            snapshot(self.data, "2099-01-01T12:00:00Z")

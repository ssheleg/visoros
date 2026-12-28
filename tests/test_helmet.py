"""One front view for the public launch surfaces."""
from pathlib import Path
import runpy
import unittest


class Helmet(unittest.TestCase):
    def test_artwork_and_status_masks(self):
        root = Path(__file__).resolve().parents[1]
        api = runpy.run_path(str(root / 'scripts/helmet.py'))
        field = list(api['points']())
        self.assertGreater(len(field), 1000)
        self.assertEqual({p[-1] for p in field}, {1, 3, 4, 5})
        self.assertEqual(len(api['sprite']()), len(field) * 6)
        for name in ['visoros-logo', 'visoros-banner', 'home-040', 'charts-040']:
            with self.subTest(asset=name):
                artwork = (root / 'assets' / (name + '.svg')).read_text()
                self.assertIn(api['mark'](name == 'visoros-logo'), artwork.replace(chr(10), ''))

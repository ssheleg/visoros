import importlib.util
import json
from pathlib import Path
import unittest

KIT = Path(__file__).resolve().parents[1] / "kit"
spec = importlib.util.spec_from_file_location("scaffold", KIT / "scaffold.py")
kit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kit)


class KitTest(unittest.TestCase):
    def setUp(self):
        self.example = json.loads((KIT / "example.json").read_text())

    def test_exact_assets(self):
        html = kit.render(self.example)
        self.assertIn((KIT / "tokens.css").read_text(), html)
        self.assertIn((KIT.parent / "instruments.js").read_text(), html)
        self.assertIn("connect-src 'none'", html)
        self.assertEqual(html, kit.render(self.example))

    def test_untrusted_text(self):
        self.example["title"] = "</script><script>alert(1)</script>"
        self.assertNotIn(self.example["title"], kit.render(self.example))

    def test_reject_invalid(self):
        for change in (dict(kind="script"), dict(values=[True]), dict(max=0),
                       dict(values=[-1]), dict(url="bad"), dict(low=[1]),
                       dict(values=[float("nan")]), dict(labels=["wrong", "size"])):
            with self.subTest(change=change):
                wrong = {**self.example["widgets"][2], **change}
                with self.assertRaises(ValueError):
                    kit.validate(dict(title="Invalid", widgets=[wrong]))

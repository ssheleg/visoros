"""Bundle trusted local resources. Station identity and artwork are deployment inputs."""
import base64
import json
import os
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from helmet import sprite, vector

MODULES = [
    "motion.css", "assistant.css", "focus.css", "welcome.css", "extra.css", "prism.css", "prism.js", "models.js", "extra.js", "focus.js", "welcome.js", "kit/catalog.js", "library.js", "automations.js", "beacon.js", "agent-tools.js",
    "ru.js", "locale.js",
    "kit/tokens.css", "console.css", "matrix.css", "identity.css", "assistant.js",
    "forecast.js", "navigation.js", "instruments.js", "telemetry.js", "panels.js",
    "hud.js", "gadgets.js", "server.js", "runtime.js", "desktop.js", "hub.js", "signal.js", "identity.js"
]


def product(res=None):
    value = os.getenv("VISOR_PRODUCT_DIR")
    if not value:
        if res:
            layers = {}
            for color, path in vector():
                layers.setdefault(color, []).append(path)
            icon = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:height="108dp" android:width="108dp" android:viewportHeight="128" android:viewportWidth="128">\n'
            icon += '<path android:fillColor="#000000" android:pathData="M0 0h128v128H0z"/>\n'
            for color, paths in layers.items():
                icon += f'<path android:fillColor="{color}" android:pathData="{"".join(paths)}"/>\n'
            (res / "drawable/visor.xml").write_text(icon + '</vector>\n')
        return {"mark": "Humanless", "seed": 128, "points": base64.b64encode(sprite()).decode("ascii")}
    root = Path(value)
    data = json.loads((root / "product.json").read_text(encoding="utf-8"))
    if set(data) != {"mark", "hub", "handle", "version", "seed"}:
        raise ValueError("Unexpected product settings")
    for field in ("mark", "hub", "handle", "version"):
        if not re.fullmatch(r"[a-zA-Z0-9_. ]{1,32}", data[field]):
            raise ValueError("Invalid product metadata")
    if type(data["seed"]) is not int:
        raise ValueError("Expected integer seed")
    field = (root / "field.bin").read_bytes()
    if not 6 <= len(field) <= 128*128*6 or len(field) % 6 or max(field[::6]+field[1::6]) >= 128:
        raise ValueError("Invalid point field")
    data["points"] = base64.b64encode(field).decode("ascii")
    if res:
        icon = (root / "icon.png").read_bytes()
        if not icon.startswith(b"\x89PNG\r\n\x1a\n") or len(icon) > 400000:
            raise ValueError("Invalid icon")
        (res / "drawable/visor.xml").unlink()
        (res / "drawable/visor.png").write_bytes(icon)
    return data


def bundle(res=None):
    base = Path(__file__).parent
    html = (base / "assets/home.html").read_text(encoding="utf-8")
    html = html.replace("/*product-profile*/{}", json.dumps(product(res)))
    for filename in MODULES:
        marker = "/*inline:" + filename + "*/"
        source = (base / filename).read_text(encoding="utf-8")
        if html.count(marker) != 1 or "</script" in source.lower() or "</style" in source.lower():
            raise ValueError(filename)
        html = html.replace(marker, source)
    if len(html.encode("utf-8")) > 524288:
        raise ValueError("Home exceeds the native payload limit")
    return html


if __name__ == "__main__":
    Path(sys.argv[1]).write_text(bundle(Path(sys.argv[2]) if len(sys.argv)>2 else None), encoding="utf-8")

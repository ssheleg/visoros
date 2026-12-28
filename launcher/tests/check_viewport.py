"""Check an emulator UI dump against visible Android system surfaces."""
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def bounds(raw):
    coords = tuple(map(int, re.findall(r"-?\d+", raw)))
    if len(coords) != 4:
        raise ValueError("Unexpected frame")
    return coords


def check(layout, windows):
    root = ET.fromstring(layout.split("</hierarchy>")[0] + "</hierarchy>")
    nodes = root.findall(".//node[@package='org.visoros.home.lab'][@class='android.webkit.WebView']")
    if not nodes:
        raise ValueError("Launcher WebView unavailable")
    left, top, right, bottom = bounds(nodes[0].attrib["bounds"])
    if left >= right or top >= bottom:
        raise ValueError("Empty viewport")
    found = set()
    for name, rect in re.findall(
        r"InsetsSource id=\w+ type=(statusBars|navigationBars|ime|displayCutout) frame=(\S+)(?: visibleFrame=\S+)? visible=true",
        windows,
    ):
        x, y, x2, y2 = bounds(rect)
        if x >= x2 or y >= y2:
            continue
        if max(x, left) < min(x2, right) and max(y, top) < min(y2, bottom):
            raise ValueError(f"WebView overlaps {name} {rect}")
        found.add(name)
    if not {"statusBars", "navigationBars"} <= found:
        raise ValueError("Expected visible status and navigation bars")
    print("PASS", (left, top, right, bottom), sorted(found))


if __name__ == "__main__":
    check(*(Path(arg).read_text(encoding="utf-8") for arg in sys.argv[1:]))

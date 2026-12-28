"""Public front view. One row per scanline, grey 1..F and lime a..o."""
from pathlib import Path
from itertools import groupby

ROOT = Path(__file__).resolve().parents[1]
GRID = ROOT / 'assets/helmet.grid'


def points():
    rows = GRID.read_text(encoding="ascii").splitlines()
    if len(rows) != 112 or any(len(row) != 112 for row in rows):
        raise ValueError("Invalid helmet dimensions")
    for y, row in enumerate(rows):
        for x, token in enumerate(row):
            if token == '.':
                continue
            signal = token.islower()
            level = (('abcdefghijklmno' if signal else '123456789ABCDEF').index(token) + 1)
            role = 1
            if signal:
                role = 4 if 42 <= y <= 51 else 5 if y >= 95 else 3
            color = (182, 255, 46) if signal else (238, 242, 245)
            rgb = tuple(round(v * level / 15) for v in color)
            yield (x + 8, y + 8, *rgb, role)


def sprite():
    return b''.join(map(bytes, points()))


def vector():
    """Emit Android-compatible pixel runs for the launcher resource."""
    lines = []
    for y, group in groupby(points(), lambda p: p[1]):
        def paint(p):
            return '#B6FF2E' if p[5] > 1 and p[3] >= 100 else ('#EEF2F5' if p[3] > 124 else '#71787C' if p[3] > 55 else '#24282A')
        for color, pixels in groupby(group, paint):
            for _, run in groupby(enumerate(pixels), lambda z: z[1][0] - z[0]):
                xs = [p[0] for _, p in run]
                lines.append((color, f'M{xs[0]} {y}h{len(xs)}v1h-{len(xs)}z'))
    return lines


def mark(compact=False):
    """Trace horizontal pixels in alternate directions to keep SVG assets small."""
    matrix = [[0] * 128 for _ in range(128)]
    for x, y, _, green, _, kind in points():
        matrix[y][x] = green if kind == 1 else 260 + green
    rows = matrix[14:114]
    scan = []
    for i, row in enumerate(rows):
        line = row[30:98]
        scan.extend((line[::-1] if i % 2 else line) + [0])
    path = 'M30 14.5' + 'h68v1H30v1' * 50
    layers = [(1, '#45494A'), (175, '#EEF2F5'), (360, '#B6FF2E')]
    if not compact:
        layers = [(1, '#292C2E'), (64, '#74787A'), (147, '#EEF2F5'), (360, '#B6FF2E')]
    result = f'<rect width="128" height="128"/><defs><path id="p" d="{path}"/></defs>'
    for cut, color in layers:
        lengths = [str(sum(1 for _ in group)) for _, group in groupby(scan, key=lambda x: x >= cut)]
        dashes = '0 ' + ' '.join(lengths)
        result += f'<use href="#p" fill="none" stroke="{color}" stroke-dasharray="{dashes}"/>'
    return result


def write_assets():
    svg = '<svg xmlns="http://www.w3.org/2000/svg"'
    icon = svg + ' viewBox="0 0 128 128"><title>Visor helmet</title>' + mark(True) + '</svg>\n'
    banner = svg + ''' width="1200" height="360" viewBox="0 0 1200 360">
<title>VisorOS Mobile</title>
<desc>Android launcher, home server companion and hardware toolkit</desc>
<style>@media(prefers-reduced-motion:no-preference){#head{animation:b 6s ease-in-out infinite} @keyframes b{50%{opacity:.68}} #line{animation:s 6s infinite} @keyframes s{0%,30%{opacity:0}31%{opacity:.7}40%,100%{opacity:0;transform:translateY(245px)}}}</style>
<rect width="1200" height="360" fill="#030906"/>
<rect width="351" height="360"/>
<g id="head" transform="translate(16 20) scale(2.5)">''' + mark() + '''</g>
<path id="line" stroke="#b6ff2e" opacity="0" d="M75 58H274"/>
<path stroke="#295039" fill="none" d="M350 0V360M393 66H1100l24 24h76M393 290H1100l24 -24h76"/>
<path stroke="#b6ff2e" stroke-width="4" d="M393 66h61m585 224h61"/>
<g font-family="monospace" font-size="24" fill="#9dcfb0">
<text x="395" y="46">VISOR / HOME</text>
<text x="395" y="162" fill="#eef2f5" font-size="87" font-weight="700">VisorOS <tspan fill="#78ff98">Mobile</tspan></text>
<text x="397" y="215" fill="#fff" font-size="31">Build your own Android desktop.</text>
<text x="397" y="264">Live sensors · Agent tools · Home server</text>
<text x="397" y="333" fill="#b6ff2e">HELMET / SIGNAL</text></g></svg>
'''
    for name, value in [('logo', icon), ('banner', banner)]:
        (ROOT / 'assets' / f'visoros-{name}.svg').write_text(value, encoding='utf-8')


if __name__ == '__main__':
    write_assets()

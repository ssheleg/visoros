"""Bundle only trusted application resources into the local Home document."""
from pathlib import Path
import sys

def bundle():
    base = Path(__file__).parent
    html = (base / 'assets/home.html').read_text(encoding="utf-8")
    for filename in ['kit/tokens.css', 'console.css', 'matrix.css', 'assistant.js', 'forecast.js', 'navigation.js', 'instruments.js', 'telemetry.js', 'panels.js', 'hud.js']:
        marker = '/*inline:' + filename + '*/'
        source = (base / filename).read_text(encoding="utf-8")
        if html.count(marker) != 1 or '</script' in source.lower() or '</style' in source.lower():
            raise ValueError(filename)
        html = html.replace(marker, source)
    return html

if __name__ == "__main__":
    Path(sys.argv[1]).write_text(bundle(), encoding="utf-8")

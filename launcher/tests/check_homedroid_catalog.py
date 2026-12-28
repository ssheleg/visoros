"""Offline cross-check against the selected release's app/src/main/assets/apps.json."""
import json
from pathlib import Path
import re
import sys

source = (Path(__file__).parents[1] / 'server.js').read_text(encoding="utf-8")
rows = json.loads(source.split('const hdModules = ',1)[1].split(';',1)[0])
local = {r[0]:r for r in rows}
assert len(rows) == len(local)
for name in ['files','caddy','llama']:
    del local[name]
upstream = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
assert set(local)=={r['id'] for r in upstream}
for item in upstream:
    name = item['id']
    amount,unit = re.search(r'([0-9.]+) (MB|GB)',item['size']).groups()
    assert local[name][2] == round(float(amount)*(1000 if unit=='GB' else 1)), name
    assert bool(local[name][3]) == ('arm' not in item.get('arches',['arm'])), name
print('PASS',len(local),'module IDs, package sizes and ARM architecture rules')

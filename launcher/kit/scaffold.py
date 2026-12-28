"""Render a bounded, inert widget description as an offline instrument panel."""
import argparse
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent


def require(condition, message):
    if not condition:
        raise ValueError(message)


def text(value, limit=48):
    require(isinstance(value, str) and value.strip() and len(value.encode("utf-16-le")) <= 2 * limit,
            "Invalid title, unit or label")
    value.encode("utf-8")


def number(value):
    require(type(value) in (int, float) and abs(value) <= 10**12 and math.isfinite(value),
            "Expected a finite number within range")


def validate(data):
    require(isinstance(data, dict) and set(data) == {"title", "widgets"}, "Expected title and widgets")
    text(data["title"])
    items = data["widgets"]
    require(isinstance(items, list) and 1 <= len(items) <= 12, "Expected 1 to 12 widgets")
    fields = {"title", "unit", "values", "labels", "kind", "max", "low"}
    for item in items:
        require(isinstance(item, dict) and not set(item) - fields, "Unknown widget field")
        kind = item.get("kind")
        require(kind in ("trend", "bars", "ring", "gauge"), "Unsupported chart")
        text(item.get("title"))
        if "unit" in item:
            text(item["unit"], 10)
        values = item.get("values")
        minimum, maximum = {"trend": (2, 48), "bars": (1, 8), "ring": (2, 6)}.get(kind, (1, 1))
        require(isinstance(values, list) and minimum <= len(values) <= maximum, "Bad sample count")
        for value in values:
            number(value)
            require(kind == "trend" or value >= 0, "Negative values require a trend")
        if "labels" in item:
            labels = item["labels"]
            require(isinstance(labels, list) and len(labels) == len(values), "One label per value")
            for label in labels:
                text(label, 22)
        if "low" in item:
            low = item["low"]
            require(kind == "trend" and isinstance(low, list) and len(low) == len(values),
                    "Expected one lower bound per trend sample")
            for lower, upper in zip(low, values):
                number(lower)
                require(lower <= upper, "Inverted bounds")
        if kind == "ring":
            require("max" not in item and sum(values) > 0, "Ring expects a positive total and no max")
        if "max" in item or kind == "gauge":
            limit = item.get("max", 100)
            number(limit)
            require(limit > 0 and max(values) <= limit, "Invalid max")


STYLE = """
*{box-sizing:border-box}
body{margin:0;color:var(--ice);background:var(--bg);font:14px/1.45 var(--mono);
background-image:linear-gradient(90deg,#78ff9807 1px,transparent 1px),linear-gradient(#78ff9807 1px,transparent 1px);background-size:32px 32px}
main{width:min(920px,94%);margin:7vh auto}
header,footer,.index{color:var(--mint);letter-spacing:.13em;font-size:11px;text-transform:uppercase}
header,footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 0}
header{border-top:2px solid currentColor}
header span{color:var(--alert)}
h1{font-size:clamp(32px,6vw,64px);letter-spacing:-.07em;margin:24px 0;line-height:1.04}
h1:before{content:"> ";color:var(--mint)}
h1:after{content:"_";color:var(--mint)}
#grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
article{background:var(--panel);border:1px solid var(--line);padding:clamp(14px,3vw,24px);position:relative}
article:before{content:"";position:absolute;top:-1px;left:-1px;border:solid var(--mint);border-width:2px 0 0 2px;width:10px;height:10px}
h1,h2,li{overflow-wrap:anywhere}
h2{font-size:19px;margin:6px 0 18px;font-weight:500;letter-spacing:-.03em}
figure.ring{display:flex;flex-wrap:wrap;gap:14px}
figure.ring svg{margin:0}figure.ring ul{margin:0;font-size:12px}
figure.ring li::before{content:"■ ";color:var(--ink)}
.latest{color:var(--mint);font-size:21px;letter-spacing:-.04em}
figure{margin:4px 0 18px;min-height:108px;display:grid;align-items:center}
svg{max-width:100%;margin:auto}
details,footer{color:var(--muted);border-top:1px dashed var(--line)}
summary{cursor:pointer;min-height:44px;padding-top:13px;font-size:13px}
summary:hover,summary:focus-visible{color:var(--mint)}
ul{padding:0;list-style:none}li{padding:5px 0;white-space:pre-wrap}
@media(max-width:650px){main{margin:18px auto}#grid{grid-template-columns:minmax(0,1fr)}}
"""

APP = """
const data = JSON.parse(document.getElementById('payload').textContent);
function add(parent,tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
document.title=data.title;
document.querySelector('h1').textContent=data.title;
const grid=document.getElementById('grid');
data.widgets.forEach((widget,index)=>{
  const panel=add(grid,'article');
  add(panel,'div',String(index+1).padStart(2,'0')+' / '+widget.kind,'index');
  add(panel,'h2',widget.title);
  const figure=add(panel,'figure',undefined,widget.kind);
  const graph=instrumentChart(widget);
  figure.append(graph);
  if(widget.kind==='trend'){
    const i=widget.values.length-1;
    const value=(widget.low?widget.low[i]+' .. ':'')+widget.values[i]+(widget.unit||'');
    add(figure,'div',value,'latest');
  }
  if(widget.kind==='ring'){
    const list=add(figure,'ul');
    const ink=['var(--mint)','#68caff','#ffcd73','#e5a0ff','#91f6e1','#ff947e'];
    widget.values.forEach((v,i)=>{
      const label=widget.labels ? widget.labels[i] : '#'+(i+1);
      const item=add(list,'li',label+'  '+v+(widget.unit||''));
      item.style.setProperty('--ink',ink[i]);
    });
  }
  const details=add(panel,'details');
  add(details,'summary','Inspect values ['+widget.values.length+']');
  const list=add(details,'ul');
  widget.values.forEach((value,i)=>{
    const label=widget.labels ? widget.labels[i] : '#'+(i+1);
    const low=widget.low ? widget.low[i]+' .. ' : '';
    add(list,'li',label+'   '+low+value+' '+(widget.unit||''));
  });
});
"""


def render(data):
    validate(data)
    payload = json.dumps(data, ensure_ascii=True, allow_nan=False).replace("<", "\\u003c")
    tokens = (HERE / "tokens.css").read_text(encoding="utf-8")
    charts = (HERE.parent / "instruments.js").read_text(encoding="utf-8")
    require("</script" not in charts.lower() and "</style" not in tokens.lower(), "Unsafe local resource")
    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Visor Instruments</title><style>{tokens}{STYLE}</style>
<main><header>VISOR / INSTRUMENTS<span>OFFLINE PREVIEW</span></header>
<h1></h1><section id="grid"></section>
<footer>LOCAL DATA <span>VISOR HOME / KIT 01</span></footer></main>
<script type="application/json" id="payload">{payload}</script>
<script>const tr = label => label;
{charts}
</script><script>{APP}</script></html>"""


def unique(pairs):
    require(len(pairs) == len(dict(pairs)), "Repeated field")
    return dict(pairs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        require(args.output.suffix == ".html", "Choose a new .html file")
        with args.input.open("rb") as stream:
            raw = stream.read(65537)
        require(len(raw) <= 65536, "Use at most 64 KiB")
        document = render(json.loads(raw.decode("utf-8"), object_pairs_hook=unique))
        with args.output.open("x", encoding="utf-8") as stream:
            stream.write(document)
    except (OSError, ValueError, RecursionError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()

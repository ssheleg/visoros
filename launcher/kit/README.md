# Visor Home instrument kit

Build a standalone HTML panel from a JSON file. The included [Station 07 fixture](example.json) is synthetic. Expand **Inspect values** on any instrument to read the underlying series.

Run from the repository root with Python 3.9 or later.

    python3 -B launcher/kit/scaffold.py launcher/kit/example.json station.html
    python3 -B -m unittest discover -s launcher/tests -p test_scaffold.py

Open station.html locally. Choose a fresh output name each time. Copy the JSON, edit its title and values, then regenerate. The HTML embeds the local [palette](tokens.css), [SVG renderer](../instruments.js) and input values. To install, use Add widget, then Panel from file, select the JSON and confirm. Use the same panel title and item order to update values while keeping placement and custom titles. New indexes append widgets. Omitted indexes are retained. The static values travel with workspace exports. Project snapshots and the device workspace have separate import formats.

## Instrument recipe

Use a title of 1 to 48 characters and a widgets array of 1 to 12 items. Each item requires kind, title and values. Optional labels contain one string per value, each up to 22 characters. Optional unit contains up to 10 characters. Use ordinary numbers within ±10¹². The CLI accepts UTF-8 JSON up to 64 KiB.

| Kind | Samples | Use |
| --- | --- | --- |
| trend | 2 to 48 | Ordered observations. Optional low supplies the lower bound at every point. |
| bars | 1 to 8 | Nonnegative counts by category. |
| ring | 2 to 6 | Nonnegative parts of a positive total. The center shows the sum. |
| gauge | 1 | A nonnegative reading against max, which defaults to 100. |

A positive max may specify a scale ceiling on trends, bars and gauges. Keep it at least as large as the greatest sample. The examples below use the same schema as [validate](scaffold.py).

```json
{
  "title": "Field station",
  "widgets": [
    {"kind": "trend", "title": "Pressure", "unit": "hPa", "values": [1013, 1015, 1012]},
    {"kind": "gauge", "title": "Charge", "unit": "%", "values": [68], "max": 100}
  ]
}
```

[KitTest](../tests/test_scaffold.py) checks asset identity, deterministic output, escaped closing tags and rejected inputs. [Author instructions](AGENTS.md) cover changes to the visual system.

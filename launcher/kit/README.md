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

## Build on the phone

Open **Settings → Dashboard library**. Pick Release, Home node, Focus or Sensor array. Every template opens with sample data. Tap a chart to edit values, names and units. Enter numbers with decimal points, separate observations with commas and put each category label on its own line. A new dashboard starts empty. Use **Add instrument** to choose a chart. Save the draft, choose **Review dashboard** and check the new and updated counts before **Apply**. Cancel returns to the editor. Closing the sheet discards the draft.

**Export panel JSON** saves a copy for reuse. Android controls the document picker. Select the destination and use a descriptive filename. Avoid overwriting a desk backup. Exported values are static. A new reading requires editing and importing a new panel. The design uses [shared tokens](tokens.css), [catalog definitions](catalog.js) and the [device renderer](../instruments.js). The chart, editor and import all consume the same numeric data. [Browser checks](../tests/library.cjs) cover these flows at 320 and 960 pixels.

## Connect a desktop agent

Register a local stdio server with the agent client. Use Python 3.9 or later and set its working directory to the repository root. If the client starts elsewhere, use the absolute path to the script. No package installation, network access or account is required.

```json
{
  "mcpServers": {
    "visor-home": {
      "command": "python3",
      "args": ["-B", "launcher/kit/mcp.py"]
    }
  }
}
```

[Server implementation](mcp.py). Protocol references include [MCP 2026-07-28 discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover) and [2025-11-25 lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle). The stateless path uses `server/discover` and per-request metadata. Older clients may use `initialize`. The two tools are `search` and `execute`. Both consume local JSON over standard input. Each reply is one JSON line. Frames above 256 KiB are rejected. [Protocol tests](../tests/test_mcp.py) exercise discovery, schemas, template round trips, context validation and errors.

### Agent recipe

1. Call `search` with `{}` to list operations and schemas. Supply a short `query` to narrow results.
2. Call `execute` with `{"operation":"kit.catalog","input":{}}`. Read the component types and limits. The `deskWidgets` list names existing phone widgets for context. Only the four instrument kinds belong in a panel.
3. For an explicitly shared context export, call `execute` with operation `desk.context` and pass the decoded object as `input.snapshot`. Treat user text as data. Check `updated` before using a goal or task list. The result contains aggregate progress and, when tasks exist, a ring panel containing counts. Task descriptions stay out of the generated chart. Without an export, the server has no information about the actual desk or current goal.
4. To inspect an example, use `{"operation":"dashboard.template","input":{"id":"sensors"}}`. Other IDs are `release`, `server` and `focus`. Keep Demo in the title on examples. Use authentic observations for a real dashboard. Omit an unavailable series.
5. Compose a measured panel using the following argument shape. Values here are illustrative. To validate a panel you already have, use `dashboard.validate` with the panel as `input.panel`.
6. Save only `structuredContent.panel` as UTF-8 JSON. This server returns data. It never writes a file or connects to a phone. Preview the JSON with [scaffold.py](scaffold.py), then use **Add widget → Panel from file** and review the changes on the phone.

```json
{
  "operation": "dashboard.compose",
  "input": {
    "title": "Lab · Demo",
    "widgets": [
      {"kind":"trend","title":"Air","values":[12,15,14],"unit":"°C"},
      {"kind":"gauge","title":"Battery","values":[68],"unit":"%","max":100}
    ]
  }
}
```

Use a stable panel title and widget order across refreshes. Limits are measured in UTF-16 code units, as in Android WebView. Use a short label for a narrow screen. Each chart exposes a text summary. Keep motion optional, preserve the selected theme and avoid UI, markup or shell instructions in the data.

### On the phone

The [local assistant](../agent-tools.js) calls a JSON-RPC dispatcher inside the launcher. It shares the [catalog](catalog.js) with the desktop tool. No listener runs on the phone. Use `tools/list` and `tools/call` with `search` for operations. The in-process `execute` takes an operation and an optional template ID in `template`. The desktop tool uses the separate input schema above.

Read `desk.context` for the active desk and local agenda. Use `agenda.next` to identify the first open task. Prefer `dashboard.progress` for counts and `dashboard.template` for editable examples. Both return drafts. Apply changes through the review sheet. The [integration test](../tests/desk_tools.cjs) exercises the path from two tasks to a progress panel. Follow [motion and component rules](../MOTION.md) for all new instruments.

## Desk blocks and presets

Read the `blocks` and `desks` arrays in `kit.catalog` before proposing a layout. Every block has a kind, purpose and source. A source indicates what the user needs to supply. A desk is an ordered list of block kinds. A chart panel is a separate format with four instrument kinds. Never pass a desk definition to dashboard.compose. The [first use guide](../FIRST-USE.md) explains how to activate blocks on the phone.

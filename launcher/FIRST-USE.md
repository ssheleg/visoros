# A personal desk on day one

Try [Visor Home](README.md) without a sign-in. On Home choose **Set up my desk**. Dismiss the strip if you prefer the original layout. Open **Settings → Personalize** to return. You can use the launcher without running an assistant command or selecting a model.

| Start with | First useful action | Coverage |
| --- | --- | --- |
| Day plan | Open Today and save one task. Start a focus session. | [Live cards](tests/welcome.cjs) and [timer](tests/focus060.cjs) |
| Project desk | Choose a connected project during review. Otherwise tap Project to open a file or try View example. | [Project selection](tests/personal.cjs) and [file import](tests/home.cjs) |
| Device lab | Check System and Gadgets. Open Home server to estimate a local plan. | [Readings](tests/telemetry.cjs), [devices](tests/gadgets.cjs), [server](tests/server.cjs) |
| Field notes | Choose a city, tap the note to write and use the counter to track a habit. | [Weather](tests/forecast.cjs), [notes and counters](tests/home.cjs) |

## Personalize without losing a desk

Pick a name and a color. The color applies to every desk. Tap blocks to include or remove them. Review the selection and optionally choose **Use as start desk** before creating it. Back retains edits and closing the review discards them. The [builder](welcome.js) appends a page and refuses to overwrite a newer layout. Up to 12 desks fit, each with up to 24 widgets.

Tap the active tab to rename it or change the start desk. **Resume last desk** removes the pin. The start choice applies to a fresh launch and the Android Home intent. Tap the pencil to resize, reorder, move or remove individual widgets. Use **Settings → Personalize** for the quick launch bar and logo. The [personalization test](tests/personal.cjs) checks renaming, pinning and storage failure.

## Find the assistant

**Ask Visor** and **Settings → Local assistant** always open the built-in command screen. The **visor>** prompt and Assistant widget use the selected runtime. A separately configured Android app opens on its own. The local assistant cannot read its replies. Tap an example to edit it, then choose Run. Try `I need to review the release`, save the task and ask `What's next?`. Ask `What's on this desk?` to list the blocks. See [assistant checks](tests/assistant060.cjs) and [runtime checks](tests/runtime.cjs).

The agenda and focus session are shared across desks on this installation. Today shows live task counts. The progress dashboard is a snapshot. Routine log shows up to 12 recent local outcomes, with the newest on the right. Tap for [schedules and activity](AUTOMATIONS.md). The [timer](focus.js) saves a deadline and recalculates on return. It does not schedule an Android alarm.

## Build a block

Use **+** and search by purpose or source. **Build a custom chart** opens the [dashboard library](kit/README.md). Select a template or create a blank dashboard. Keep sample data labeled Demo. Android handles app pins and widget permission. Project data comes from selected files. A chat draft stays in the client until sent.

For new components, register the kind, purpose and source in [the catalog](kit/catalog.js), use the same kind for validation and rendering in [Home](assets/home.html), then document the activation, empty state and offline behavior. Follow the [motion contract](MOTION.md). [First-use tests](tests/welcome.cjs) compare the catalog with the renderer. The [desktop MCP server](kit/mcp.py) exposes the same blocks and presets. It has no write channel to the phone.

## Find a block or ask for one

**Set up my desk → Setup checklist** links the active desk, colors, assistant, model and project sources. **My rhythm** groups world clocks, a countdown, a weekly habit and focus. Repeated copies of each time or habit block share a setting on this installation. The plus button opens the block catalog. Filter by purpose, search for a word or save a favorite with the star. The sample line illustrates a layout. Open a block to see your own data.

Use **Settings → Preview colors** to preview a palette. Applying it affects every desk. New installations start in Matrix green. A saved palette stays in place. Try the assistant commands `Set color amber`, `Add world clocks`, `Build my rhythm`, `Models` and `CEO`. The [runtime guide](RUNTIME.md) distinguishes built-in controls, connected models and external clients. The CEO action opens project sources and, when configured, chat drafts. Sending takes place in the messaging client.

See [palette tests](tests/prism.cjs), [time and habit tests](tests/extra.cjs), [setup and model tests](tests/matrix.cjs), and [block definitions](kit/catalog.js).

# Launcher signals and motion

The [header beacon](beacon.js) sits between the brand and edit controls. Its idle readout gives the current desk number and total. Each bar maps to a desk. The highlighted bar tracks the selected desk, including when the tab strip is scrolled. Editing replaces the number with Edit. On narrow screens the theme name yields its space to Done.

## Component contract

Use the shared [theme tokens](kit/tokens.css) and [motion rules](motion.css). Preserve one primary action, readable units and an accessible name on each control.

| Target | Feedback | Constraint |
| --- | --- | --- |
| Desk tabs, tiles and dock | A short underline sweep, corner expansion or icon movement | Keep hit areas fixed. Use the actual selection for persistent emphasis. |
| Charts, power and storage | Instrument frame lights once on render. Meters briefly brighten. | No interpolation of readings, bar lengths or time series. |
| Sheets and forms | Small entrance, visible focus, pressed and selected states | A moving line marks activity without estimating time remaining. |
| Console and notices | First row highlight and a status edge | Alerts keep their existing text. The beacon never copies it. |
| Helmet | The [signal renderer](signal.js) receives the same state as the header | Never use decorative animation as evidence of connectivity or hardware health. |

## Emit only observed events

From a trusted launcher module, use a fixed topic and a state. For example, [forecast.js](forecast.js) starts a weather request with `window.visorBeacon?.emit("busy", "Weather")`. When the request settles, emit `ok` or `warn` for that same topic. A successful local save means that storage accepted the data. It says nothing about a remote service.

The latest event replaces the previous one. The busy cue returns to idle after 12 seconds, success after 1.9 seconds and warnings after 3.6 seconds. Expiry removes the cue only. It never completes, cancels or retries a task. Render durable task status in its own card. The caller can clear a cue using `emit("idle")`.

Use the fixed topics in the captions map. Unknown topics fall back to a generic label. The document event `visor:beacon` exposes only `detail.state`. Pass no user text, account, endpoint, command or project identifier. The light accepts no HTML, callbacks or external actions. It does not record history.

## Direction and timing

The selected desk exposes `aria-current="page"`. The active tab sweeps toward the new desk and its rail segment expands once. Use the existing instrument tile for charts. Only the frame changes for 410 ms. Keep data paths stable during taps and keyboard focus. The command field moves its focus marker from the baseline to the text edge once. No command content enters the beacon.

The [helmet](signal.js) starts a new blade scan when work begins. A successful result sends a single pale trace upward over 480 ms, with bright eyes. A warning sends a pink trace down to the chin. These cues use the existing material masks and event clock. They carry no percentage. Keep the text and status shape available even when motion stops.

The [beacon](beacon.js) samples [battery state](telemetry.js) at launch and when the page becomes visible. At 15% or below on battery, reserve mode suppresses CSS motion and renders the helmet as a still. Missing readings leave the preference unchanged. A hidden home pauses the idle helmet. [Motion tests](tests/motion060.cjs) cover desk direction, traces, command focus and the reserve threshold.

## Verify

Run `bash launcher/tests/run.sh` from the repository root with the documented [browser prerequisites](README.md). [beacon.cjs](tests/beacon.cjs) verifies desk position, invalid inputs, topic privacy, timers, header geometry at 320, 360 and 412 pixels and both motion preferences. The [theme](matrix.css) disables CSS animations and transitions when the user stops motion or the operating system requests reduced motion. All stable state markers remain visible.

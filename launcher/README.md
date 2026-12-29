# Visor Home 0.7.0 | Two editions, one workspace

English is the default. Change it in **Settings → Language**. The choice stays on this device and does not travel with desk exports. [Launcher guide](../LAUNCHER.md) covers setup, project panels, local commands and transfers.

This directory contains a lab Android app and a self-contained browser preview with optional weather requests. The system edition below is a target contract. This package contains no handset image or device installer. See [scenarios](../docs/ux/scenarios.md) for user flows.

See [first use and personalization](FIRST-USE.md) for the desk builder, local agent and controls.

## Build with the assistant

The [agenda](AUTOMATIONS.md) connects goals, tasks and reminders to the active desk. [Dashboard components and MCP](kit/README.md) share a catalog with the phone. Follow the [motion contract](MOTION.md) to add status cues. The [hardware profile](HARDWARE.md) describes the startup sequence and optional artwork.

## What to run

Build the preview with the first command below, then open the resulting HTML. [assets/home.html](assets/home.html) is a source template, and [pack.py](pack.py) includes the trusted modules and styles. A modern WebView with local storage, optional chaining and Element.replaceChildren is required on Android. The Android package opens from the app list. Try the drawer, shortcuts and document picker before choosing it in system home settings. The previous home stays installed. Use Android's default app settings to switch back. Manufacturer restrictions may remove the choice.

For an offline lab build use JDK 21, the Android SDK platform 36, Build Tools 36.0.0, Python 3.9+, Bash and zip. Set ANDROID_HOME and put the JDK on PATH. The build refuses an existing output.

    python3 -B launcher/pack.py "$HOME/Visor-Home-test.html"
    bash launcher/build.sh "$HOME/Visor-Home-test.apk"
    bash launcher/tests/run.sh

The browser test needs Playwright and WebKit. WEBKIT_BIN selects an installed WebKit executable. SHOT optionally names a PNG. Python tests cover the adapter and the [instrument kit](kit/README.md). The browser test exercises real local files and a simulated Android interface. Package verification is separate from tests on a real phone.

[SignLab.java](SignLab.java) uses a new ephemeral test identity every build. Retain the exact APK. A rebuild cannot update the previous install. Export layouts and retain source files first. Removing the app destroys its private data. A stable release identity and tested update path are required before distribution.

## Host contract and delivery status

| Capability | Offline preview | Android Home | System edition target |
| --- | --- | --- | --- |
| Pages, built-in cards, themes, files | HTML | Same bundled HTML | Native renderer reading version 1 |
| Launch apps | Unavailable | Visible exported launcher activities only | Service registry, if present |
| Default home | Unavailable | User opens system settings | Compositor starts shell after health check |
| Project refresh | Reselect JSON | Reread one selected document | Broker reads one approved source |
| Device controls | Unavailable | No privileged operations | Per-service, per-device permission |
| Live project subscription | Pending | Pending | Pending |

1. Keep the workspace independent of hardware and OS permissions. [home.html](assets/home.html) implements layout, project, widget validation and editing. [Home.java](src/Home.java) supplies apps, launch, chooseHome, pick, exportLayout, keep, forget and refresh. [AndroidManifest.xml](AndroidManifest.xml) declares HOME and LAUNCHER with INTERNET, ACCESS_COARSE_LOCATION and BIND_APPWIDGET. The location grant and the system widget flow are separate. See [the design](SPEC.md) and [reference study](RESEARCH.md). The app serves a bundled document, disables WebView network and file access, and validates every launch against the current app list.
2. In the system edition, start with a board profile specifying display, input, storage, power, radio and recovery support. Each service advertises availability, required grant and version. Compute effective capabilities as the intersection of verified host features, policy and current user grants. Recheck at use and on resume. A missing service disables only its action. A layout never grants access.
3. Build the system renderer above the compositor and input service. Share the JSON schema and conformance fixtures with Android. Do not depend on Android packages, Java or a browser in the system edition. On unsupported devices keep Home usable as an app. Never convert a user layout into an OS update.
4. Qualify separately by board revision. Require reproducible boot, display and touch, persistent storage, charging and thermal controls, suspend and resume, verified recovery and a tested update rollback. Emulator boot does not meet these device gates. Track calling, audio, sensors, camera and connectivity before daily use.

## Layout and widgets

Version 1 has tone (forest, dawn, plum, amber, ice or rose), active (zero-based page) and 1 to 12 pages. Each page has a unique name up to 22 characters and up to 24 ordered widgets. Each widget has type, title (48), wide and color (dark, mint or light). The editor validates input, supports move and resize, and confirms destructive actions. Local storage uses visor1. Clearing storage or changing browser origin can lose local changes. Personal notes are plain text. Protect exported files.

| Type | Payload | Behavior |
| --- | --- | --- |
| clocks | Shared city preferences | Compare up to three time zones |
| habit | Shared weekly log | Mark a day or undo it |
| countdown | Shared calendar date | Count down to a target |
| today, routines, focus | Local agenda or timer | Open tasks, rules or timer |
| server | Local module plan | [HomeDroid status, clock and resource planning](HOMEDROID.md) |
| note | value, up to 600 characters | Edit on tap |
| count | finite value, magnitude up to 10^12 | Adjust locally by one or edit |
| pin | app component | Resolve on tap, show unavailable on failure |
| chart | key | Show one metric, date and source |
| board | keys, up to three distinct IDs in order | Show first on narrow card, tap for full snapshot |

Export excludes project bindings, fetched project data, weather and file access. Static instrument values are part of the layout. Titles, metric IDs, notes, counts and app identifiers can still be personal. Import confirms replacement, strips bindings and keeps the device's existing sources separate. Selecting a source again is explicit. Only the initial starter card can attach to the first imported snapshot. Missing metrics display as unavailable. Disconnect removes that source's cached values and releases its saved document grant when unused.

## Project adapter

Use UTF-8 JSON up to 512 KiB. Choose Projects, select the file, then add a metric or edit a project card. Up to 12 sources are supported. Each has a stable id (64 characters), name (48), ISO timestamp with time zone and 1 to 32 numeric metrics with distinct IDs (40), labels (48) and optional units (12). Values must be finite with magnitude at most 10^12. Use a new timestamp for every export. Do not reuse source IDs for unrelated projects.

```json
{
  "schema": "visor.project/1",
  "id": "orchard",
  "name": "Orchard",
  "updated": "2026-01-15T10:00:00Z",
  "metrics": [
    {"id": "built", "label": "Builds", "value": 21},
    {"id": "coverage", "label": "Coverage", "value": 93.5, "unit": "%"}
  ]
}
```

[summary.py](summary.py) takes a complete single-project response on standard input and emits aggregate counts. Input requires tasks with unique id and status and a null nextCursor. Optional project_id fields must match the chosen ID. Use a producer that verifies scope before dropping private metadata. Empty or incomplete lists fail closed. No task text or credentials belong in the output.

    python3 launcher/summary.py orchard Orchard 2026-01-15T10:00:00Z < rows.json > orchard.json

The Android picker requests read access to a single document. If persistent access is refused, reselect it. A refresh checks source identity and timestamp. Explicit replacement of an existing source asks for confirmation. Bad data leaves the last snapshot untouched. A timestamp is an observation time, not evidence of live sync.

## New cards and controls

The green terminal theme is the default. Choose the original cyan or ultraviolet preset in Settings. Stop animations there or use reduced motion in the operating system. Tap the command prompt to issue local instructions. Select the prompt icon to name the helper or preview a template. Swipe between pages or use the arrow keys. Swipe up to see the rest of each page.

- system displays local measurements. See [Telemetry.java](src/Telemetry.java) and [telemetry.js](telemetry.js).
- agent opens the [local command palette](assistant.js). Commands run without cloud inference.
- weather opens [city or one-time coarse location](src/Forecast.java). [forecast.js](forecast.js) renders the map and high and low temperatures.
- inbox selects one of three independent [native widget slots](src/Inbox.java).
- instrument embeds [validated static chart data](panels.js) from the [agent kit](kit/AGENTS.md). Use the same JSON for phone import and preview.
- board can switch between numbers, bars with compatible units and a ring for status counts.

## Hardware edition

See [the device profile and integration notes](HARDWARE.md). Settings expose the device mark, boot sequence, local event console, app drawer, quick actions, runtime and gadget filters. [Runtime profiles](RUNTIME.md) are app associations. [Station kit](kit/README.md) includes the chart definitions and a preview generator.

## Next delivery gates

1. Test on a real handset with an up-to-date WebView. Check cold start, rotation, touch targets, system back, home selection and reversal, drawer, removed apps, picker cancellation, grant revocation, offline restart, large fonts and layout recovery. Verify exported data before making Home the default.
2. Introduce live read access through a separate scoped adapter. Pair one project with explicit consent. Keep credentials outside widget data. Require a revocable read grant, revision, observation time, bounded retry, visible stale state and per-project cache purge on revocation. Test two isolated projects and revoked sessions. No silent network fallback or write actions.
3. Extend the declarative chart importer with threshold rules and interactive editing of historical samples. Keep imported content inert. Require schema migration, size limits, offline placeholders and tests on both hosts for every new type.
4. Implement a native shell on a virtual board. Round-trip identical fixture layouts across both hosts. Accept the handset edition only after the hardware and recovery matrix above passes independently.

## Android viewport check

On an isolated Android 16 emulator with the launcher visible, save the output of `adb exec-out uiautomator dump /dev/tty` to layout.xml and `adb shell dumpsys window displays` to windows.txt. Target only the test emulator with the adb serial option. Run `python3 -B launcher/tests/check_viewport.py layout.xml windows.txt` before and after focusing the drawer search field. Keep the captures private. The check requires visible status and navigation bars. [Home.java](src/Home.java) applies the combined insets to the parent so that the document viewport stays inside both bars and above the keyboard.

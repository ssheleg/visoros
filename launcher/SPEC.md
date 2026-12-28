# Visor Home 0.3 | Workspace and system design

The product starts as a configurable home on Android. A supported system build will eventually load the same desks and visual conventions at boot. There is one layout contract. The OS, service identities, device drivers and access grants are separate. An installation cannot promote itself into firmware.

## Experience

The first page answers what is happening now. The clock uses local time, the orbit uses seconds, weather uses an explicit request and a timestamp, project data uses observations, and device bars use host measurements. Glyph rain and the sweep are decoration only. Green Matrix, cyan Visor and ultraviolet are presentation choices. Nothing about authority changes with the theme. See [the HUD](hud.js), [motion and layout](matrix.css), [core tests](tests/home.cjs) and [gesture checks](tests/console.cjs).

A tap on the active tab edits its name. A swipe or keyboard arrow changes page. An independent scroll position is retained for each named page during the current session. Each page can contain short and full-width cards. By default the configurable dock has project sources, a local prompt, add, setup and apps. Use edit to resize, recolor, move or remove. A person can create desks without a network or an account.

| Desk | Initial surface | Interaction | Failure state |
| --- | --- | --- | --- |
| Home | Clock, weather, project, device, note, counter | Select city, read a project file, inspect measurements | Date or explicit missing source |
| Agent | Local prompt and setup | Name the helper, preview an action and confirm | Unsupported requests leave the layout untouched |
| Project hub | Local snapshots and CEO destination | Prepare status request, task or question | No automatic delivery or automatic project subscription |
| Gadgets | USB host peripherals and audio outputs | Choose visible categories, open system settings | An absent API is distinct from an empty list |
| TG 1, TG 2, TG 3 | One slot on each page | Tap to bind, configure and view a native chat widget | Client missing, user cancelled, provider removed |
| Custom | Empty or imported panel | Add, reorder and move cards | Unsupported data rejected before replacement |

## Agent setup and responsibilities

1. Open the prompt or the setup button. Local commands use [assistant.js](assistant.js). Set a short name and select mobile, project, three messenger slots, or name only. The messenger preset adds missing slots. Existing named desks are protected. The user can cancel the preview. No secret or language model is required.
2. Parse a bounded request into one of the known actions. For example, «Создай стол Релиз», «Добавь заметку Проверить сборку», «Сводка» or «Погода». Show the intended change. Revalidate against a snapshot immediately before applying. Commit locally and report a storage failure. No shell, script or arbitrary endpoint is accepted. [Assistant tests](tests/assistant.cjs) cover ambiguous requests, stale state, previews and inert text.
3. Data is intentionally compartmentalized. The helper can query attached project metrics. A chat command opens a slot. It does not read messages. The name is device-local. The UI keeps no command history.
4. Future model mode needs explicit pairing with a private broker. Pick per-project read scopes, preview exactly the fields to share, assign an expiry, require structured action plans and validate them locally. Each mutation receives a single-use decision bound to the exact preview. Reject unknown operations. Unpairing removes credentials and optional caches. Fall back to the current local commands when offline.

## Data contracts

| Adapter | Actual host behavior | Proposed extension and gate |
| --- | --- | --- |
| Project | [summary.py](summary.py) normalizes a complete status list. Project JSON is selected via a document picker. Refresh is manual. No network project API is assumed. | Broker returns per-project revisions and timestamps. Apply conditional reads, reject stale revisions, isolate users, purge on revocation. Test withdraw, retry and cross-project isolation before claiming sync. |
| Weather | [Android adapter](src/Forecast.java) and [web module](forecast.js) use Open-Meteo and GeoNames. Manual city or one-shot approximate location, rounded to 0.1 degree for weather queries. Natural Earth land geometry on a one-degree grid. A marked regional ASCII map lasts for the session. Cached forecast includes city when selected, not raw coordinates. | Explicit refresh intervals only with consent. A street-level map would need a separate licensed tile source and accuracy controls. Commercial service terms must be checked first. |
| Device | [Telemetry](src/Telemetry.java) reads battery, memory and storage availability. Browser fallback measures its own viewport and session. | Add charge history and temperature only when provided by the host. Missing readings remain unavailable. |
| Messenger | [Inbox.java](src/Inbox.java) permits the supported Telegram Android chat widget. Each slot has a distinct host ID. A separate native panel displays provider content after system authorization. Only availability state reaches the web UI. The provider may restrict account selection. | Verify three distinct test accounts on real devices, deletion, switching, account revocation and lock behavior. A standalone client requires separate sessions, permissions and terms review. Never copy sessions across hosts or expose messages to the command helper. |
| Static panel | [Kit](kit/README.md) validates and renders the same JSON locally and on device. Panel title and item order identify updates. Static data is labeled and included in workspace export. | Versioned chart contracts and stable component IDs should replace ordinal matching before collaborative editing. Keep external code out of the import path. |

## Internal design system

Use [kit/AGENTS.md](kit/AGENTS.md) as the entry point. The [palette](kit/tokens.css) and [renderer](instruments.js) are shared with the Android bundle. Author a chart in [example.json](kit/example.json), generate the local panel, import the JSON, then verify both surfaces. A time series preserves chronological order. A ring shows parts of a single total. Bars require comparable units. A gauge requires an explicit scale or the documented default. Provide a text equivalent. Never manufacture samples to fill a graph. Scope motion to meaningful transitions, observe system motion preferences, and suspend the decorative canvas when it is off-screen.

## System edition upgrade

| Layer | Android host today | Native target and acceptance |
| --- | --- | --- |
| 0. Hardware and recovery | Android remains installed | Verified board identity, boot artifacts, recovery image, tested rollback and a device-specific release decision |
| 1. Kernel and drivers | Android services | Boot on virtual board first, then a supported board with display, touch, storage, thermals, radio and power evidence |
| 2. Host services | Java bridge with explicit methods | Versioned local service messages, timeouts, capability discovery and revocation tests |
| 3. Workspace | Validated JSON and local storage | Transactional state store with schema migrations, import preview, backup and recovery |
| 4. Renderer | WebView and native provider views | Native compositor and gesture handling, same fixture suite and chart semantics |
| 5. Agent and sources | Local grammar, user-selected documents and optional weather | Reuse typed action format, pair sources again and require new device grants |
| 6. Extensions | Static validated panels | Signed component catalog, compatibility matrix, resource budgets and rollback |

Migration is a separate, user-initiated path. Export desks and preserve source files. Check supported hardware, recovery and release evidence. Import a copy into the new host, compare names, widget order, units and missing capabilities. Reconnect sources separately. Keep the prior export until the comparison passes. Refuse an incompatible layout without partial replacement. On unsupported hardware stay in application mode. The virtual-board experiment is independent of handset release readiness.

## Release evidence required

The [test runner](tests/run.sh) covers the portable edition. Static package verification covers manifest, bundled resources and signing. Before a field release record install, launch, rotation, provider binding, weather denial, memory pressure, scroll recovery, Home selection and restoration on each supported device. A stable update identity is required before replacing a lab installation. A successful preview alone does not establish phone compatibility.

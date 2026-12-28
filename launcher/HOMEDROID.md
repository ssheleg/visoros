# Home server | Visor Home 0.4.0

## Decision and sources

Visor remains an Android HOME client. HomeDroid owns the Linux environment, files, service supervisor, accounts, remote access and backup engine. Keep these as separately installed packages. The [HomeDroid v2.1.1 release](https://github.com/sudiptacmd/homedroid/releases/tag/v2.1.1) is published under [GPLv3](https://github.com/sudiptacmd/homedroid/blob/5b86a4457c891c0bbd79b52dc6bb7d5cab4c75f9/LICENSE). This MIT launcher uses Android's public application and widget APIs and independently presented compatibility facts. It contains no upstream executable, dashboard, installation recipe, artwork or modified distribution. Keep distribution and licensing review separate if this changes.

Audit pin [5b86a4457c891c0bbd79b52dc6bb7d5cab4c75f9](https://github.com/sudiptacmd/homedroid/tree/5b86a4457c891c0bbd79b52dc6bb7d5cab4c75f9). All upstream paths below refer to that tree. Verify any newer tag before replacing the catalog, trust reference or provider allowlist.

| Layer | Reuse path and boundary | Evidence at the pin |
| --- | --- | --- |
| App | Launch the signed MainActivity. Complete onboarding there. DashboardActivity is private. | app/src/main/AndroidManifest.xml:66-90, app/build.gradle.kts:41-46 |
| Status | Android supplies the provider-rendered service list, device metrics and action. The button can start the server or open the dashboard. The user controls that action. Provider refresh can lag. | app/src/main/java/dev/homedroid/StatusWidget.kt:127-159,222-242 and app/src/main/res/xml/status_widget_info.xml:1-14 |
| Dock | The clock is a second provider, independent of status. | app/src/main/AndroidManifest.xml:146-157, app/src/main/res/xml/dock_clock_widget_info.xml:1-12 |
| Linux | Use the official companion in its own UID. PRoot adds overhead. Its modules share authority. Treat custom images as trusted code. No independent Linux kernel or hardware isolation is provided by this pairing. | README.md:829,977-990 |
| Storage | Start with one private directory, use SFTP for transfers, Syncthing for replicas and a separate tested backup. Keep Caddy content separate from personal files. | README.md:227-241,505,839-860 |
| Automation | Mosquitto first. Add Home Assistant Core or Node-RED on a supported 64-bit node. Prefer a network bridge for sensors. The Linux Home Assistant module cannot access USB radios or Bluetooth. | README.md:700-710, app/src/main/assets/apps.json |
| Media | Test direct playback first. Jellyfin hardware encoding leaves decode and filtering work on CPU. Immich omits ML. Create the initial admin account before offering access. | README.md:696-714 |
| Compute | The optional llama.cpp runtime needs a supported 64-bit Android 10+ target and a separate model. Measure latency and battery temperature before routing a real assistant. | README.md:304,766 |
| Availability | Opt-in startup belongs to the provider. Battery guard can use a controlled smart plug. Test power loss, heat, Android idle and package updates with the panel closed. | app/src/main/java/dev/homedroid/BootReceiver.kt:7-15 and BatteryGuard.kt:15-24 |
| Network | Keep exposure off at initial setup. Configure a private tailnet only after a local restore test. Evaluate a separate authenticated tunnel only for the selected site. The launcher creates no listeners, tunnel, firewall rules or service accounts. | README.md:993-1011,1033 and [Server.java](src/Server.java) |
| Agent bridge | Prefer the read-only status export below. Keep all write commands, shell, account changes and secrets out of the launcher. | app/src/main/java/dev/homedroid/ViewerAccessCore.kt:24-31 and Dashboard.kt:339-343,558-583 |

## Operator flow

1. Open Server on a fresh layout. On a previous layout add the Home server widget or open it in Settings. Existing layouts retain ordering. The screen identifies the installed package and the current device. It does not infer a running service from the presence of the app.
2. Select a preset or individual services. [server.js](server.js) filters by Android userspace ABI, estimates package size and sums indicative RAM ranges plus the documented base. The 3 GiB lightweight threshold is a Visor recommendation. Files, Caddy, model weights, user content and temporary installation space need separate storage budgeting. Estimates are based on upstream README.md:298-342, not tests of a particular handset. Unknown memory costs are named separately. The plan stays in local browser storage, outside layout exports.
3. For an ARMv7 node start with files and Caddy, add Syncthing after a small transfer succeeds and try MQTT separately. Check Alpine time first on 32-bit ARM (README.md:987-988). Do not use it as the sole copy of photos. A 64-bit build for the underlying chip is insufficient when Android reports only 32-bit ABIs.
4. Open the companion, set a password, choose modules there and finish each application's first-run setup. Return to bind Status or Clock. Revoking a widget removes only its panel. It does not stop any service. A missing or differently signed package cannot use the server integration. [Inbox.java](src/Inbox.java) uses host 732 and separate preferences for the two providers. Telegram retains host 731. A binding is checked against the requested provider class and current Android profile.
5. The status panel and clock use the Android consent dialog. After consent, test resizing, revocation and package removal. If a widget is stale, use the app to verify the service. Normal Visor operation is independent of the companion.

## Optional read-only snapshot

Use a previously authorized GET /api/status or GET /api/overview result. Keep raw data private. The offline converter has no authentication client. Supply the actual observation time with a zone. Use a fresh output file and promote it only after a successful conversion.

    python3 -B launcher/homedroid_snapshot.py "$OBSERVED_AT" < private-input.json > new-snapshot.json

Import the result from Server. The adapter emits the fixed hd-snapshot project ID, time, numeric percentages, state and optional aggregate service counts. It excludes names, IPs, paths, log lines and configuration. It rejects impossible capacity, unknown states and future timestamps. Missing battery and absent service lists are omitted. Only one remote snapshot is tracked. Replacing it with an older one is rejected. Refresh from the source list or choose the newer file. The file is untrusted display data and conveys no authority. See [adapter tests](tests/test_homedroid.py) and [launcher tests](tests/server.cjs).

## Checks and next gates

    python3 -B launcher/tests/check_homedroid_catalog.py /path/to/pinned/app/src/main/assets/apps.json
    bash launcher/tests/run.sh

The catalog check compares all 27 module IDs, advertised sizes and ARM architecture rules, including 11 entries without an ARMv7 exclusion. Files, Caddy and local inference are separate choices. This is eligibility, not module installation evidence. See [server tests](tests/server.cjs) for 32-bit selection, disk limits, plan persistence, signature mismatch, widget actions, stale snapshots and project separation.

For the next physical test, verify a small file round trip by hash, reboot recovery after user opt-in, service state after screen-off, a backup restored into a separate folder and an idle/load thermal trace. A live project adapter should consume only a consented, redacted projection. No command execution from a project file. A native OS port must supply its own process isolation, update, service and recovery mechanisms.

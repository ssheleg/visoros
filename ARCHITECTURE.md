# VisorOS Mobile architecture

The kit turns a spare phone into an offline device catalog, a USB terminal and a workspace for a local assistant. The installer runs on the Mac separately from the assistant. The model has no control over the bootloader, application installation or raw USB access.

**Verification scope**

Verified with tests and mocks. Downloading and flashing the base image requires a connected Android device or its exact model.

## Five directions for VisorOS

The planned built-in agent will answer questions such as “Which board is connected?” It will request device information over a shared MCP bus, explain the result and suggest a next step. Read access grants no write permission. You can already query the [local catalog](android-configs/sample-registry.json) and select a model profile. The agent and MCP hardware integration are on the [roadmap](ROADMAP.md).

1. **A hardened OS for hardware development.** Before choosing a build without Google services (Zero-Google), check how installation affects Verified Boot. Each method needs its own permissions. Security testing also requires the owner's authorization and an explicit scope. The hardware emergency stop (ESTOP) must block commands even when the model is unavailable.
2. **Robotics and physical AI.** ESP32, STM32 and Arduino boards control actuators locally. A Raspberry Pi can bridge micro-ROS and ROS 2. The agent will read MQTT or serial telemetry, propose an action and check the sensor reading after confirmation. Stale data must block the command.
3. **Smart home and network management.** The phone agent will assist with BLE pairing and Wi-Fi diagnostics. Home Assistant and MQTT adapters will supply readings. Zigbee and Matter require compatible coordinators and controllers with separate permissions.
4. **Hardware security keys and gadgets.** Swappable adapters will connect personal keys, Flipper Zero and new devices to the MCP bus. USB-C OTG needs a supported transport such as WebUSB, Web Serial or a CLI. Negotiate the protocol version before reading status. End the session on disconnect.
5. **Host orchestration and model routing.** The Upstream Host Orchestrator will distribute approved development, build and planning tasks between the phone and a trusted computer or server. The Compute Offload Bridge will send jobs and return results. A pluggable Model-Matrix / Mode Router will select a model using the `standard` or `unlock` profile while preserving hardware permissions.

### Three VisorOS editions

| Edition | Platform and purpose | Status |
| --- | --- | --- |
| **VisorOS Mobile** | Phones running GrapheneOS, LineageOS or a Project Treble AOSP GSI with Alpine or Debian. Native Linux candidates include postmarketOS and Droidian. | The kit includes scripts and profiles. Check compatibility for each model. |
| **VisorOS SBC** | Raspberry Pi, Orange Pi and other ARM single-board computers for robots and headless IoT nodes. | Planned |
| **VisorOS Linux** | Linux laptops, mini PCs and dedicated x86_64 or ARM64 devices with udev hardware access rules. | Planned |

All three editions will share the MCP bus, orchestrator, model profiles and ESTOP checks. Android controls USB access through OS permissions. On Linux systems running udev, see the [device rules](android-configs/udev-visor-devices.rules).

## Choosing a base OS for your hardware

The [detector](scripts/android_host.py) reads available properties via `adb shell getprop` or `fastboot getvar`. Check the exact board variant, region, OEM unlocking eligibility, ABI, Treble support, VNDK version and partition layout. Empty or `null` fields mean the value is unconfirmed. Use the codename list to identify candidates, then check the upstream support page for the exact revision on installation day.

| Device or condition | Preferred option | Checks before erasing data |
| --- | --- | --- |
| Pixel 8 (`shiba`), Pixel 9 (`tokay`) or another supported Pixel | [GrapheneOS](https://grapheneos.org/faq#supported-devices) for security, updates and Verified Boot | Check the support window, SKU unlock eligibility, access to the official installer and whether the installation guide permits relocking. |
| POCO F1 (`beryllium`), OnePlus 6 (`enchilada`) or another listed model | [LineageOS](https://wiki.lineageos.org/devices/) without the Google package | Match the variant and firmware version. Check recovery installation and build freshness. Relock only with explicit support. |
| Unknown ARM64 device with Treble and a working recovery path | Vanilla [Project Treble AOSP GSI](https://source.android.com/docs/core/tests/vts/gsi) | Check userspace architecture, system-as-root, system partition size, AVB, vendor, fastbootd and the model-specific procedure. |
| A verified Linux port and a phone intended as a lab terminal | [postmarketOS](https://wiki.postmarketos.org/wiki/Devices) or [Mobian](https://wiki.mobian-project.org/) | Verify mainline kernel support, USB host mode, charging, suspend, display, modem and Android recovery. |
| Carrier lock, unconfirmed model or no working recovery path | Keep the current OS and start with Termux | Verify unlock eligibility and recovery first. Never choose an image by name similarity. |

### Reading GSI labels

`ro.treble.enabled` is necessary but insufficient to establish compatibility. In common community naming, `arm64_bvN` identifies ARM64, a type B layout and a vanilla build without GApps or a built-in superuser. `arm64_bgN` includes GApps and conflicts with Zero-Google. Older A-only layouts may need `arm64_avN`. An A-only device with system-as-root may still require B. The `ro.build.ab_update` and `slot-count` values describe update slots and cannot uniquely identify the root layout. Official GSI names may differ. Choose VNDKLite according to vendor requirements and the build documentation. The `ro.vndk.version` number alone is insufficient.

### Xiaomi Redmi 9C NFC

See the [device guide](TUTORIAL.md) for the initial stock vendor assumptions for `M2006C3MNG` (`angelican`). A 32-bit `armeabi-v7a` userspace with binder64 and a compatible root layout requires vanilla **`a64_bvN`**. A 64-bit kernel alone does not justify choosing `arm64_bvN`. After authorization, check `abi_list64`, Treble, binder and system-as-root. Revalidate the entire combination if the vendor image has changed.

MIUI requires a Mi Account bound through a SIM, OEM unlocking and the Mi Unlock Tool. Plan for a full reset and a possible wait of 72 to 168 hours. The script refuses the standard unlock procedure for known Xiaomi devices. For a GSI that requires disabling AVB/dm-verity, supply both `--vbmeta` and `--vbmeta-sha256`. Once both images pass verification, the script writes vbmeta first, then system, then resets the device. `is-logical:system=yes` requires fastbootd. This single plan cannot handle builds that require different write modes. The [mock transport tests](tests/test_kit.py) include `test_angelican`, `test_xiaomi_unlock` and `test_vbmeta_order`.

### Where Linux runs

| Option | Capabilities | Limits |
| --- | --- | --- |
| Termux with proot-distro and Debian or Alpine | Python, distribution packages, local HTTP(S), search and CLI tools | Android root is unnecessary. Guest root has no kernel privileges. Termux:API and `termux-usb` pass an open file descriptor to an adapter. Browser WebUSB requires user approval. |
| Rooted Debian or Alpine chroot | Direct access to `/dev/ttyACM*`, `/dev/ttyUSB*` and device passthrough with appropriate drivers and permissions | Shares the Android kernel and SELinux policy. Requires bind mounts for /dev, /proc and /sys and matching permissions. Android typically uses ueventd, so a udev file alone has no effect. |
| Native Linux | Its own kernel, udev or another device manager, systemd on Debian/Mobian or OpenRC on Alpine/postmarketOS | Few recent chips have mature mainline ports. Check the modem, VoLTE, camera, Wi-Fi, suspend, temperature and OTG power separately. |

Start with proot. For direct UART access, first test a supported native port on a spare device. Root changes the security model and may weaken Verified Boot guarantees. See [Termux USB](https://wiki.termux.com/wiki/Termux-usb) and [proot-distro](https://github.com/termux/proot-distro).

## Planning and the agent runtime

The [configuration](android-configs/agent-runtime.example.yaml) defines the contract for a future `visor-agentd`. The installer places the template. The daemon, authorization, model calls, budget enforcement and MCP bridge still need implementation and testing. The existing deterministic search CLI works without an agent.

1. The local client will communicate with the guest Linux daemon over stdio. The MCP adapter will allow specific methods with typed arguments. Treat registry text as data. Never execute it.
2. Before each request the dispatcher must check ESTOP, data classification and method permission. Keep data local unless explicitly classified as public. Raw logs, serial numbers, file contents, user input and arbitrary history must stay off provider systems.
3. For `registry.search`, `registry.show` and `registry.stats` the adapter will invoke the [local CLI](scripts/visor-registry.py) with a fixed index and a result limit. The contract excludes export and arbitrary shell access. `hardware.status` will return only the permitted diagnostic summary.
4. For public tasks the router will select an available, approved backend. Treat its response as a proposal. Device writes remain the responsibility of a separate operator tool.

### Choosing an orchestrator

| Criterion | Lightweight Minimal Local Orchestrator | Full Hermes |
| --- | --- | --- |
| Placement | Default for the Redmi 9C NFC with 2 to 3 GB RAM | Mac Host Orchestrator or a phone with verified memory headroom |
| Process | One MCP loop using the Python standard library, Go or Rust. Load adapters on demand. | Persistent process with tools and long-running tasks |
| Resources | Target a fast cold start and resident set size (RSS) below 40 MB excluding the model engine. | Measure RSS, battery use and Android process eviction under load. |
| Mac delegation | Use the gateway for approved tasks when memory runs low or when planning or speech recognition needs more resources. | Run compute and OAuth tools on the host. Return only the task result. |

These are targets from the `orchestrator` section of the [template](android-configs/agent-runtime.example.yaml). Phone RSS has yet to be measured. For acceptance, record time to first local response and peak RSS with and without speech recognition.

### Profiles and model selection

The [profile switcher](scripts/visor-mode.py) reads JSON, a subset of YAML 1.2. The template includes two `profiles.<mode>.selectable_models` lists. The top-level `selectable_models` table overrides environment variable names for individual routes. Preserve this syntax in any custom `--config` file. To add a provider, include a real model ID in the profile and map `endpoint_env` and `api_key_env` in the table if needed. Validation leaves the values private.

* `standard` selects Flash for commands and Pro for planning. An explicit `--model` changes the active model. The orchestrator still applies `planning_model`.
* `unlock` selects Mac Host Model Bridge, a Custom OpenAI-Compatible Endpoint or a configured OpenRouter route. Example aliases include `mac-host/default`, `custom/openai-compatible` and `openrouter/custom`. Android permissions and the bootloader stay unchanged.
* `./scripts/visor-mode.sh models --json` lists eligible models. `set unlock --model mac-host/default --dry-run` validates the plan without applying it. `set standard` restores the default profile. `status --json` reads the local selection. By default, the switcher creates `active-mode.json` in the kit configuration directory with mode 600 and replaces it atomically. Use `--state` to specify another path.
* For `--reload-cmd` choose a trusted local handler and keep secrets out of arguments. It receives `VISOR_STATE` and `VISOR_CONFIG` and runs without a shell with a 30-second timeout. A missing or failed command leaves `reload_needed=true`. Exit code 0 confirms handler completion. Verify the actual model separately with the orchestrator.
* During ESTOP you can inspect state and return to `standard` without reloading. Switching to `unlock` and running a handler are blocked. Tests use `ESTOP_PATHS` to substitute a path list separated by colons (`:`). Leave it unset in production. See `test_profiles` and `test_reload_and_stop` in the [test suite](tests/test_kit.py).

### OS control and voice

Each increase in access requires Android permission, an explicit operation rule and another ESTOP check. Arbitrary shell access is prohibited at every tier. The supplied MCP policy allows only reads.

| Tier | Adapter | Boundary |
| --- | --- | --- |
| Tier 0 | Local catalog and public diagnostics | Read only |
| Tier 1 | Termux:API, sensors, notifications, TTS, clipboard | Grant minimum permissions. Read the clipboard only on request and never send it to a provider. |
| Tier 2 | Shizuku, Wireless ADB, Accessibility or Root bridge | Choose one suitable adapter, validate arguments and confirm each write. Block flashing and unlisted commands. |

In the planned voice flow the user presses a Termux:Widget shortcut to talk. After a policy check, `termux-microphone-record` captures a short clip. Local speech recognition uses whisper.cpp tiny/base. An external speech API requires separate consent. Subject to profile and data class, the router sends short commands to Flash and plans to Pro. Before execution, display the action and check permissions and ESTOP. Use `termux-tts-speak` for the response. Ask for a repeat when recognition is uncertain. Delete the recording on completion or cancellation. The widget and bridges are separate components.

### Models and budget

| Task | Template route |
| --- | --- |
| Planning and architecture | OpenRouter with DeepSeek V4 Pro (`deepseek/deepseek-v4-pro-0813`), then DeepSeek V4.1 Flash/Lite (`deepseek/deepseek-v4.1-flash-1214`) |
| Short public response | Flash if external access is allowed, then local llama.cpp or Ollama |
| Private task | Local models on loopback only. If unavailable, decline without sending data externally. |
| Subscription or OAuth | Isolated Codex CLI, Claude Code and Cursor adapters. Check plan coverage, ARM64 support, sign-in requirements and the ability to disable built-in tools. Keep adapters disabled without isolation. |

The template disables external providers. Model IDs are configuration targets. Availability and prices in the [catalog](https://openrouter.ai/models) remain unverified. The API template refers only to environment variables. Subscription adapters must keep their environments separate.

The sample limits are USD 0.20 per session and USD 1 per UTC day. Before each call atomically reserve the upper cost estimate against both limits. Settle the actual cost after a response. Block requests with unknown prices. If the result is uncertain, retain the reservation until reconciliation. Allow at most two attempts in total, each with a 30-second timeout. Retry only after unavailability, timeout or rate limiting and a new budget check. An exhausted budget, policy denial or ESTOP precludes switching to another paid provider.

### Emergency stop

The local `ESTOP` flag in the kit configuration directory and the Hermes-compatible `~/.hermes/ESTOP` flag have equal priority. Either must immediately stop external and hazardous calls. In the proposed design, a trusted local handler sets the local flag when the hardware button is pressed. A watcher stops active operations, cancels the queue and prevents retries. Already transmitted data cannot be recalled. Treat an unreadable flag as a stop. Only local registry reads remain available to the agent.

Both flags must be visible to the same user in the same mount namespace. The proot guest and Termux have separate home directories. The [Linux setup script](scripts/visor-linux-setup.sh) checks flags before installation commands. The generated HTTPS server returns 503 during a stop. These checks do not provide a physical cutoff, constrain an arbitrary shell or block a separate Mac flasher.

## Connections

The [connector template](android-configs/connectors.example.yaml) disables gateways. Authenticate clients even inside a trusted network.

| Direction | Entry point | Controls |
| --- | --- | --- |
| Inbound OS Connector from a Mac or agent to the phone | MCP over HTTPS or SSH with a fixed command on Tailscale address `100.x.y.z` in `100.64.0.0/10` or an approved WireGuard address | Allow specific nodes and methods, authenticate and check ESTOP on both ends. Expose no public ports. |
| Bidirectional Mac Host Bridge | The phone calls Mac Host Orchestrator, Mac Host Model Bridge or a Custom OpenAI-Compatible Endpoint. Responses return over the protected connection. | Keep Codex, Ollama and `Flipper Host Bridge` routes separate. Recheck incoming permissions for reverse commands. Block direct access to local Mac ports. |
| Accounts and models | OpenRouter API, separate OAuth for Codex CLI, Claude Code and Cursor, custom OpenAI-compatible models behind a tailnet proxy | Use KeePassDX or a private environment file with `chmod 600`. Include only variable names in the template. Keep user sessions on their original host. |
| Hardware Bus | USB OTG or a local offline registry limited to approved fields | Verify identity and maintain a single port owner. Share only the approved summary over the network. |

## VisorOS artwork

The [generator](scripts/build-bootanimation.py) builds a helmet mask and changes the palette of horizontal visor stripes. Defaults are 720×1600 at 24 frames per second. In `desc.txt` the `part0` intro plays once and `part1` loops until boot completes. The ZIP stores every entry uncompressed (`ZIP_STORED`). Generate static wallpaper with `--wallpaper` for MIUI without root. ZIP playback depends on the OS boot animation player. See `test_artwork` in the [test suite](tests/test_kit.py) for structure and PNG checks.

## Device bus

These examples come from the [sample inventory](android-configs/sample-registry.json) and hardware requirements. They are illustrative profiles. No devices were queried to produce them.

* **Hardware Signer.** The example uses `hw-signer-1`. Replace the device ID with `<SIGNER_ID>` before publishing logs. The profile specifies Spotpear ESP32-C3 1.44", USB `303a:1001`, firmware `0.2.2 normal build` and protocol 5. Use USB-C OTG with Web Serial at 115200 baud or WebUSB CDC, or the `hw-signer` CLI with a compatible transport. The static `hw-signer/pwa` client should support BTC, ETH, SOL, Sui, Aptos and Cyrillic. BLE requires separate pairing and protocol checks. **The client must leave firmware, PIN, the kc partition and eFuse untouched.** Multiple boards share the VID/PID. Even a symlink cannot establish device identity.
* **Flipper Zero.** The `flipper-demo` profile specifies official firmware `1.5.1` and CDC `0483:5740`. Allow one port owner at a time. Use separate CLI and RPC sessions. Flipper Mobile and `Flipper Host Bridge` compatibility require independent testing. Avoid DFU `0483:df11` for routine diagnostics.
* **Development boards.** ESP32-DevKitC-V4, ESP32-S3, ESP32-C6 and Watch (Waveshare ESP32-S3-Touch-AMOLED-2.06) need separate chip, memory and peripheral profiles. Use esptool, pyserial and mpremote with MicroPython for your own test builds. The kit excludes Wi-Fi Marauder. Never select a board for writing automatically on the basis of a shared identifier.
* **Cable.** A charge-only cable may supply power without USB enumeration. Compare with a known good data cable. Check host mode, power and the permission dialog. The [udev rules](android-configs/udev-visor-devices.rules) give the plugdev group mode 0660 and the active session uaccess. If symlinks collide, use a verified physical port.

### Offline registry

The target is 221 entries. The JSON interchange format accepts a `devices` array or a dictionary keyed by ID. The CLI also accepts a top-level list and restricted YAML with block lists, mappings and simple scalars. Export complex YAML documents to JSON first. Anchors, tags, multiline values and arbitrary YAML constructs are unsupported.

The `PUBLIC` list in the [registry CLI](scripts/visor-registry.py) defines eligible fields. Search, statistics, display and export operate on filtered data. Unknown fields are discarded and nested values restricted. Private data disguised as a model name may escape detection. Supply only a public copy. See `test_yaml_redaction` and `test_public_only` in the [test suite](tests/test_kit.py) for filter limits.

## Networking, privacy and Zero-Google hardening

The base installation omits GApps. Review diagnostics, cloud restore, network time, location providers, connectivity checks, the browser and applications. Preserve essential system components and updates. Automatic DNS may fall back to plaintext. Strict DNS over TLS (DoT) requires a verified provider hostname.

Android normally supports one active VPN per profile. Coordinate WireGuard or Tailscale exit-node and MacBook Pro tailnet access with RethinkDNS or NetGuard, which also use VpnService. For simultaneous filtering, choose a compatible integration or filter at the exit node. AFWall+ requires root. Test IPv4, IPv6, DNS and tunnel failure. For physical isolation, enable airplane mode, turn off Wi-Fi and Bluetooth separately, disconnect USB Ethernet and retain only essential OTG peripherals.

[Device guide](TUTORIAL.md) · [Overview](README.md)

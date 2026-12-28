![VisorOS Mobile](assets/visoros-banner.svg)

[![License: MIT](https://img.shields.io/badge/license-MIT-22D3EE)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/ssheleg/visoros/ci.yml?branch=main&label=CI)](https://github.com/ssheleg/visoros/actions/workflows/ci.yml)
[![Python and Bash tests](https://img.shields.io/badge/tests-Python%20%2B%20Bash-334766)](tests/test_kit.py)
[![Visor Home 0.5.0](https://img.shields.io/badge/Visor_Home-0.5.0-40be72)](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/README.md)

[Launcher guide](LAUNCHER.md) · [Architecture](ARCHITECTURE.md) · [Device guide](TUTORIAL.md)

# VisorOS

**Build a phone dashboard, then give an old Android a job.** Visor Home 0.5.0 is a launcher you can try without root. Put project charts, an ASCII weather map and device readings on separate desks. Add [HomeDroid](https://github.com/sudiptacmd/homedroid/releases/tag/v2.1.1) to use the phone as a file server, a small web host or an MQTT broker.

[Launcher source](https://github.com/ssheleg/visoros/tree/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher) · [Android build guide](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/README.md) · [Widget kit](https://github.com/ssheleg/visoros/tree/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/kit) · [Home server guide](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/HOMEDROID.md)

<p align="center">
  <img src="assets/home-040.svg" width="32%" alt="Visor Home with the clock, ASCII map and system readings"/>
  <img src="assets/charts-040.svg" width="32%" alt="Station 07 sample with temperature history and a release queue"/>
  <img src="assets/server-040.svg" width="32%" alt="HomeDroid service planner showing the sensor preset"/>
</p>

*English previews from the public build. Station 07 uses sample data. Choose another language in Settings → Language.*

## Try the launcher on your computer

The Android toolkit lives on `main`. The commands below open the **0.5.0 development snapshot** in a new directory. You need Git and Python 3.9 or later.

```bash
git clone --no-checkout https://github.com/ssheleg/visoros.git visor-home-050
git -C visor-home-050 checkout --detach c45496c34131f446049d5ff53e25ea19eb23c83d
python3 -B visor-home-050/launcher/pack.py visor-home-050/Visor-Home.html
```

Open `visor-home-050/Visor-Home.html` in your browser. Select **+ → Panel from file** and choose [example.json](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/kit/example.json) from `launcher/kit`. Change a value in your local file and import it again to refresh the chart. App launching and Android widgets require the Android build.

## From a task to a dashboard

Tap the animated helmet to replay startup or choose a still mark. The desk indicator follows page changes. A moving light on the helmet tracks activity, brighter eyes acknowledge a save and the lower light flags a warning. The text tells you what happened.

Open the prompt. Save `Goal Prepare the release`, then `Add task Check the charts`. Choose **Next action → Preview progress panel → Review dashboard → Apply**. Repeat after edits to refresh the snapshot. **Build dashboard** also offers four editable templates with sample data.

[Local commands and schedules](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/AUTOMATIONS.md) run without a model account. Android can show message reminders with permission. The [desktop MCP server](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/kit/README.md) builds validated panels from JSON. It sees desk context only when you share an export.

## Turn a spare phone into a server

1. **Check the architecture.** Use the ABI of the installed Android system. A 64-bit processor can run a 32-bit OS. On ARMv7, start with file transfers and Syncthing. HomeDroid 2.1.1 requires a supported 64-bit system for Jellyfin, Immich and Home Assistant.
2. **Plan the workload.** Open **Server → Home server → Choose modules**. Choose files and web hosting, sensors or media. Visor estimates storage and RAM. Saving a plan leaves the phone unchanged apart from your selection.
3. **Set up HomeDroid separately.** Create the administrator account on a trusted network. Enable one service at a time and test a restore before relying on the phone for backups. Return to Visor to connect the status and dock clock widgets through Android.

The [snapshot adapter](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/homedroid_snapshot.py) converts a previously authorized status export into a small, dated file for a second phone. It keeps numeric readings and omits network addresses, names and credentials.

**Test status.** The launcher and the handoff to HomeDroid were tested on an Android 16 emulator through the widget permission prompts. Long-running services, power use and recovery still need testing on physical phones. The launcher uses a temporary signing identity for each lab build. Export your layout before removing a trial build.

## Choose a starting point

| Goal | Start here |
| --- | --- |
| Customize your Android home screen | [Visor Home 0.5.0](https://github.com/ssheleg/visoros/blob/c45496c34131f446049d5ff53e25ea19eb23c83d/launcher/README.md) runs on Android 10 or later. Try it from the app drawer before changing your default Home. |
| Explore hardware without a phone | The [Mobile toolkit quickstart](#quickstart) finds an ESP32 in an example inventory and previews Linux setup. |
| Develop a native OS or a board port | The [roadmap](ROADMAP.md) covers native Linux, single-board computers and agent integrations. A flashable phone image is outside this preview. |

VisorOS code is MIT-licensed. HomeDroid is a separate GPLv3 application with its own releases.

## Quickstart

### 1. Try it without a phone

Run from the repository root with Bash and Python 3.9+. Tests use simulated transports. The inventory includes five public examples. Try finding the ESP32 inside the Hardware Signer by model.

```bash
python3 -m unittest discover -s tests -v
./scripts/visor-registry.py --index android-configs/sample-registry.json search ESP32
./scripts/visor-mode.sh status --json
./scripts/visor-mode.sh set unlock --model mac-host/default --dry-run
./scripts/provision-visor-android.sh --dry-run --push-linux-setup
```

`standard` and `unlock` select model routes. Neither changes Android permissions or bootloader state. **Keep `--dry-run` on provisioning** to preview it. Omitting that flag can change settings and copy files to the phone.

### 2. Generate artwork locally

```bash
./scripts/build-bootanimation.py --width 720 --height 1600 --fps 24 \
  --out bootanimation.zip --wallpaper visor-wallpaper.png
```

This writes a ZIP and PNG in the current directory. Use a fresh output path to preserve earlier artwork. Installing a boot animation depends on the ROM.

### 3. Identify one phone

Install [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools), connect one device by USB and authorize only a trusted computer.

```bash
./scripts/detect-device.sh --json
./scripts/visor-doctor.sh --json
```

Doctor needs both `adb` and `fastboot`. `ok` describes the kit. `adb_ready` also requires an authorized device and a clear ESTOP. If you see `unauthorized`, verify the host fingerprint on the phone. Remove serials before sharing output.

### 4. Optional GSI plan

Verified with tests and mocks. Downloading and flashing the base image requires a connected Android device or its exact model.

**Unlocking or flashing can erase data and leave a phone unbootable.** Back up first and verify a recovery path. Follow the [device guide](TUTORIAL.md). For a compatible Treble device, set `CODENAME` to the exact device code, `SYSTEM_IMG` to the extracted `system.img` path and `SYSTEM_SHA256` to its trusted SHA-256 digest.

```bash
./scripts/wipe-and-flash.sh --dry-run --mode gsi \
  --expected-codename "${CODENAME:?}" --image "${SYSTEM_IMG:?}" \
  --sha256 "${SYSTEM_SHA256:?}"
```

Flashing requires `--apply`. ADB can only preview the transition to the bootloader. **The test suite simulates flashing.** Selecting an image requires the exact model and variant, and device validation requires a connected phone.

## Architecture

This diagram shows the target system. On Android, start with Termux or enter a prepared root chroot. A supported native Linux port provides its own userspace. A local inventory query works without a network or model.

```mermaid
flowchart TD
    base["Base OS<br/>GrapheneOS · LineageOS · Project Treble AOSP GSI<br/>postmarketOS · Droidian"]
    linux["Linux userspace<br/>Alpine / Debian · Termux proot-distro or chroot · native Linux"]
    agent["Lightweight agent orchestrator<br/>standard / unlock · Voice · ESTOP"]
    mesh["Inbound / outbound connectors<br/>Tailscale · WireGuard · MCP · Host Bridge"]
    bus["Hardware & IoT bus<br/>ESP32 · Raspberry Pi · Arduino · Flipper Zero · Hardware Signer<br/>BLE · NFC · Sub-GHz · Smart devices"]
    base --> linux --> agent --> mesh --> bus
    classDef core fill:#0B1020,stroke:#22D3EE,color:#E0F7FF
    class agent core
```

The [runtime policy](android-configs/agent-runtime.example.yaml) starts at read-only tier 0. [Connector defaults](android-configs/connectors.example.yaml) disable inbound access and the host bridge. ESTOP currently guards specific local actions. See [safety boundaries](SECURITY.md) before connecting equipment.

<details>
<summary>Five directions for VisorOS</summary>

1. **A hardened OS for hackers and hardware builders.** A Zero-Google setup will pair strict permissions, Verified Boot awareness and a hardware emergency stop (ESTOP) with low-level access for hardware development and authorized security testing. You decide which tools get access.
2. **Robotics & Physical AI.** Pair ESP32, STM32 or Arduino controllers with a Raspberry Pi for companion computing. Agents will use micro-ROS, ROS 2, MQTT and serial telemetry to read sensors, propose actuator commands and verify the result after local approval.
3. **Smart home & network management.** Ask the phone’s agent to diagnose Wi-Fi, onboard a BLE sensor or check a room’s temperature through Home Assistant, MQTT, Zigbee or Matter.
4. **Hardware security signers & gadgets.** Plug personal security signers, Flipper Zero and new gadgets into one MCP bus. Native adapters will share a versioned interface across USB-C OTG, WebUSB, Web Serial and the CLI.
5. **Upstream Host Orchestrator & pluggable model routing.** The Compute Offload Bridge will send approved development, build and agent jobs to a paired desktop or server. The Model-Matrix / Mode Router starts with the kit’s selectable `standard` and `unlock` profiles. Switching models grants no extra device permissions.

</details>

## Hardware & IoT expansion matrix

| Target | Interface | First useful workflow | Coverage today |
| --- | --- | --- | --- |
| ESP32, S3, C3, C6 | USB CDC or UART | Match a board to its profile and inspect a sensor reading | Sample boards and [udev rules](android-configs/udev-visor-devices.rules). Live reads planned |
| Raspberry Pi | SSH over a private mesh | Read temperature from an approved host | Planned |
| Arduino | USB serial | Decode a line from a known sketch | Planned |
| Flipper Zero | USB CDC, BLE | Request status from one paired device | Sample profile only |
| Hardware Signer | USB-C OTG, Web Serial or WebUSB | Check protocol compatibility without signing | Profile and local HTTPS launcher. Client supplied separately |
| Zigbee, Matter, LoRa and BLE devices | Coordinator, controller, gateway or adapter | Normalize a temperature reading with units and time | Research |
| AI-to-hardware control | Local policy and a scoped adapter | Read temperature, propose a fan change, confirm locally, verify the result | Planned with ESTOP and timeout checks |

## Welcome to Contribute

Start with [contribution guidelines](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

- **Device profiles** need a codename, recovery procedure and synthetic detection fixture.
- **Hardware connectors** can start with one read-only operation and a disconnect test.
- **Authorized security modules** need a defined lab scope and an ESTOP refusal test.
- **Docs and app localization** can improve the [architecture guide](ARCHITECTURE.md), tutorial or a command example.

Read the [research and adoption matrix](docs/RESEARCH.md) for the reasoning behind these choices. Contributions are covered by the [MIT license](LICENSE).

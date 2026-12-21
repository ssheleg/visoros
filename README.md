![VisorOS Mobile](assets/visoros-banner.svg)

[![License: MIT](https://img.shields.io/badge/license-MIT-22D3EE)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/ssheleg/visoros/ci.yml?branch=main&label=CI)](https://github.com/ssheleg/visoros/actions/workflows/ci.yml)
[![Python and Bash tests](https://img.shields.io/badge/tests-Python%20%2B%20Bash-334766)](tests/test_kit.py)
[![Zero-Google](https://img.shields.io/badge/Zero--Google-optional%20setup-06B6D4)](android-configs/fdroid-apps.txt)

[English](README.md) · [Русский](README-RU.md)

# Own the hardware you paid for

**VisorOS is a modern, open-source answer to closed, outdated operating systems that lock you out of hardware you bought.** When a vendor stops shipping updates, you should be able to choose an up-to-date OS, see what your phone can do and put it back to work.

## Zero-barrier entry with a built-in agent

VisorOS Mobile is designed to be **AI-native, agent-friendly and MCP-first**. The Model Context Protocol (MCP) will give agents a common way to work across the OS, Linux userspace, hardware bus, IoT devices, robotics and authorized security tools.

> **Our promise**
>
> You don’t need to be a Linux, hardware or security genius. The built-in agent will help you inspect devices, flash safely and connect an ESP32, Raspberry Pi, Arduino, Flipper Zero or other IoT device. Learn one step at a time. **All you need is curiosity.**

**Start today with the Mobile kit.** [Try the offline quickstart](#quickstart) to find the ESP32 inside a sample Hardware Signer and preview a Linux setup. No phone, model or bootloader unlock required. The kit includes device detection, image verification, flashing and provisioning scripts, model profiles and an artwork generator. The built-in agent, voice control, live connectors and hardware stop button are on the [roadmap](ROADMAP.md).

## Five vision pillars

1. **A hardened OS for hackers and hardware builders.** A Zero-Google setup will pair strict permissions, Verified Boot awareness and a hardware emergency stop (ESTOP) with low-level access for hardware development and authorized security testing. You decide which tools get access.
2. **Robotics & Physical AI.** Pair ESP32, STM32 or Arduino controllers with a Raspberry Pi for companion computing. Agents will use micro-ROS, ROS 2, MQTT and serial telemetry to read sensors, propose actuator commands and verify the result after local approval.
3. **Smart home & network management.** Ask the phone’s agent to diagnose Wi-Fi, onboard a BLE sensor or check a room’s temperature through Home Assistant, MQTT, Zigbee or Matter.
4. **Hardware security signers & gadgets.** Plug personal security signers, Flipper Zero and new gadgets into one MCP bus. Native adapters will share a versioned interface across USB-C OTG, WebUSB, Web Serial and the CLI.
5. **Upstream Host Orchestrator & pluggable model routing.** The Compute Offload Bridge will send approved development, build and agent jobs to a paired desktop or server. The Model-Matrix / Mode Router starts with the kit’s selectable `standard` and `unlock` profiles. Switching models grants no extra device permissions.

## VisorOS editions

| Edition | Availability | Where it runs |
| --- | --- | --- |
| **VisorOS Mobile** | Available now as this kit | Compatible Android phones running GrapheneOS, LineageOS or a Project Treble AOSP GSI with Alpine or Debian userspace. Native Linux ports via postmarketOS or Droidian are under evaluation. |
| **VisorOS SBC** | Roadmap | Raspberry Pi, Orange Pi and other ARM single-board computers running headless as robotics controllers or IoT hubs. |
| **VisorOS Linux** | Roadmap | x86_64 and ARM64 Linux laptops, mini-PCs and appliances sharing the MCP bus, udev rules, orchestrator, `standard`/`unlock` model router and ESTOP. |

Changing the base OS is optional. For a Zero-Google setup, choose a supported build without Google services and review the apps you install. Provisioning alone cannot remove vendor services. OS images, APKs, firmware and model weights are separate downloads.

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

**Unlocking or flashing can erase data and leave a phone unbootable.** Back up first and verify a recovery path. Follow the [device guide (RU)](TUTORIAL-RU.md). For a compatible Treble device, set `CODENAME` to the exact device code, `SYSTEM_IMG` to the extracted `system.img` path and `SYSTEM_SHA256` to its trusted SHA-256 digest.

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
- **Docs and translations** can improve the [architecture guide (RU)](ARCHITECTURE-RU.md), tutorial or a command example.

Read the [research and adoption matrix](docs/RESEARCH.md) for the reasoning behind these choices. Contributions are covered by the [MIT license](LICENSE).

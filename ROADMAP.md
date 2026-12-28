# VisorOS roadmap

The first hardware milestone is a read-only sensor workflow on a spare phone. The first control milestone is a locally confirmed action on a low-voltage test fixture. It depends on a working emergency stop and a verified target.

## Milestones

| Phase | Exit criteria |
| --- | --- |
| **v0.1 Foundation** | A new contributor can run CI checks offline with simulated transports, preview provisioning, reproduce an image refusal and follow a documented recovery path for one verified phone. |
| **v0.2 Hardware & Agentic Core** | A small phone can answer a local inventory query, read a bench sensor and stop a pending action without a network. Publish measurements and a physical stop test. |
| **v0.3 Modular Security & Mesh** | An authenticated peer can request a scoped defensive check. Unknown peers, stale grants and stopped endpoints are denied. |
| **v1.0 Community OS** | Two independent contributors reproduce a supported install and recovery from public profiles. Publish compatibility evidence, maintenance ownership and a tested update path. |

**P0** protects data, consent and recovery. **P1** delivers the next usable workflow. **P2** extends supported devices and integrations. **P3** explores alternatives. Complete the relevant P0 checks before enabling writes.

**Done** applies only to the stated deliverable. Named tests are in [test_kit.py](tests/test_kit.py) and use simulated devices. **Planned** items have an implementation target. **Research** items need measurements or a feasibility decision. Milestones describe future releases.

## Multi-target editions track

**VisorOS Mobile → VisorOS SBC → VisorOS Linux**. Each edition should run the same read-only MCP request and enforce the same permission and stop rules. Hardware access and recovery stay specific to each target.

| Priority | Edition | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | VisorOS Mobile | Kit available | Run the offline inventory and preview Android provisioning with the [quickstart](README.md#quickstart). Installation and recovery on real hardware remain separate milestones. |
| P1 | VisorOS Mobile | Planned | Verify an Android install with Alpine or Debian, read one USB sensor and demonstrate physical ESTOP. Evaluate native Linux ports separately in Epic 1. |
| P2 | VisorOS SBC | Planned | Boot headless on Raspberry Pi and Orange Pi. Run a robotics or IoT hub over MQTT, disconnect the network and verify that local stop still works. Document requirements for other ARM boards. |
| P3 | VisorOS Linux | Research | Test an x86_64 laptop and an ARM64 mini-PC or appliance. Compare MCP responses, udev access, orchestrator behavior, `standard`/`unlock` model selection and ESTOP against Mobile. |

## Epic 1. Base OS, multi-device profiles and automated flashing

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Image and target preflight | Done | `test_wrong_hash`, `test_wrong_device`, `test_multiple` and `test_device_changed` refuse invalid or changed targets without writes. |
| P0 | Xiaomi MIUI and Treble planning | Done | `test_angelican` limits the `a64_bvN` suggestion to the candidate ABI. `test_xiaomi_unlock` checks the Mi Unlock warning. `test_vbmeta_preflight` and `test_vbmeta_order` verify separate digests, fastbootd and write ordering. |
| P0 | Recovery rehearsal | Planned | Publish a redacted record for one exact SKU covering backups, publisher verification, stock restoration and a successful reboot. |
| P1 | Pixel and LineageOS guidance | Done | `test_pixel` identifies the GrapheneOS install route and `test_lineage` identifies a LineageOS candidate. |
| P1 | Guided device plans | Planned | Resolve a supported Pixel and one LineageOS variant to current upstream instructions. Refuse an unknown SKU. Include AVB, vendor, recovery and relocking constraints in the preview. |
| P2 | Xiaomi hardware validation | Planned | Verify binder width, system-as-root, regional firmware, partition sizes and restore procedure on a named variant. Record unsupported combinations. |
| P3 | postmarketOS and Droidian ports | Research | Compare two existing ports for USB host power, suspend, charging, headless boot and return to Android. Publish a support decision per port. |

## Epic 2. Agentic OS core, lightweight orchestrator, voice and modes

### Zero-barrier agentic onboarding

Build curiosity-first guided workflows around questions a beginner can ask, starting with “What’s inside my Hardware Signer?”

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Safe previews | Planned | The built-in agent explains the target, potential data loss and recovery route before a flash. An uncertain match stops the walkthrough. Cancelling leaves the device unchanged. |
| P1 | First guided session | Planned | A first-time user finds the sample ESP32 offline, explains the match and previews provisioning without connecting a phone. The agent links each step to the corresponding script. |
| P2 | From sample to bench | Planned | Guide a user through identifying one attached board, granting read access and interpreting a sensor value. Explain how to recover from an unplug without retrying a write. |

### Runtime and permissions

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Local `standard` and `unlock` routes | Done | `test_profiles` and `test_reload_and_stop` verify route selection, file permissions, reload state and refusal of unlock or reload during ESTOP. |
| P0 | Independent emergency stop | Planned | A physical switch and a local flag each inhibit dispatch, cancel pending actions and block retries offline. A restart cannot resume a write. Demonstrate with a disconnected model service. |
| P1 | Minimal local orchestrator | Planned | Serve the three registry methods over stdio on a 2 to 3 GB phone. Measure cold start and idle RSS below 40 MB excluding inference. Reject an unknown method and arbitrary shell input. |
| P1 | Permission boundaries | Planned | Require a per-method grant and separate Android permission. Test revoked access, an untrusted screen instruction and an attempted privilege change via `unlock`. |
| P2 | Push-to-talk voice | Planned | Run local speech recognition and speech output with a recording timeout. ESTOP cancels the request. Retain no raw audio and require separate confirmation for writes. |

## Epic 3. Hardware and IoT device bus

### Hardware signer & gadget ecosystem

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Offline inventory and USB rules | Done | `test_registry`, `test_public_only` and `test_udev` cover the five sample records, synthetic volume, field filtering and USB permission rules. |
| P0 | Device ownership | Planned | Reject ambiguous USB identities. A second client cannot claim an occupied port. Disconnect invalidates the session and prevents replay. |
| P1 | ESP32, ESP32-S3, ESP32-C3 and ESP32-C6 | Planned | Read a synthetic status frame for each chip and one physical sensor over USB CDC or UART. Test an unsupported chip without flashing. |
| P1 | Flipper Zero and personal security signers | Planned | Over USB-C OTG, verify exclusive Flipper Zero status reads and read-only Hardware Signer protocol negotiation. Reject firmware, PIN, protected storage and raw write requests. |
| P2 | Pluggable MCP adapters | Planned | Return the same versioned status record through WebUSB, Web Serial and CLI adapters where supported. Add a gadget without changing the agent and reject an incompatible protocol version. |

### Robotics & Physical AI

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Actuator interlocks | Planned | Simulate stale telemetry, disconnection and ESTOP. Each must block new commands and prevent automatic restart. Verify the safe state on a low-voltage fixture before enabling agent control. |
| P1 | AI-controlled bench workflow | Planned | Read a sensor, propose a bounded fan setting, require local confirmation and verify actual state. Simulate a stale reading and a stop between approval and dispatch. |
| P2 | Raspberry Pi and Arduino | Planned | Normalize a temperature sample from a Pi via restricted SSH and a USB serial Arduino sketch. Report timestamps, units and stale readings consistently. |
| P2 | STM32 and ESP32 telemetry loops | Planned | Run micro-ROS on a controller with a ROS 2 companion on Raspberry Pi. Compare serial and MQTT telemetry, confirm one bounded actuator change and check the measured result. |
| P3 | Timing under load | Research | Measure latency and missed updates during companion overload. Keep time-critical actuator control on the controller and document the timeout that puts it in a safe state. |

### Smart home & network management

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Local ownership | Planned | Require explicit pairing and per-device permission. Revoke a grant and confirm the phone agent can no longer read the device or issue commands. |
| P1 | Home Assistant and MQTT | Planned | Ask the phone’s agent for one temperature reading. Compare it with Home Assistant and identify a stale MQTT value without publishing a command. |
| P2 | Onboarding and Wi-Fi diagnostics | Planned | Pair a BLE sensor, distinguish a weak Wi-Fi signal from a disconnected hub and show how to remove the sensor. Keep network identifiers out of reports. |
| P2 | Zigbee, Matter and LoRa | Research | Compare coordinator, controller and gateway requirements. Demonstrate one locally owned sensor and document pairing, revocation and power costs. |

## Epic 4. Authorized security testing and defensive auditing

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Scope and ESTOP guardrails | Planned | Bind a lab authorization to owner, targets, methods and expiry. Reject absent, expired and mismatched grants before I/O. Recheck ESTOP before every retry. |
| P1 | Modular diagnostics | Planned | Detect available drivers and permissions before loading a NetHunter-inspired pack. An unsupported adapter returns a reason without changing OS settings. |
| P1 | Network and USB audit | Planned | Compare expected and local listening services and USB descriptors against an approved baseline. Mask unique identifiers and make no device changes. |
| P2 | RF, BLE and Wi-Fi health | Planned | Summarize signal quality from synthetic recordings. Test scope expiry and stop behavior. Persist no raw frames, peer addresses or coordinates. |
| P3 | Offline RF visualization | Research | Evaluate a synthetic heatmap on a low-memory phone. Record peak memory and verify the exported view contains no real locations. |

## Epic 5. Connectors, cross-device mesh and account authentication

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Closed connector defaults | Done | `test_connectors` verifies disabled inbound and host connectors, empty public port list and required stop checks in the [example policy](android-configs/connectors.example.yaml). |
| P0 | Pairing and revocation | Planned | Bind each request to a named peer and allowed method. Refuse an unknown peer, replayed request or revoked session even after reconnect. |
| P1 | MCP OS Connector | Planned | Serve a bounded inventory query and return a sanitized response. Reject shell commands and check ESTOP at both ends. |
| P1 | Tailscale and WireGuard | Planned | Reproduce an allowed query over each private transport. Confirm no public listener, deny unapproved LAN access and fail closed on tunnel loss. |
| P2 | OAuth, API and local models | Planned | Exercise a provider consent flow, an API adapter and an offline model. Pass no session credentials between peers. Test budget exhaustion, revocation and offline fallback. |
| P3 | Cross-device handoff | Research | Send a selected public file or clipboard item to one paired Linux host. Verify cancellation and no automatic background sync. |

### Upstream Host Orchestrator / Compute Offload Bridge

The bridge decides where an approved job runs. The pluggable **Model-Matrix / Mode Router** selects the model. Both decisions must preserve local permissions.

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Job boundaries | Planned | Allow only approved public inputs and named operations on a paired desktop or server. Refuse private data, revoked peers and requests stopped at either end. |
| P1 | Development and build offload | Planned | Submit a sample build, follow its status from the phone and verify the returned artifact digest. A dropped connection must not duplicate the job. |
| P1 | Model-Matrix / Mode Router | Planned | Connect the existing `standard` and `unlock` profiles to interchangeable model providers. Verify the selected model receives the request and a profile change grants no device permissions. |
| P2 | Agent jobs | Planned | Offload an approved planning job, cancel it from the phone and reject late results. Keep offline inventory available when the host disappears. |
| P3 | Placement policy | Research | Compare battery use, latency and memory for the same task locally and on the host. A placement suggestion must respect the user’s selected profile and data policy. |

## Epic 6. Visual identity, boot animation, UX and community

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Public repository checks | Done | `test_community_files`, `test_docs`, `test_english_readme_and_previews` and `test_hygiene` check required files, links, English guides and previews and public content. [CI](.github/workflows/ci.yml) defines push and PR checks. |
| P1 | Helmet artwork and boot assets | Done | `test_brand_assets` parses both SVGs within budget. `test_artwork` reads generated PNGs and uncompressed ZIP frames at two resolutions. |
| P1 | Device profile registry | Planned | Validate a versioned schema for exact variants, supported builds, recovery instructions, verification date and evidence level. Reject duplicate codenames without variant rules. |
| P2 | Guided CLI and terminal UI | Planned | Render the same dry run in both interfaces. Show optional packs, data loss and AVB changes before a choice. Cancel without side effects. |
| P2 | Contributor onboarding and releases | Planned | Two first-time contributors reproduce checks, submit a profile fixture and validate a recovery guide. Publish the tested revision and distinguish mock results from physical verification. |

See the [research matrix](docs/RESEARCH.md), [contribution guide](CONTRIBUTING.md) and [security policy](SECURITY.md) before proposing a new capability.

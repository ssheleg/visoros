# Contributing to VisorOS Mobile

**Start with curiosity.** You don’t need years of Linux or kernel experience to contribute. Try answering one question with the [guided quickstart](README.md#quickstart). Which chip is inside the sample Hardware Signer? Search for `ESP32`, then compare the result with the [sample inventory](android-configs/sample-registry.json). You can do this offline without a phone.

The guided scripts let you test a device profile or preview a setup today. The built-in agent on the [roadmap](ROADMAP.md) will explain each check and help you choose the next step. A clearer example, a read-only MCP hardware connector or a simulated IoT or robotics workflow all make good first contributions.

For new hardware, describe the proposed behavior in an issue before making compatibility claims. Use [private reporting](SECURITY.md) for vulnerabilities. The [code of conduct](CODE_OF_CONDUCT.md) applies throughout.

## Choose a starting point

| Contribution | Where to start | Evidence to include |
| --- | --- | --- |
| [Phone profile](.github/ISSUE_TEMPLATE/device-profile.md) | [Detection and image checks](scripts/android_host.py) | Cite the upstream device page and recovery procedure. Give the exact variant, ABI, vendor assumptions and partition layout. Add synthetic property fixtures for a match and a near miss. |
| [MCP hardware connector](.github/ISSUE_TEMPLATE/hardware-connector.md) | [Sample inventory](android-configs/sample-registry.json) and [connector policy](android-configs/connectors.example.yaml) | Start with one status read. Document power limits, protocol, permissions, exclusive access and behavior on timeout, unplug and duplicate USB IDs. |
| IoT or robotics workflow | [Hardware and IoT examples](README.md#hardware--iot-expansion-matrix) | Simulate a sensor reading with a timestamp and units. Show how a stale reading or ESTOP prevents a fan command. Leave real actuators disconnected. |
| [Authorized security module](.github/ISSUE_TEMPLATE/feature-request.md) | [Safety policy](SECURITY.md) and [runtime policy](android-configs/agent-runtime.example.yaml) | Specify owner permission, targets, duration and data retention. Test out-of-scope requests, expiry and ESTOP before dispatch and retry on isolated fixtures. |
| Documentation and examples | [Overview](README.md), [architecture](ARCHITECTURE.md) and [device guide](TUTORIAL.md) | Write guides, examples and captions in English. Capture screenshots in English. Keep translations in the user interface as a language setting. Preserve command flags, links, warnings and the distinction between simulated and physical checks. Verify relative links from each document. |

Keep the example YAML files within the JSON subset of YAML. The bundled readers use Python's standard JSON parser. The sample inventory contains public examples only. Use stable aliases such as `board-demo`.

## Run local checks

From the repository root, use Bash, Python 3.9+ and OpenSSL. Run syntax checks on each script individually because Bash treats additional filenames as arguments.

```bash
for script in scripts/*.sh; do bash -n "$script" || exit 1; done
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v
./scripts/visor-doctor.sh --json
```

The [tests](tests/test_kit.py) supply isolated mock tools. Never test a destructive command against a connected phone for a PR. For failure cases assert that the mock received no prohibited write. Doctor requires both `adb` and `fastboot` from [Platform Tools](https://developer.android.com/tools/releases/platform-tools) and returns nonzero if either is missing. [CI](.github/workflows/ci.yml) supplies a stub for both that accepts only `devices` and reports an empty list. This checks the kit on a host without hardware. A real device is required to validate a specific port.

## Before opening a pull request

1. Keep changes focused. Explain the problem, recovery path, tests and remaining gaps in the [PR template](.github/PULL_REQUEST_TEMPLATE.md).
2. Review every added file, including images and metadata. No secrets, real serials, unique board IDs, user paths, private indexes, raw diagnostics or network identifiers. Use `<DEVICE_SERIAL>` and `<SIGNER_ID>` in examples. Use synthetic data even for negative tests.
3. Keep ROMs, APKs, firmware, generated archives, caches and model weights outside the contribution. Link to the publisher and document verification.
4. Preserve explicit write consent, codename and SHA-256 checks, signal handling and safe defaults. No unauthorized offensive exploits, covert collection, permission bypasses or uncontrolled RF transmissions.
5. Update the relevant docs. State exactly what you tested on a device and what you simulated. Report ordinary problems with a [sanitized bug report](.github/ISSUE_TEMPLATE/bug-report.md).

Submit only work you can license under the [MIT license](LICENSE). Retain upstream notices for attributed materials.

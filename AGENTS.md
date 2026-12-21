# AGENTS.md - VisorOS Mobile (ssheleg/visoros)

Guide for AI agents and contributors working in this public open-source repository.

## Repository Map

- `scripts/` - Host and device automation scripts:
  - `detect-device.sh`, `provision-visor-android.sh`, `wipe-and-flash.sh`, `visor-linux-setup.sh` - Device detection, Linux host setup, and provisioning/flashing helpers.
  - `android_host.py`, `build-bootanimation.py` - Python host helpers and boot animation builder.
  - `visor-mode.py`, `visor-mode.sh` - Model-Matrix runtime profile switcher (`standard` / `unlock`).
  - `visor-doctor.py`, `visor-doctor.sh` - Host/environment health diagnostics (`--json` output).
  - `visor-registry.py` - Local device registry helper.
- `android-configs/` - Example templates and host rules:
  - `agent-runtime.example.yaml` - Model-Matrix profile and selectable model routing template.
  - `connectors.example.yaml` - Generic MCP and upstream orchestrator connector configuration template.
  - `sample-registry.json` - Sample device registry schema.
  - `fdroid-apps.txt` - Open-source Android package list.
  - `udev-visor-devices.rules` - Linux udev rules for supported USB devices.
- `docs/` & root docs - `README.md`, `README-RU.md`, `ARCHITECTURE-RU.md`, `TUTORIAL-RU.md`, `ROADMAP.md`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/RESEARCH.md`.
- `tests/` - Automated test suite (`test_kit.py`).

## Required Verification Commands

Run all three checks before committing or pushing changes:

```bash
bash -n scripts/*.sh
python3 -m unittest discover -s tests
./scripts/visor-doctor.sh --json
```

## Model-Matrix Invariants (`standard` <-> `unlock`)

- `scripts/visor-mode.py` selects only between the declared `standard` and `unlock` runtime profiles from `agent-runtime.yaml` (or `android-configs/agent-runtime.example.yaml`).
- **Never resolve or print provider secret values**: profile routing references environment variable names (`endpoint_env`, `api_key_env`) only.
- **Mode switching never weakens OS or hardware privileges**: switching to `unlock` changes model routing only; device allowlists, confirmation gates, and hardware safety boundaries remain identical in both modes.

## ESTOP & Root-Privilege Rules

- **Fail-closed ESTOP**: `visor-mode.py` and active scripts check `ESTOP_PATHS` (default: `~/.hermes/ESTOP:~/.config/visor-android/ESTOP`). If any ESTOP flag exists or cannot be inspected safely, mode switches and active operations must halt immediately.
- **Owned devices only**: Root `chroot`, `adb`, `fastboot`, and flashing flows are strictly for devices explicitly owned and configured by the operator.
- **Dry-run by default**: Destructive or flashing operations must default to safe inspection/dry-run behavior unless explicitly confirmed by the operator.

## Generic MCP & Upstream-Orchestrator Connector Contract

- External orchestrators and MCP clients integrate through the generic connector schema in `android-configs/connectors.example.yaml`, machine-readable diagnostics (`./scripts/visor-doctor.sh --json`), and the registry schema (`android-configs/sample-registry.json`).
- Optional physical signing devices integrate via a generic `Hardware Signer` (`hw-signer`) interface without hardcoding vendor-private or personal identifiers.

## Public Repository Hygiene

- Keep this repository strictly public-safe: never commit personal filesystem paths, device serial numbers, API keys, credentials, or private infrastructure endpoints.
- Every push must pass the local `pre-push` hygiene check cleanly without workarounds.

# Security policy

## Report a vulnerability privately

Use [Report a vulnerability on GitHub](https://github.com/ssheleg/visoros/security/advisories/new) for VisorOS Mobile. Include the revision, affected command, OS family, expected safety check, observed impact and a minimal reproduction with dummy data. A mock transport trace is ideal. Never attach credentials, actual device identifiers, firmware dumps, location history or private logs.

If GitHub private reporting is unavailable, ask a maintainer to enable private reporting in a public issue **without disclosing the vulnerability**. Coordinate a fix, regression test and disclosure date with the maintainers before publication. Report upstream OS and firmware defects directly to the respective project.

## Authorized use only

Operate only on equipment and networks you own or have explicit permission to test. Record the permitted targets, actions, time window and stop procedure. Obtain separate approval for RF transmission, USB behavior changes and any collection of location or third-party data. Local radio, privacy and safety rules apply even on your own equipment.

Keep diagnostics passive by default. Isolate the bench, limit current, verify voltage and use a physical power disconnect appropriate to the load. Do not connect safety-critical equipment. Avoid interference, credential collection, traffic interception, unsolicited input and data collection outside scope. If the target changes, permission expires or the connection becomes ambiguous, stop.

## What ESTOP covers

Create a stop flag **in the environment running the tool**. A host and a phone, or Termux and its Linux guest, can have different home directories.

```bash
mkdir -p "$HOME/.config/visor-android"
touch "$HOME/.config/visor-android/ESTOP"
./scripts/visor-mode.sh status --json
```

The default locations are `~/.config/visor-android/ESTOP` and `~/.hermes/ESTOP`. Either flag is sufficient. Verify `ACTIVE` locally. An explicit `ESTOP_PATHS` overrides these paths for the mode tool and its doctor check only.

| Component | Behavior with a stop flag |
| --- | --- |
| [Mode selector](scripts/visor-mode.py) | Blocks entry to `unlock` and reloads. Reading status and returning to `standard` without reload remain available. Unreadable flag state is treated as stopped. |
| [Doctor](scripts/visor-doctor.py) | Reports stop state and withholds `adb_ready`. A healthy kit can still be stopped. |
| [Linux setup and generated HTTPS launcher](scripts/visor-linux-setup.sh) | Setup checks at entry and before wrapped commands. The generated server returns HTTP 503 on new file requests. |
| [Host flashing and provisioning](scripts/android_host.py) | These independent tools do **not** consult ESTOP. Provisioning can write unless `--dry-run` is supplied. Flash writes require `--apply`. |

**A file flag cannot cut power, undo writes or interrupt an in-flight flash.** Keep an independent physical stop for actuators. Follow the manufacturer's recovery instructions for a failed flash. Resume only after local inspection, removal of the applicable flags by an authorized operator and a fresh status check. Never replay a queued write automatically.

## Rules for future connectors

The [runtime policy](android-configs/agent-runtime.example.yaml) is a design contract. Require a clear stop state at both ends before dispatch, retry and I/O. Deny unknown state, cancel pending actions and require fresh authorization after a stop. A voice prompt or model response cannot grant permissions. Keep shell access and public listeners disabled. Never expose signing operations, PINs, protected storage or irreversible chip settings to an agent.

Before any OS change verify the exact codename, variant, bootloader, partition layout, publisher signature and SHA-256. A digest only identifies bytes. Preserve a tested recovery route and current backup. Changes to vbmeta can disable Verified Boot protections. Follow only the device project's relocking instructions.

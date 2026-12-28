# Set up VisorOS Mobile on a spare phone

## Quickstart for the Xiaomi Redmi 9C NFC (`M2006C3MNG` / `angelican`)

**Check access first.** If adb reports `<DEVICE_SERIAL> unauthorized`, USB detection works but the phone has yet to authorize debugging. Verify the computer's key fingerprint on the phone. Replace the serial number with `<DEVICE_SERIAL>` in any published example.

You can keep MIUI for Termux, wallpaper and the catalog. In that case, complete step 1 without enabling OEM unlocking, then skip to step 4. **Steps 2 and 3 erase data.** First make a backup, test a restore, get the stock image for your exact region and review the recovery procedure.

### Step 1. Authorize the computer on the phone

1. Unlock the screen. In **Allow USB debugging?**, verify the computer, check **Always allow from this computer** and tap **Allow**. If the dialog disappears, reconnect the data cable with the screen unlocked.
2. Open **Settings → Additional settings → Developer options**. If hidden, tap **MIUI version** seven times under **About phone**. Enable **USB debugging (Security settings)** to allow settings changes and **Install via USB** for APKs if listed separately. MIUI may require a SIM and account sign-in.
3. Only when replacing the OS, enable **OEM unlocking** and check **Mi Unlock status**. The switch alone does not unlock the bootloader.
4. On a MacBook Pro with Platform Tools installed, run both checks from the kit root.

```sh
./scripts/detect-device.sh
./scripts/visor-doctor.sh
```

Expect `state: device` in the detector and `online` in diagnostics. Check the serial number, `codename`, `platform`, `miui_version`, `abi`, `abi_list`, `abi_list64`, `treble` and `bootloader`. Fields may be empty before authorization. Diagnostics report `unavailable` when the adb server is inaccessible. An `unauthorized` status requires confirmation on the phone. Stop if a different device appears.

### Step 2. Unlock the Xiaomi bootloader only for OS replacement

Sign in to your Mi Account, insert a SIM, turn off Wi-Fi and use mobile data from that SIM. Open **Mi Unlock status → Add account and device**. Wait for confirmation. Power off, then hold Power and Volume Down until Fastboot appears. Connect USB and use the same account in [Mi Unlock for Windows](https://www.mi.com/global/unlock/). A third-party MiUnlockTool exists for macOS/Linux. Use it only after independently verifying its origin and compatibility. If unsure, choose the official client.

**Confirming the unlock triggers a full reset.** Follow any server countdown, typically 72 to 168 hours. Keep the same account and avoid repeating the binding process. After the wait, finish in the client and verify that `fastboot getvar unlocked` reports `yes`. On locked MIUI, `fastboot flashing unlock` cannot replace this process. The script blocks that command for known Xiaomi models. Never use `--force-generic-unlock` on this phone.

### Step 3. Verify the vendor build, partitions and both images

* The stock Helio G35 (MT6765G) profile assumes a 32-bit `armeabi-v7a` userspace with binder64. If Treble, binder64 and system-as-root are confirmed, the candidate is an A/B **vanilla GSI `a64_bvN`**. Check binder and root layout against the installed vendor documentation or Treble Info. The OTA slot count cannot determine the GSI format. Consider `arm64_bvN` only after independently confirming a 64-bit vendor and userspace. Never reuse `angelica` images because the names look similar.
* If you choose a verified ROM specifically for `angelican`, follow its own instructions. This example applies only to a GSI.
* Check signatures and published SHA-256 digests for the original archives. Extract `images/vbmeta.img` from a compatible fastboot ROM for the same region and vendor version. Extract `system.img` from the GSI. Verify both extracted file digests. If the publisher signed only the archive, record the digests after extracting from the verified archive. A locally computed hash alone cannot establish provenance.
* In fastboot, check `fastboot getvar product`, `fastboot getvar unlocked` and `fastboot getvar is-logical:system`. If the last returns `yes`, run `fastboot reboot fastboot` and confirm that `fastboot getvar is-userspace` reports `yes` (fastbootd). Run the detector again. Check partition size and confirm that **both** partitions can be written in that mode. Stop if the layout is unknown, vbmeta and system require different modes, or a verified procedure is unavailable.

In Bash on the Mac, specify the directory containing the verified files. Enter the two previously verified digests when prompted.

```bash
cd_images="$HOME/Downloads/angelican"
shasum -a 256 "$cd_images/system.img" "$cd_images/vbmeta.img"
read -r -p 'SHA-256 system.img: ' SYSTEM_SHA
read -r -p 'SHA-256 vbmeta.img: ' VBMETA_SHA
gsi=(--mode gsi --expected-codename angelican
     --image "$cd_images/system.img" --sha256 "$SYSTEM_SHA"
     --vbmeta "$cd_images/vbmeta.img" --vbmeta-sha256 "$VBMETA_SHA")
./scripts/wipe-and-flash.sh "${gsi[@]}" --dry-run
```

Check the serial number and the entire plan. The first write, `fastboot -s SERIAL --disable-verity --disable-verification flash vbmeta vbmeta.img`, disables AVB/dm-verity and weakens boot protection. Next come the system write and the `-w` data wipe. Stop if the model or build requires a different AVB sequence. A failure after the first write can leave the phone without a working OS.

**Proceed only after verifying the plan and accepting data loss.** Run this separate command in the same Bash session.

```bash
./scripts/wipe-and-flash.sh "${gsi[@]}" --apply
```

On failure, stop and consult the recovery plan. After complete success, reboot according to the build instructions. Never relock the bootloader on a GSI. After the reset, repeat debugging authorization from step 1.

### Step 4. Prepare Android, Alpine and the artwork

On the Mac, preview the plan before running the installation command. The last line generates artwork locally on the Mac.

Use the [provisioning command](README.md#quickstart) with `--push-linux-setup --push-runtime --dry-run`. Confirm the target and file list before repeating without `--dry-run`.

```sh
./scripts/build-bootanimation.py --wallpaper visor-wallpaper.png
```

Install the packages marked `MANUAL`. Use one signing source for Termux, Termux:API and Termux:Widget. Without local APKs the script lists apps and transfers the requested files. It never downloads applications. In Termux, grant access to shared storage and move the verified files into a private directory.

```sh
termux-setup-storage
mkdir -p "$HOME/visor-kit"
cd "$HOME/visor-kit"
# Copy only the verified setup files from the transfer folder in Downloads into this directory.
bash visor-linux-setup.sh --distro alpine --dry-run
bash visor-linux-setup.sh --distro alpine
proot-distro login alpine
export PATH="$HOME/.local/bin:$PATH"
visor-mode.sh status
```

**Without root**, transfer `visor-wallpaper.png` to Pictures, then choose **Set as wallpaper** in the gallery for the home and lock screens. Leave the center of the launcher clear and add the Termux widget. **With Magisk already installed**, first check whether this Android build reads the ZIP and which path takes priority. On a supported build, put `bootanimation.zip` in a verified module that can be disabled. Mirror the path, for example `system/media/bootanimation.zip` with mode 0644. Install through Magisk and keep a way to disable the module from recovery. Never overwrite the system file directly. MIUI may use its own theme. The frame ZIP contains only animation assets and cannot serve as firmware or an installable module.

### Step 5. Connect models, the Mac and voice controls

The kit implements profile selection and stop checks. The [policy](android-configs/agent-runtime.example.yaml) and [connector templates](android-configs/connectors.example.yaml) specify requirements for a separately installed orchestrator and adapters. Templates alone cannot open ports, activate subscriptions or start voice recording.

1. Connect the MacBook Pro and Android phone via Tailscale or WireGuard. For Tailscale, choose `100.x.y.z` addresses from your tailnet and allow only the required peers and gateway port. For WireGuard, use private tunnel addresses and precise routes. Keep router ports closed. Android allows one active VpnService per profile. With Tailscale active, move DNS filtering to the exit node, disable the local RethinkDNS VPN or use AFWall+ with root. Verify that traffic stops on tunnel failure, including IPv6.
2. Store credentials separately in KeePassDX. For OpenRouter, check availability and prices for `deepseek/deepseek-v4.1-flash-1214` (commands) and `deepseek/deepseek-v4-pro-0813` (plans). Set `OPENROUTER_BASE_URL` and `OPENROUTER_API_KEY` only in the adapter process environment. For a private environment file use `umask 077`, directory mode 700 and `chmod 600` on the file. Keep credentials out of shared storage, Git, shell history and diagnostic logs. Start with a public task under a spending limit.
3. For Mac Host Model Bridge, set `VISOR_BRIDGE_URL` and `VISOR_BRIDGE_AUTH` in the adapter environment. For a Custom OpenAI-Compatible Endpoint, use `VISOR_CUSTOM_URL` and `VISOR_CUSTOM_AUTH`. In a private template copy, map the alias to a real model on the gateway or replace it in both the profile list and route table. Pass that copy with `--config`. Verify the selection from the kit root on the Mac.

```sh
./scripts/visor-mode.sh models --json
./scripts/visor-mode.sh set standard
./scripts/visor-mode.sh set unlock --model mac-host/default --dry-run
./scripts/visor-mode.sh set unlock --model custom/openai-compatible
./scripts/visor-mode.sh status --json
./scripts/visor-mode.sh set standard
```

In Alpine, use `visor-mode.sh` without the `./scripts/` prefix. Change the profile where the orchestrator runs. The Mac and guest keep independent state files. For reloads, provide `--reload-cmd` with the path to your verified local handler. Otherwise, check `reload_needed`. The `unlock` mode changes model selection only.

4. On the Mac, sign in separately to Codex CLI, Claude Code or Cursor using each client's OAuth flow. Check subscription access and working directory permissions. Keep sessions on the Mac. For heavy tasks, pass only the approved request through an authenticated proxy to Mac Codex or Ollama. Bind Ollama itself to loopback.
5. For the Inbound OS Connector, bind the gateway only to the tunnel address. Use HTTPS with mandatory client verification for MCP. Restrict SSH to a fixed command without shell access or forwarding. Initially allow only `registry.stats`. Verify rejection outside the network, without authentication and during ESTOP before adding methods.
6. In Termux run `pkg install termux-api`, grant microphone access and test `termux-tts-speak "Ready"`. Place your adapter's trusted executable push-to-talk handler in `~/.shortcuts/` and select it in Termux:Widget. The handler must check ESTOP, run `termux-microphone-record` with a time limit, send the completed clip to local whisper.cpp tiny/base, delete the temporary recording, display the recognized action and request confirmation before any write. API speech recognition requires separate consent and public content. Use `termux-tts-speak` for responses. Without an adapter, limit testing to text-to-speech.
7. In the same environment, create the local flag with `mkdir -p ~/.hermes && touch ~/.hermes/ESTOP`. Check `status` and verify that `set unlock --dry-run` fails. Before resuming, investigate the stop, remove **only the local flag you created** and check for `CLEAR`. The second flag works independently. Verify that the widget and guest see the same stop policy.

### Step 6. Use USB devices and the registry

* **Hardware Signer.** The Redmi has a micro-USB port. For a USB-C device use a compatible OTG adapter at the phone and a USB-C data cable. Run `termux-usb -l` and check for `303a:1001`. If you have a verified `hw-signer/pwa` client, run `visor-pwa`, open the trusted HTTPS endpoint at localhost:8443 and check Sui, Aptos and Cyrillic with public examples. **Keep firmware, PIN, kc and eFuse untouched.** Never run esptool against the Hardware Signer.
* **Flipper Zero flipper-demo.** For `0483:5740`, choose a single CDC or RPC client and read status. Release the port before switching clients. The Mac controls bridge access separately.
* **ESP32.** Disconnect other peripherals and verify the board, USB bridge and tty. On your own development board, start with `esptool version` and follow section 8 to read the identifier.
* **Offline catalog.** Export approved fields from public JSON, then verify the count and search offline. The full registry target is 221 entries. The sample contains five.

```sh
./scripts/visor-registry.py --index android-configs/sample-registry.json export-sanitized registry.json
./scripts/visor-registry.py --index registry.json stats
./scripts/visor-registry.py --index registry.json search ESP32
```

### Step 7. Check what has been verified

| Level | Result |
|:--|:--|
| USB example | `M2006C3MNG` may present USB ID `2717:ff08`. The ID cannot establish adb authorization. Check the current state with the detector. |
| Tests and mocks | Checks cover MIUI properties, GSI recommendations, rejection cases, command order, the archive and wallpaper, profiles, ESTOP and diagnostics. See [verification status](#verification-status). |
| On-screen access required | After accepting **Allow USB debugging?**, read properties and verify installation. Replacing the OS also requires Mi Unlock, a backup, verified images and confirmed partition layout. Tests cannot establish a successful physical flash. |

## Reference for other Android models

Identify the device first. Decide whether to erase it only after verifying the backup, recovery path and image compatibility. Choose one OS installation path. Never run them in sequence.

## 1. Prepare the MacBook Pro and phone

Install [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) for macOS and add the extracted directory to PATH. You need Bash, Python 3.9 or later and a SHA-256 utility. The [Android SDK Build Tools](https://developer.android.com/tools/releases/build-tools) include `aapt` and `apksigner` for checking local APKs. Verify the environment from the project root.

```sh
python3 --version
adb version
fastboot --version
command -v shasum || command -v sha256sum
python3 -m unittest discover -s tests -v
```

Back up your photos, documents and application data with supported tools. Restore several files separately to verify the backup. Plan for second-factor migration, eSIM transfer and account access after reset. Remove reactivation protection through the official owner process. Charge the phone, prepare the factory recovery procedure and use a working USB-C data cable with the right connector for your phone. Disconnect other phones and emulators.

## 2. Identify the model

In phone settings, open **About phone** and tap the build number seven times. Enable USB debugging in **Developer options**. Authorize only your own Mac.

```sh
adb devices
./scripts/detect-device.sh
./scripts/detect-device.sh --json
```

Record `codename`, `model`, `manufacturer`, `abi`, `treble`, `vndk`, `ab`, `dynamic_partitions` and `bootloader` locally. Compare with the markings on the device. Keep the serial number private. Start with Android running because fastboot exposes fewer properties.

* For `unauthorized`, unlock the screen and confirm debugging. For `offline`, check the port, cable and connection mode.
* Without a device, text mode exits with code 2. JSON reports `mode: none` and a hint. With multiple devices the script refuses to choose.
* Unknown bootloader status blocks writes. A carrier variant may lack OEM unlocking even when the model matches.

## 3. Choose and verify an image before resetting

Compare the [selection matrix](ARCHITECTURE.md) with the project's current instructions. Download files outside the repository. Keep recovery instructions and a backup on the Mac. Verify file provenance, the project's signature and the checksum from a trusted publication.

| Path | Source and installation |
|:--|:--|
| GrapheneOS | Check [supported devices](https://grapheneos.org/faq#supported-devices) and use the [Web Installer](https://grapheneos.org/install/web) or [CLI](https://grapheneos.org/install/cli). Follow the entire official process, including signature verification and relocking where required. Never pass the outer archive to `--mode factory`. |
| LineageOS | Locate the exact device in the [directory](https://wiki.lineageos.org/devices/) and open **Install**. Check firmware, required boot partitions, recovery and ZIP. Choose a build without GApps. Recovery may live in boot or vendor_boot, which rules out this kit's recovery mode. |
| Project Treble AOSP GSI | Compare the [GSI catalog](https://developer.android.com/topic/generic-system-image/releases) with the specific port's documentation. Choose vanilla without GApps and check ABI, root layout and VNDKLite. A common ARM64 A/B label is `arm64_bvN`. The label `arm64_bgN` indicates GApps. Verify AVB and fastbootd requirements. |
| Native Linux | Check the [postmarketOS port](https://wiki.postmarketos.org/wiki/Devices) or [Mobian](https://wiki.mobian-project.org/) and the modem, audio, display and USB status. Follow the port's guide. Android GSIs are unsuitable here. |

This example uses an extracted `system.img` with its own published checksum. Substitute your paths and exact codename. The checksum file may contain a single line of 64 hexadecimal digits or lines in `SHA256  filename` format.

```sh
IMAGE="$HOME/Downloads/system.img"
SUM="$HOME/Downloads/system.img.sha256"
CODE="replace_with_verified_codename"
shasum -a 256 "$IMAGE"
```

Verify against an independent source. Archive and extracted file checksums differ. If only the archive checksum is published, verify it and the signature first, then extract the file and record its local digest to detect later changes. A local hash without initial verification cannot establish authenticity.

## 4. Unlocking and factory reset

**Unlocking alone can erase all data.** For an official installer, follow its instructions on when to unlock. For manual installation, enable OEM unlocking if supported. Check that only one phone remains connected.

```sh
adb reboot bootloader
fastboot devices
fastboot getvar product
fastboot getvar unlocked
./scripts/detect-device.sh
```

If device documentation calls for `fastboot flashing unlock`, the script can run that operation separately. This Bash example assumes a compatible GSI path. Stop if the codename or digest differs.

```bash
flash_args=(--mode gsi --expected-codename "$CODE" --image "$IMAGE" --sha256-file "$SUM")
./scripts/wipe-and-flash.sh "${flash_args[@]}" --unlock-bootloader --dry-run
```

Proceed only with a **locked** bootloader, a verified plan and acceptance of data loss.

```bash
./scripts/wipe-and-flash.sh "${flash_args[@]}" --unlock-bootloader --apply
```

Confirm on the phone screen. The script exits without flashing. After the reset, return to the bootloader, repeat device identification and verify `unlocked` status. Remove the unlock flag. If the manufacturer requires another procedure, follow its instructions.

To reset without changing the OS, use **Factory reset** in Settings or **Wipe data / Factory reset** in recovery. From a running, authorized Android system, `adb reboot recovery` enters recovery. This reset clears user data and retains the system image. For recovery-based installation, run **Format data** only at the step specified by the OS developer.

## 5. Write the verified image

Use the GSI path only if model-specific instructions permit writing `system` through fastboot. Dynamic partitions usually need userspace fastbootd. If required, run `fastboot reboot fastboot` from the bootloader and verify that `fastboot getvar is-userspace` returns `yes`. Stop on an unknown layout. The script neither rebuilds the super partition nor changes the active slot. Changing AVB requires both explicit vbmeta parameters.

```bash
./scripts/detect-device.sh
./scripts/wipe-and-flash.sh "${flash_args[@]}" --dry-run
```

Verify the serial number, codename and `flash system` target. Reconfirm the recovery path before writing and wiping.

```bash
./scripts/wipe-and-flash.sh "${flash_args[@]}" --apply
```

After the GSI write and reset succeed, run `fastboot reboot` unless the device guide specifies further steps. First boot may take several minutes. On failure, record the error code and failed step. Never repeat a wipe blindly. If writing succeeded but reset failed, the system may already have changed. Return to the recovery guide.

| Mode | What `--apply` does |
|:--|:--|
| `gsi` | With `--vbmeta` and `--vbmeta-sha256`, first writes vbmeta with verification disabled. Runs `fastboot flash system` for the extracted .img, followed by `fastboot -w` only if writing succeeds. |
| `factory` | Runs `fastboot -w update` for a compatible inner ZIP containing android-info.txt and boot.img. OTA packages, outer ZIPs and manufacturer installers are incompatible. Structure checks alone cannot confirm compatibility. |
| `recovery` | Runs only `fastboot flash recovery` for a verified separate partition of sufficient size. Boot directly into recovery using the device guide. If sideload is required, select **Apply update / ADB** and run `adb sideload "$HOME/Downloads/lineage.zip"` with the verified ZIP. Reset separately. |

You may replace `--sha256-file "$SUM"` with `--sha256 "$EXPECTED_SHA256"` using a previously verified value. The default is a plan. In adb mode only preflight checks and instructions for entering the bootloader are available. The script checks the target serial number and state before each write. Matching the phone's codename cannot prove file compatibility. Never relock the bootloader on an unsupported build.

## 6. Provision Android

After first boot, configure the lock screen and updates. Re-enable USB debugging and authorize the Mac. Review the plan before applying it.

Run the [provisioning command](README.md#quickstart) with `--dry-run --push-linux-setup --registry-export android-configs/sample-registry.json`. Check the target and file list, then repeat without `--dry-run`.

The command checks installed packages. For each missing package, it prints `MANUAL`, the identifier, purpose and source from the [app list](android-configs/fdroid-apps.txt). Install F-Droid, then obtain Termux, Termux:API and optionally Termux:Boot from a single signing source. Obtainium can install apps from developer repositories. Serial USB Terminal is an optional proprietary application. GrapheneOS already includes Vanadium.

* For local installation, add `--apk-dir "$HOME/Downloads/visor-apk"` and use `package.id.apk` filenames. Compare each APK signer's fingerprint with the publisher's using `apksigner verify --print-certs`. The script checks the package ID using aapt. Publisher verification remains your responsibility. Split APKs are unsupported.
* `--skip-apk` skips applications. `--skip-hardening` preserves settings. `--push-linux-setup` transfers four Linux files. Adding `--push-runtime` transfers both profile switcher files and the connector template. `--registry-export` sends only the separately refiltered JSON index.
* Settings reduce animations and disable keeping the screen awake while charging, automatic USB audio routing and application error reporting. Effects vary by build. Disabled DNS switches to automatic. Strict mode is preserved. For strict DoT, add `--dns-host` with a verified DNS hostname for a reachable provider.
* Use `--disable-feedback` only when the package is present and you intend to disable `com.google.android.feedback` for user 0. Restore it with `adb shell pm enable --user 0 com.google.android.feedback`. System dependencies and updates stay enabled.

Check the result. Settings write permissions vary by firmware.

```sh
adb shell settings get global private_dns_mode
adb shell settings get global stay_on_while_plugged_in
adb shell find /sdcard/Download/ -name visor-linux-setup.sh
```

When finished, disable USB debugging and revoke unneeded authorizations. Restore charging as the default USB mode. For OTG, the phone switches to the host role.

## 7. Set up Linux

In Termux, grant access to shared storage with `termux-setup-storage`. Copy the files into a private directory and verify their origin before execution. Never run scripts directly from shared storage. Package installation requires network access and free space on the phone.

```sh
mkdir -p "$HOME/visor-kit"
cd "$HOME/visor-kit"
# Copy only the verified setup files from the transfer folder in Downloads into this directory.
bash visor-linux-setup.sh --mode proot --distro debian --dry-run
bash visor-linux-setup.sh --mode proot --distro debian
proot-distro login debian
```

For Alpine, substitute `alpine` for `debian`. The installer expects proot-distro with install and login commands, the selected distribution aliases and bind support. For a rooted chroot, prepare your own guest rootfs with /dev, /proc and /sys access and copy the kit inside. In the running guest as root, run `bash visor-linux-setup.sh --mode chroot --distro debian --dry-run`. After verification, repeat without `--dry-run`. Never run the guest installation on the host.

Inside Linux, use the export command printed by the installer to include both the tool directory and the Python environment. For the registry alone, the following is sufficient.

```sh
export PATH="$HOME/.local/bin:$PATH"
visor-registry.py stats
python3 -m pip --version
esptool version
```

Existing configuration and index files are preserved. For first-time hw-signer CLI setup, place a trusted local `hw-signer-*.whl` wheel and all dependencies beside the script in the private directory. The installer skips the CLI when the wheel is absent. PWA client files are distributed separately.

On a Linux host running udev with a plugdev group, check the file with `udevadm verify android-configs/udev-visor-devices.rules` if the installed version supports verify. After validation, install the rules on that host and reconnect the peripherals.

```sh
sudo install -m 644 android-configs/udev-visor-devices.rules /etc/udev/rules.d/70-visor-devices.rules
sudo udevadm control --reload-rules
```

In a proot guest, Android handles per-device USB permissions. The udev rules apply only on the Linux host.

## 8. Everyday workflows

### Hardware Signer over USB-C OTG

Connect only `hw-signer-1`. In Termux, list devices with `termux-usb -l`. In Linux with USB passthrough, use `lsusb`. Expect `303a:1001`. If the device receives power without enumerating, replace the charge-only cable with a data cable and test OTG with another safe device. Use a compatible powered hub if power is unstable.

If you installed the client separately, check the guest CLI with `hw-signer --help`. Use only a verified protocol 5 status read. A Termux file descriptor cannot directly replace a tty path. Use a compatible adapter. **Leave Hardware Signer firmware, PIN, the kc partition and eFuse untouched.** Never direct esptool commands at this device.

Put verified static client files including index.html in the guest's `~/hw-signer/pwa`. Store only public files there and exclude symlinks. Start `visor-pwa` and open `https://localhost:8443` on the phone. The self-signed certificate lasts 90 days. Trust requires a separate step. Verify the fingerprint locally and use a browser-trusted context. Never disable TLS verification. The server listens only on loopback. LAN access requires a separate secure server with a correct SAN and access control.

Verify that navigator.serial or navigator.usb is available and that the browser requests permission to select the device. Web Serial at 115200 baud on Android depends on browser support. The WebUSB CDC fallback requires an available interface. If both APIs are unavailable, use a compatible local adapter. Check BTC, ETH, SOL, Sui, Aptos and Cyrillic rendering with public examples without signing any transactions.

### Flipper Zero

For `flipper-demo`, expect `0483:5740` and official firmware 1.5.1. Over OTG, select USB CDC and use the standard read-only information command in either CLI or RPC. Allow only one client to own the port. Use normal pairing for Flipper Mobile. Before testing `Flipper Host Bridge` compatibility, release the port and verify the profile. The kit never connects to the bridge automatically.

### ESP32 boards and Watch

Use only your own development board. Physically disconnect the Hardware Signer and all other CDC devices. Verify the selected port after reconnecting and check the chip marking. This example assumes Linux with a real tty, an ESP32-DevKitC-V4 and your own standard ESP-IDF test build with a merged image starting at address 0.

```sh
PORT=/dev/ttyUSB0
esptool --chip esp32 --port "$PORT" flash-id
```

Write and open the monitor only if the build map specifies start address 0, the image is compatible and its checksum is verified.

```sh
esptool --chip esp32 --port "$PORT" write-flash 0x0 ./blink-merged.bin
python3 -m serial.tools.miniterm "$PORT" 115200
```

For ESP32-S3 or ESP32-C6, choose `esp32s3` or `esp32c6` respectively and use the matching files and addresses. Watch needs a Waveshare ESP32-S3-Touch-AMOLED-2.06 build with the correct display and memory settings. For MicroPython, close the monitor and run `mpremote connect "$PORT" repl`. In proot without a tty, use an adapter compatible with the selected tool. This setup excludes Wi-Fi Marauder modes.

### Search the registry

In the guest, the CLI reads `registry.json` in the kit configuration directory by default. To test on a Mac, run these commands from the project root.

```sh
export VISOR_REGISTRY_INDEX=android-configs/sample-registry.json
./scripts/visor-registry.py stats
./scripts/visor-registry.py search watch
./scripts/visor-registry.py show hw-signer-1
./scripts/visor-registry.py --index "$VISOR_REGISTRY_INDEX" export-sanitized public-copy.json
```

The output file must be new. When moving a working index, use only a public source. Compare `total` with the 221-entry target and verify several IDs and fields before transfer. The sample should report 5.

### Planning and emergency stop

Review the [template](android-configs/agent-runtime.example.yaml). The installer saves it as `agent-runtime.yaml` in the kit configuration directory. It describes a policy. The kit supplies no running daemon. Keep external backends disabled until a verified adapter is connected. During integration, test local search and rejection under ESTOP first, then the budget, then a public request.

The proposed OpenRouter configuration uses DeepSeek V4 Pro for architecture and V4.1 Flash/Lite for quick requests and fallback. Codex CLI, Claude Code and Cursor require separate sign-ins and plan checks. Isolate local llama.cpp and Ollama from the network. The sample limits are USD 0.20 per session and USD 1 per day. See the [routing and stop policy](ARCHITECTURE.md) for implementation boundaries.

To test a local stop in the Linux guest, first check both flags. If either is already present, preserve it and investigate the stop. Otherwise create a test flag. Running setup again should return exit code 3. Registry reads should still work.

```sh
mkdir -p "$HOME/.hermes"
touch "$HOME/.hermes/ESTOP"
visor-registry.py stats
```

Remove only your own flag after investigating the stop. An independent `ESTOP` flag in the kit configuration directory can also stop operations. The installer neither creates nor removes it.

### Network isolation

Choose WireGuard or Tailscale. Check the MacBook Pro route, tailnet permissions and chosen exit node. Where the client and OS support them, enable always-on VPN and block connections outside it. Briefly disconnect the tunnel and check for IPv6 and DNS leaks. RethinkDNS and NetGuard may compete with the VPN for one interface. Verify which services are active. A rooted device can also use AFWall+.

Review installed apps, diagnostics, private DNS, updates, cloud synchronization and browser telemetry. For offline use, enable airplane mode and separately switch off Wi-Fi, Bluetooth and tethering. Check that the OTG hub has added no network interface.

## Verification status

**Verified with tests and mocks. Downloading and flashing the base image requires a connected Android device or its exact model.**

| Check | Evidence |
|:--|:--|
| Xiaomi, MIUI, vbmeta and Mi Unlock | `test_unauthorized`, `test_angelican`, `test_vbmeta_preflight`, `test_vbmeta_order`, `test_xiaomi_unlock` |
| Artwork, profiles and diagnostics | `test_artwork`, `test_profiles`, `test_reload_and_stop`, `test_doctor`, `test_connectors` |
| Bash syntax, script execution and installation modes | `test_shell`, `test_setup` |
| Pixel, LineageOS, Treble, fastboot and missing device | `test_pixel`, `test_lineage`, `test_treble`, `test_fastboot`, `test_no_device` |
| Pre-write rejection, sequencing, failure and unlocking | `test_wrong_hash`, `test_wrong_device`, `test_missing_image`, `test_plan`, `test_apply`, `test_modes`, `test_locked`, `test_stop_after_failure` |
| Packages, file transfers and DNS with mocks | `test_provision`, `test_strict_dns` |
| Local search, export, filtering and 221 synthetic entries | `test_registry`, `test_yaml_redaction`, `test_public_only` |
| Rule structure, template, links and file scanning | `test_udev`, `test_policy`, `test_docs`, `test_hygiene` |

The [test suite](tests/test_kit.py) never downloads an OS. Physical validation still requires SKU and build selection, unlocking, recovery, boot, modem, camera, power, USB, APK and Linux installation, TLS trust, PWA behavior and radios. Test the real index, Linux udev, external models, budgeting, hardware ESTOP, VPN and network leaks separately. The exact model helps select an image. Writing it requires the phone itself.

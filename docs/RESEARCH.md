# VisorOS Mobile research and competitive analysis

**2025 to 2026 review · 21 December 2026**

A spare phone can be useful before anyone unlocks it. The shortest path is a local hardware catalog and a Linux shell. The next step depends on the work. A sensor reader needs access to a device, a remote assistant needs a trusted peer, and replacing the OS requires a recovery plan. These permissions should remain independent.

This review compares upstream documentation and project descriptions with the [current kit](../README.md). Community observations come from supplied 2026 Reddit summaries. The links to Reddit are search leads because the original threads could not be independently retrieved. Treat these reports as examples of demand. They establish neither adoption rates nor verified compatibility.

## Reproducing a Google-free setup

The [r/degoogle discussion notes](https://www.reddit.com/r/degoogle/search/?q=dotfiles&restrict_sr=1) describe spare phones running GrapheneOS or LineageOS, F-Droid and an open-source-only app selection. The useful engineering detail is how the setup survives a reset. Versioned dotfiles and short instructions give a person or AI assistant something concrete to review and update. Cross-device file transfer and clipboard sharing with a Linux computer restore everyday conveniences.

For VisorOS, keep a public package list, the reason for each permission and a small set of idempotent setup steps. Review generated changes as diffs. Keep accounts, clipboard contents and pairing data out of dotfiles. Allow a user to send one file or clipboard selection to a paired computer, with background sync off by default. [KDE Connect](https://kdeconnect.kde.org/) is a useful reference. The [current catalog](../android-configs/fdroid-apps.txt) lists package sources and includes an optional proprietary terminal. An OSS-only profile must exclude it.

## Which side of the screen runs the agent?

| Community lead | Reported workflow | Implication |
| --- | --- | --- |
| [r/termux](https://www.reddit.com/r/termux/search/?q=agent%20adb&restrict_sr=1) | A phone hosts an agent that interprets screen XML and uses wireless ADB or an accessibility service for interaction. | UI trees can contain private text and instructions from other apps. Prefer narrow local APIs and discard observations after use. |
| [r/hermesagent](https://www.reddit.com/r/hermesagent/search/?q=Hermes%20Pocket&restrict_sr=1) | Mobile clients make a running agent available away from the desktop. Some can also run locally. | Separate the phone interface, tool executor and inference location. A lost connection must leave the local stop usable. |
| [r/BestGitHubRepos](https://www.reddit.com/r/BestGitHubRepos/search/?q=Eta&restrict_sr=1) | Eta illustrates demand for direct OS access. The supplied snapshot reported about 3.7k stars. | Popularity changes over time and says little about isolation. The project page displayed about 3.8k during this review. |

[Termux:API](https://github.com/termux/termux-api) exposes device capabilities to command-line programs. [Android wireless debugging](https://developer.android.com/tools/adb) requires pairing and grants a different level of access. [Hermes Pocket](https://github.com/traveler3022/Hermes-Pocket) describes both local execution and connecting to a server running [Hermes Agent](https://github.com/NousResearch/hermes-agent). [Eta](https://github.com/Mangi-11/Eta) explicitly describes system-level Android access. A mobile client alone tells us little about where a model runs or which process holds authority.

**Design decision.** Start with offline reads at tier 0. Request a specific Android grant for each tier 1 sensor or speech function. Isolate privileged tier 2 adapters from inference, deny arbitrary commands and require local confirmation for a write. Neither screen content nor a voice command can raise a tier. Sandbox adapters with OS permissions. [PRoot](https://github.com/termux/proot-distro) supplies a userspace and shares the host kernel. It cannot provide the whole security boundary. A physical stop must remain usable when the model, UI or network stalls.

## Installer design and the boot chain

[Anarchy Linux](https://github.com/AnarchyLinux/installer) describes itself as “an installer, not a distro.” Its [terminal UI](https://anarchyinstaller.gitlab.io/) and [base options](https://github.com/AnarchyLinux/installer/blob/master/lib/configure_base.sh) separate a minimal install from choices such as development packages and hardened or LTS kernels. On phones, the transferable part is profile selection. Kernel compatibility depends on a specific port and vendor drivers. Offer a minimal CLI plan first, then optional voice, hardware or diagnostics packs. A later TUI can render the same plan.

[Anarchy-Droid](https://github.com/amo13/Anarchy-Droid) guides device detection, ROM selection and optional F-Droid installation. Its documentation describes MD5 or SHA-256 checks depending on source. The [VisorOS flash path](../scripts/android_host.py) requires a SHA-256 match and an exact codename. A separate vbmeta image needs its own digest. Tests `test_wrong_hash`, `test_wrong_device` and `test_vbmeta_preflight` cover refusals. Verify a publisher signature separately. A locally computed checksum alone cannot authenticate a download.

[GrapheneOS installation](https://grapheneos.org/install/cli) documents image verification, bootloader locking and checking the verified boot key. Its [per-app Network and Sensors controls](https://grapheneos.org/features) support a minimal-permission profile. [LineageOS](https://wiki.lineageos.org/devices/) has device-specific instructions, [signed builds](https://wiki.lineageos.org/verifying-builds/) and [separate Google apps](https://wiki.lineageos.org/gapps/). Check controls and relocking support per build. Never assume the GrapheneOS permission model or locking procedure carries over to another ROM.

Android Verified Boot (AVB) checks the boot chain. SHA-256 helps reproduce the selection of exact bytes. They answer different questions. A [Treble GSI](https://source.android.com/docs/core/tests/vts/gsi) may require changes to vbmeta that weaken verification. Make the tradeoff explicit before any write, preserve the stock recovery route and keep the original OS when support is uncertain.

## What NetHunter tiers teach us

The [Kali NetHunter edition matrix](https://www.kali.org/docs/nethunter/) distinguishes Rootless, Lite for rooted phones and the full NetHunter edition with a compatible custom kernel. The [Chroot Manager](https://www.kali.org/docs/nethunter/nethunter-chroot-manager/) illustrates separate root filesystem management. KeX provides a graphical desktop session accessible from a headless installation. Installing a rootfs cannot add missing kernel or radio drivers.

USB Gadget and HID support, Wi-Fi 802.11 monitor mode and injection, Bluetooth Arsenal and CARsenal illustrate how sharply functionality varies with hardware and kernel support. [Wardriving](https://www.kali.org/docs/nethunter/nethunter-wardriving/) combines GPS and Kismet for RF heatmaps with Wi-Fi, Bluetooth including BLE where supported, and optional RTL-SDR sources. A map can expose bystanders' locations and persistent device identifiers.

VisorOS should expose capability checks and opt-in defensive packs. Use synthetic traces for development, keep a local time-limited scope and reject active transmission or device emulation by default. No general offensive suite is proposed. See the [authorized-use policy](../SECURITY.md) for what the current stop flag actually protects.

## Native mobile Linux on 2 to 3 GB phones

The [postmarketOS device matrix](https://wiki.postmarketos.org/wiki/Devices) distinguishes near-mainline ports from downstream vendor kernels. The project site now identifies it as [Nura](https://postmarketos.org/). [Alpine](https://www.alpinelinux.org/about/) uses musl and BusyBox for a small base. A 2 to 3 GB phone is a target for measurement. Desktop choice, drivers and resident inference can dominate memory consumption. Record idle and peak RSS, thermal behavior, suspend and battery drain before recommending a profile.

[Droidian](https://droidian.org/) uses Halium and libhybris to run a Debian-based environment with Android hardware support. The [Ubuntu Touch catalog](https://devices.ubuntu-touch.io/) distinguishes Halium, native and legacy ports. Booting is the first test. USB host power, charging, radio support and resume determine whether a device can operate unattended.

On native Linux, start with udev events and scoped device permissions. On Android, request USB permission through the host instead of assuming guest udev controls the phone. For a headless appliance, test SSH over Tailscale with an explicit peer list, no public listener, local recovery and a network-independent stop.

## Feature Adoption Matrix

Decisions describe product direction. Implementation status is tracked in the [roadmap](../ROADMAP.md).

| Feature | Source ecosystem | VisorOS decision | Rationale |
| --- | --- | --- | --- |
| Reproducible app lists and dotfiles | r/degoogle, F-Droid | Adopt | A reset can be rehearsed from public inputs. |
| Clipboard and file sync | Linux desktops, KDE Connect | Adapt | Transfer only an explicitly selected item to a paired peer. |
| Local tools and remote inference | Termux, Hermes Pocket | Adapt | A small phone can enforce local policy even when inference is remote. |
| Unrestricted screen or shell control | System-level Android agents | Reject | Content visible to a model must never grant it authority. |
| Minimal base and feature packs | Anarchy Installer | Adopt | Preview a small plan before adding dependencies. |
| Guided ROM and app selection | Anarchy-Droid | Adapt | Require trusted SHA-256 and device identity alongside recovery guidance. |
| Verified boot and permission checks | GrapheneOS, LineageOS | Adapt | Track each port's actual guarantees. |
| Capability tiers and rootfs separation | NetHunter | Adopt | Detect support before enabling a pack. |
| Active radio operations and HID emulation by default | NetHunter full edition | Reject | Diagnostics should remain bounded by lab permission and hardware safety. |
| RF heatmaps | Kismet, NetHunter Wardriving | Adapt | Start with synthetic samples, offline processing and no retained locations. |
| udev hardware events and a small userspace | postmarketOS, Alpine | Adapt | Native Linux and Android expose devices differently. |
| Reuse of vendor hardware interfaces | Droidian, Ubuntu Touch | Adapt | Require a per-port power, resume and USB test before support claims. |

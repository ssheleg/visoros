# Visor Home | Console design review

Reviewed 28 December 2026. This is a set of design decisions and proposed acceptance checks. The references describe their own projects. Phone compatibility, connected accounts and implemented features require separate tests.

## Start with the existing instrument

The [visor artwork](../assets/visoros-logo.svg#L4-L26) uses a dark navy base, cyan glass and pale steel. The [boot drawing](../scripts/build-bootanimation.py#L57-L99) adds range marks and angular lettering. Reuse that vocabulary around a single `visor>` prompt. Give bright cyan to focus and live measurements, reserve amber for stale data and put errors in text. Use fixed-width digits for changing values. Always show the source and observation time. A decorative boot log could easily be mistaken for real telemetry.

## Comparisons and decisions

| Evidence from the source | Decision for Home | Tradeoff |
| --- | --- | --- |
| [Terminal Launcher](https://github.com/iceyio/Terminal-Launcher/blob/main/README.md) lists commands for apps, weather and device state. [KISS](https://github.com/Neamar/KISS/blob/master/README.md) supports prefix searches and promotes frequent choices. | Keep one prompt plus tappable suggestions. Resolve a command or app locally. Show explicit choices for ambiguous names. | A short command vocabulary needs discoverable help. Every routine action also needs a touch path. |
| [Android widget navigation](https://developer.android.com/develop/ui/views/appwidgets/overview) reserves horizontal swipes for Home. Its [widget host](https://developer.android.com/develop/ui/views/appwidgets/host) manages provider bindings. | Swipe horizontally across workspaces. Let each page own vertical scrolling and restore its offset by page ID. Leave a visible tab alternative. | Portable cards work across hosts. Third-party Android widgets require a separate native host and fresh binding after migration. |
| [Plasma Mobile](https://plasma-mobile.org/) offers configurable widgets, colors and typography. [Phosh](https://phosh.mobi/about/) separates the mobile shell from the Wayland compositor. | Put theme, density, ordering and widget definitions in the workspace. Keep display, input and permission handling in the host. | A second renderer needs shared layout fixtures and migration tests. |
| [Home Assistant](https://www.home-assistant.io/voice_control/) distinguishes the assistant profile from its conversation engine and lets users [choose exposed entities](https://www.home-assistant.io/voice_control/voice_remote_expose_devices/). | Give the assistant a name, language and visible engine label. Start with local commands. Expose one source at a time. | Local commands have predictable limits. A future remote engine requires its own consent, disclosure and disconnection path. |

## Three setup passes

1. **Personalize offline.** Offer an empty desk, a daily desk with a clock and notes, a project desk and three independent messaging desks. Preview exactly which pages and cards will be added. Preserve existing pages. Repeating setup must avoid duplicates. Skipping setup leaves a useful home.
2. **Connect one source.** Show what the card reads, where the data travels and how to disconnect. Distinguish an example, a file snapshot, an app shortcut and a live subscription. A missing value stays unknown. Never infer zero from an unavailable feed.
3. **Delegate deliberately.** Match a local intent, preview a proposed change and require confirmation. If the underlying page or selected source changes before confirmation, rebuild the preview. Text inside a note, message or imported metric cannot issue commands. A future model may propose the same bounded actions. Only the host validates and applies them.

## Source boundaries

**Weather and map.** Provide city entry alongside [one-time foreground approximate location](https://developer.android.com/guide/topics/location/permissions). Disclose the requested place or rounded coordinates before a network lookup. The [geocoder](https://open-meteo.com/en/docs/geocoding-api) and [forecast](https://open-meteo.com/en/docs) are separate services. Label the ASCII view with scale and a position marker. A world outline cannot supply street detail. Show units, local forecast time, last update and provider attribution. Check [service terms](https://open-meteo.com/en/terms) before commercial distribution. If access is denied, keep city search usable.

**Projects.** Begin with the [snapshot contract](README.md). A live provider should return one authorized project, stable metric keys, a revision and an observation timestamp. Cache by provider, account and project. A disconnected source clears its cache. A temporary outage preserves a dated result. Export layout choices independently of source permissions.

**Telegram.** The [official Android client supports account switching](https://telegram.org/blog/themes-accounts). [Android app isolation](https://source.android.com/docs/security/app-sandbox) keeps another app's database private. Three launch shortcuts therefore establish no account identity. Show a shortcut as such until the selected client confirms an account. For a future integrated client, use [TDLib authorization and ordered updates](https://core.telegram.org/tdlib/getting-started), separate [database and file directories](https://core.telegram.org/tdlib/docs/classtd_1_1td__api_1_1set_tdlib_parameters.html) for every authorized account and an explicit sign-out per desk. Keep previews hidden by default. Keep messages, counts and account identities outside assistant inputs, exports and logs. Review [Telegram API terms](https://core.telegram.org/api/terms), particularly sections 1.3 to 1.5 and 2.1, before shipping any client.

## Upgrade without losing the workspace

Android's [Home role](https://developer.android.com/reference/android/app/role/RoleManager) is a reversible entry point. Treat the independent Linux shell as a separate installation. The [postmarketOS device catalog](https://wiki.postmarketos.org/wiki/Devices) illustrates device-specific readiness. Require board-specific checks for boot, display, touch, charging, suspend, audio, connectivity, persistence and recovery. [Android A/B fallback](https://source.android.com/docs/core/ota/ab) is a recovery design reference. Validate the actual device layout independently.

Before migration, verify a layout export on a second profile. After migration, restore page order, appearance and local cards, mark unsupported features individually and reconnect each provider. Test a revoked account alongside two healthy ones, airplane mode during refresh, interrupted import, a changed project identity and a denied location request. A successful migration preserves work without inheriting another installation's authority.

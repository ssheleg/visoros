# Hardware profile and collaboration | 0.5

## Build boundary

The public checkout defaults to a front view of the helmet from the [public grid](../assets/helmet.grid), with no chat destination. A private deployment supplies the original hardware artwork and approved chat destination. Set VISOR_PRODUCT_DIR to the local product directory before running [the build](build.sh), [the preview packer](pack.py) or [tests](tests/run.sh). The directory is external to this repository. Do not copy private profiles, third-party accounts or live snapshots into a public checkout.

The profile contains product.json with mark, hub, handle, version and integer seed, a PNG icon and a field.bin of six-byte records (x, y, red, green, blue, material class). The origin is top left on a 128 square. Class 4 is the complete eye mask. [pack.py](pack.py) validates data, embeds only the small requested subset and replaces the drawable inside the disposable build output. The original source pack stays separate. The package does not contain model credentials, project snapshots or the full artwork directory.

## Identity and motion

[signal.js](signal.js) draws the point field on a black ground. At cold activity creation display the intro once. A tap skips it. The 1.5 second sequence reveals the still through an 18-row interference band from 50 to 600 ms. Three 40 ms frames shift horizontal slabs. Eye shapes light at 720 ms, disappear at 780 ms and return at 840 ms. The resting screen breathes with occasional whole-row events. The deterministic shift generator is independent of the embedded firmware, so individual offsets can differ. The app does not replace the manufacturer bootloader, kernel splash or system animation.

Settings and a tap on the dial let the owner select motion, still, fallback art or a clock without a logo. Reduced motion suppresses the disturbance. [Signal timing tests](tests/signal.cjs) use synthetic point data. [Identity checks](tests/identity.cjs) exercise real drawing in both builds.

## Device-local controls

- [Desktop](desktop.js) supports three to six ordered actions, favorites, list and grid, app search and launcher shortcuts. It rechecks Android activities before opening. See [desktop tests](tests/desktop.cjs).
- [Session console](identity.js) shows launch, desktop switches and saves. Change line count and timestamps, clear the session or open the local prompt. It contains neither shell privileges nor system logs.
- [Gadgets](src/Gadgets.java) reads public USB host and audio endpoint APIs. Only counts and classes reach [the display](gadgets.js). A phone connected to a PC as a peripheral is not itself a USB host accessory. The list excludes arbitrary nearby Bluetooth devices. Use [the tests](tests/gadgets.cjs) for disconnected, filtered and unsupported states.
- [Agent profiles](RUNTIME.md) select a local parser or another installed client. Local preferences never establish an inference session. A native Linux host would need managed service discovery, current capability negotiation, secure pairing, resource limits and a revocable per-project grant. No runtime is installed by selecting a label.

## Project connector

1. [The hub](hub.js) is a first-run page in the private profile. Attach a read-only project observation and keep its time visible. Open one of the source cards for details. The device reads only the document selected by the user. It can reread that document.
2. Open the approved CEO destination in an official messaging app. The status, assignment and question presets open a review field. A tap opens a compose intent, without pressing Send. The receiving client decides how to present the draft. The user verifies the active account and sends there. If unsupported, show the destination and missing client. No Telegram content is read by this path. See [the launch bridge](src/Home.java).
3. Confirm delivery in the conversation. A task is accepted only when the remote service returns a linked task ID. A client launch is not acceptance. There is no live backend session in this build. Do not model a pending message as submitted.
4. Planned broker contract: pair an installation using a short-lived challenge. Bind installation, principal, project and allowed operations. Start with reading status, later enable asking a question and drafting a task after separate grants. For each accepted submission retain a client request ID, idempotency key and payload digest with the remote receipt. After a timeout, query the receipt before any retry. Revoke a single connection, erase its cache, leave other profiles and personal widgets intact.
5. Acceptance requires a real provider response, stale and revoked state tests, consent cancellation, duplicate prevention, and proof that switching projects cannot expose a previous project. Validate on both handset roles before any OS rollout.

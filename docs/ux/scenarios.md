# Home scenarios
Status: proposed. Channel: human.
- S1 (F1). Android 10+ owner launches from the app list. Home opens without a role change. The user can open the system home chooser and return. Test on hardware before release.
- S2 (F2). From Home create a second page. Add a personal note. Resize and reorder it. Reload keeps the text and active page. Empty names and empty notes stay in the editor. Cancel leaves the old layout intact.
- S3 (F3). Connect a snapshot. Pick a metric and see its title, unit, value and source time. An updated file replaces data for the same project. Invalid values never execute code. A missing metric shows no value. Disconnect clears project data.
- S4 (F4). Transfer a layout from one host to another. The receiver confirms replacement. Unknown types fail without overwriting the workspace. Project data, OS grants and signing material never enter the layout.
- S5 (F2). Delete a page after confirming. The last page cannot be deleted. Eligible Android apps can be pinned from the drawer. Browser mode offers no native launch.
- S6 (F3). On a project card choose one to three distinct metrics in display order. Narrow cards show the first. Keep a missing metric visibly unavailable on refresh. Restore slots without attaching another project automatically. Test the file picker, export, reimport and confirmation at a narrow width.
- S7 (F5). Name and choose a set. Show the planned change, cancel, apply and repeat it. No loss of preexisting pages.
- S8 (F5). A local command can preview a note, counter, page or metric. Confirm the same snapshot only. Do not execute arbitrary input.
- S9 (F6). Manual city and one-time coarse location are independent. If denied, retain manual input. Display source time and clear cached forecast on request.
- S10 (F6). Three separate slots display provider-owned widgets after consent. Never treat a shortcut or absent provider as a connected account. No message goes to the local command parser.
- S11 (F6). A horizontal swipe changes page. Vertical scroll stays on the page. Return restores position. Modal interaction is isolated.
- S12 (F6). The animated instrument stops on request and respects reduced motion. Show measured device metrics separately from decorative graphics. Render charts only for compatible data. Switching visual presets does not change sources.
- S13 (F7). Fit a three to six action dock at 320 pixels. Favorite and pin an app. Survive removed targets and report unavailability.
- S14 (F7). The helper works locally without a provider. Selecting a client stores preferences only, requires review and never opens it while saving. A missing client offers the local fallback.
- S15 (F7). The boot animation is skippable. A static logo and hidden logo are persistent. The console stores short session events without input text and clears on request.
- S16 (F7). Show only enumerated USB host peripherals and audio outputs. Missing APIs do not imply zero devices. Bluetooth settings open only on tap.
- S17 (F7). An owner-provisioned contact can receive a user-reviewed draft in a supported client. Show the difference between opening a client, sending a message and receiving a verified task receipt.

### System bars and keyboard
On an edge-to-edge Android display, launch Home, open the drawer from the dock and focus search. Keep the header below the status icons and all touch targets outside the navigation bar. The visible page resizes when the keyboard opens. Close it and check that the dock is reachable again. Cover the idle and typing states with [the viewport check](../../launcher/tests/check_viewport.py).

### Home server
An owner opens Server from a fresh workspace, adds the card to an older desk or uses Settings. Show Android ABI, available storage, RAM and thermal data when reported. Show unknowns in a web preview. Choosing a module changes only the local plan. Recheck architecture and free storage before setup. A 32-bit phone can keep a lightweight file and sensor role. Exclude incompatible modules even if a saved selection came from a different device.
With the official companion installed, allow opening its app and binding Status or Dock independently. Require the system bind decision whenever Android asks. Reject another signing identity and mismatched providers. Cancelling leaves existing slots intact. Forgetting a server panel does not change a Telegram slot or stop the server. An uninstalled package, a bound widget and a running server are distinct. Opening a service, signing in, setting up remote access and publishing stay explicit actions in the companion.

A user imports a reduced server observation. Show its date and numeric gauges on the Server card. Reject an older replacement or a different project selected in this flow. Preserve empty project widgets on the main and project desks. Do not copy the linked file into a workspace export. See [server tests](../../launcher/tests/server.cjs).

### Language
- S18 (F2). Open Home with no language preference on any system locale. The interface and dates start in English. Choose Settings → Language, switch to Russian, reopen and switch back. Preserve desk order, custom names, notes, data and device settings. Invalid preferences fall back to English. Verify with `launcher/tests/language.cjs`.

### Identity, local assistant and dashboard library

- S19. Start either build. Skip or replay the helmet reveal, switch desks, save and observe the status text. Select reduced motion and verify a stationary mark. See [identity](../../launcher/tests/identity.cjs), [timing](../../launcher/tests/signal.cjs) and [beacon](../../launcher/tests/beacon.cjs).
- S20. Save a goal and two tasks. Complete one. Next action identifies the open task. Apply the progress draft and see half complete. Keep task text out of the panel. See [local tools](../../launcher/tests/desk_tools.cjs).
- S21. Try each example, cancel, edit and apply. Reapply the same panel without duplicating cards. Reject malformed values. See [library](../../launcher/tests/library.cjs) and [desktop tools](../../launcher/tests/test_mcp.py).
- S22. Schedule a reminder, reject an invalid expression, pause and resume. Catch up only once per rule. Keep Android message delivery optional and retain local activity after permission denial. See [agenda](../../launcher/tests/automations.cjs).

### First use and personalization

- S23. Launch without an account. Start from the Home strip or skip it. The assistant stays available through the prompt and Settings. Retry personalization later. Never interrupt a returning user with a modal.
- S24. Choose a purpose, name the new desk, select blocks and a color, then review. Back retains edits. Cancel leaves the workspace intact. Creation appends one desk and keeps every other page. Reject blank and duplicate names, stale data and over-capacity layouts.
- S25. Search by use case, add a block, configure it and find it on the current desk. Distinguish phone-only actions and project imports. Keep all blocks reachable without a model account.
- S26. Open the assistant, try an example, set a goal and record a task. Show the next action and update progress as tasks change. Never pass command text to another app implicitly.
- S27. Start a focus timer. Leave the desk, return and resume after a pause. Show the same remaining time across cards and recover from background suspension. Local schedules stay independent.
- S28. Reach project setup, chat drafts, hardware and server actions from the corresponding desks. Show absent data honestly and retain offline actions with no connected client.

Coverage for S23 to S28 is indexed in the [first use guide](../../launcher/FIRST-USE.md). The [motion tests](../../launcher/tests/motion060.cjs) cover desk direction, the input cue, reduced motion and reserve power. Device-specific outcomes need a separate install receipt.

## Personal instruments
- S29. Open a new desk in Matrix green. Preview six colors, change the palette and reopen without losing the choice.
- S30. Browse blocks by purpose, inspect the source and find a favorite again. Add a clock, track a date and record a habit offline.
- S31. Ask the local assistant to change color or add a named block. Check the proposed change before updating this desk.
- S32. Find a local model, download an optional starter with consent, ask a question and recover if the runtime is offline. Keep the desktop usable throughout.
- S33. Check the source of project data, find the project client and distinguish the Android app from a separate system build.

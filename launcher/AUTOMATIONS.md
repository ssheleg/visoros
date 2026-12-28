# Local agenda and dashboard commands

Open the assistant widget and choose **Goals and tasks**. The first line shows the current desk and progress across the installation. Set a goal, add tasks and open each task to edit, complete, reopen or delete it. Clearing the goal keeps the tasks. The agent card shows the goal or next task and counts active rules.

| Local command | What happens |
| --- | --- |
| `Goal Prepare the release` | Opens a goal editor. Save to commit. |
| `Task Test cold startup` | Opens a task editor. Save to commit. |
| `Next` | Shows the current desk, goal and first open task. |
| `Build dashboard progress` | Previews a gauge and ring from task counts. Refresh by running it again. |
| `Tasks` | Shows progress and desk context. |
| `Remind Check the build` | Prefills a message in a new rule. |
| `Schedules` | Opens the rule list and activity history. |
| `Build dashboard` | Opens the component library. |
| `Build dashboard release` | Opens a sample dashboard for review. Try `server`, `focus` or `sensors` as well. |

## Rules

Choose **Schedules → Add rule**. Select a message, a task creation or a progress summary. Choose a preset or edit the cron expression, then save. Tap the rule to pause, resume, change or remove it. The rule editor saves changes starting with the next minute. Activity keeps the latest 24 results with scheduled and actual times. Remove a rule separately from clearing history.

The local runner uses the phone clock while Visor Home is visible. Messages appear inside the launcher. Tasks and summaries run in the foreground only. On return it processes at most one missed occurrence per rule, the latest matching minute in the previous 24 hours. An epoch minute cursor is saved together with the task and activity update. The clock follows local daylight saving time. A repeated local hour has two distinct instants. Use one active browser tab for schedules.

| Field | Accepted values |
| --- | --- |
| Minute | 0 to 59, `*` or `*/N` with N from 1 to 59 |
| Hour | 0 to 23, `*` or `*/N` with N from 1 to 23 |
| Day and month | Both must be `*` |
| Weekday | `*`, a single digit from 0 (Sunday) to 6, or `1-5` |

For example, `0 9 * * 1-5` runs on weekdays at 09:00. The agenda holds 32 tasks and 12 rules. Messages, task names and the goal accept 144 characters each. A full task list records a failed creation and keeps existing tasks.

## Android alerts

Alerts start off. Open **Schedules → Enable Android alerts → Allow messages**. On Android 13 or later, grant the notification permission in the system dialog. On older versions the same switch checks the system channel. Choose **Disable Android alerts** to cancel scheduling, or pause a single rule. System notification settings can also block alerts.

Only enabled message rules supply text and cron fields to [Reminders](src/Reminders.java). The text may appear in Android notifications. Avoid sensitive information. The nonexported receiver uses one inexact alarm while the activity is stopped, saves a minute cursor before posting and replaces earlier notifications for the same rule. It has no exact timing or boot permission. Android can delay or drop alerts during idle, battery restrictions or force stop. Reopen after reboot or force stop. Review schedules after a time zone change. The in-app activity records the local catch-up separately from Android delivery.

The [WebKit test](tests/automations.cjs) simulates consent denial, permission grant, payload selection, pause, resume, revocation and an unsolicited callback. It does not establish real notification delivery. To check a test handset, schedule a message for the next minute, opt in, leave the launcher, allow for Android delay, return and verify a single notification. Repeat after pausing and with permission denied. Confirm that task and summary rules stay local.

## Context for an agent

Choose **Goals and tasks → Export context**. Review the exact JSON, including typed text, then save a file for an agent you trust. The [MCP tool](kit/mcp.py) named `desk.context` reads an explicitly supplied `visor.context/1` object. Its timestamp identifies a snapshot. The export only contains the desk name, widget types, goal, tasks and observation time alongside the schema. Do not put credentials in the agenda.

[Commands](assistant.js) and [local state](automations.js) use device storage independent of layout exports. Clearing application data removes the agenda. [Browser coverage](tests/automations.cjs) exercises task edits, template selection, cron validation, delayed runs, pause, context and stale writes.

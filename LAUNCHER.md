# Visor Home

[Project overview](README.md) · [Architecture](ARCHITECTURE.md) · [Device guide](TUTORIAL.md)

## Start with one desk

Launch the app from the Android app drawer or open the [browser preview](README.md#try-the-launcher-on-your-computer). The first desk shows the weather, a project card, device readings and the console. Swipe sideways between desks. Scroll vertically within each desk.

English is the default even on a phone set to another language. Open **Settings → Language** to choose Russian. To switch back, open the settings gear, select the first language control, then choose **English**. This changes only Visor Home. The Android system, other apps and imported content keep their own language. Each browser profile and Android installation stores its own choice.

## Build a project desk

1. Open **Settings → Manage desks → Add desk**. Enter a unique name and select **Create**.
2. Select **Add widget → Panel from file**. Choose a panel JSON file and review the widget names before selecting **Apply**.
3. Edit the values in your file and import it again. The preview lists new and updated widgets. Cancel to leave the existing desk unchanged.
4. Use **Edit desk** to adjust width, order and color. The narrow version of a project card shows the first selected metric.

A panel stores values locally and includes them in desk exports. A connected project stores its data separately. Review notes and panel values before sharing a layout.

## Try local commands

Open the assistant. Try `Create desk Release`, `Add note Check the build`, `Add counter Tests` or `Summary`. Review the proposed change before applying it. The local commands work offline. To use an external agent, choose **Settings → Agent runtime** and configure the client separately.

## Choose the helmet and build a panel

Tap the helmet and use **Logo and console** to replay the animation, change the mark or adjust console timestamps. The desk number and status text remain available with reduced motion.

Choose **Build dashboard** from the assistant. Start from Release, Home node, Focus or Sensor array. Tap any instrument to change its values. Review the panel before applying it. Sample data stays labeled Demo. To refresh task counts, run `Build dashboard progress` after saving a task.

Use **Schedules** for local reminders, tasks or progress summaries. Review the activity history after reopening the launcher. Android may delay background messages. A reminder never sends a chat message to another person.

## Plan a server

Open **Server → Home server → Choose modules**. Start with **Files and web** or **Sensors and home**. Read the storage and memory estimate, then choose **Save plan**. The plan stays on this device. Install services separately in HomeDroid. Check a small file transfer and a restore before trusting the phone with important data.

## Move to another phone

Choose **Settings → Export desks**. Keep the file private. On the other phone, choose **Settings → Import desks** and review the replacement prompt. Reconnect project data and approve Android widgets on the destination phone. Set the preferred language on that phone separately.

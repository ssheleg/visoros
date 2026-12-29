# Visor Home 0.7 agent selection

## Local chat on Android

Open **Ask Visor → Models and clients**. Local commands work offline. For optional model chat, start a trusted [Ollama runtime](https://docs.ollama.com/) listening on the phone loopback port 11434. In a development emulator with a dedicated host runtime, a temporary Android reverse connection can forward the port. Any local app may reach that port. Only use an isolated test device with a trusted host. Remove the mapping after testing. No runtime is bundled.

Choose **Check Ollama**. Pick a local chat model or select **Get Qwen3 0.6B** and confirm the download. The connected host stores the weights and needs network access and free space. You can install other compatible models in Ollama and refresh the list. A listed model may support embeddings only. The client excludes entries marked as remote or cloud. It cannot verify the server's identity or what the server does with a question.

**Ask model** sends one question. **Design a desk** sends the goal with an allowed list of block types. The model cannot trigger commands. Only recognized block names enter the editable preview. Review the desk before creating it. Closing the sheet drops late replies. Stopping a download may leave partial files on the host. A saved model name records a choice, not service health.

The [native bridge](src/LocalModels.java) uses a fixed loopback address, refuses redirects, limits input to 4096 characters and bounds responses to 128 KiB. See [network policy](res/xml/network_security_config.xml), [chat UI](models.js) and [browser checks with a simulated runtime](tests/matrix.cjs). The HTML preview uses local commands only.

## External client profiles

Open the agent picker, choose a runtime, choose an Android application, then optionally set a provider and model name. Review the exact app component before saving. Saving changes the default destination of the launcher prompt. Pressing the prompt is a separate action. The local commands action in the picker remains available at every stage.

The external profiles store **preferences only**. Configure the provider, model, authentication and permissions in the actual client. Visor neither installs an agent nor negotiates a model. An Android launch request carries only the chosen component ID. No conversation, URL, file, project, message, telemetry, location or model name is appended. The native entry point is [Home.Host.launch](src/Home.java). [runtime.js](runtime.js) uses the existing Android bridge and [assistant.js](assistant.js) for the local path.

## Adapters and prerequisites

| Profile | Where it runs | What the user binds |
| --- | --- | --- |
| Visor | Local command parser without a language model | Nothing. The prompt opens the command sheet. |
| Hermes | A configured host such as Linux, or an independently installed compatible Android environment | A prepared terminal or client. Open its existing session manually. [Hermes installation including Android and Termux](https://hermesagent.com/docs/getting-started/installation) |
| OpenClaw | A running Gateway reachable by a paired Android node | A configured companion. [Android requirements and pairing](https://github.com/openclaw/openclaw/blob/main/docs/platforms/android.md) |
| Pi | A terminal with a supported Node.js version and the Pi coding agent installed, for example on Linux | A terminal client for the chosen host. [Pi requirements and provider setup](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/README.md) |
| Project agent | An independently provisioned project service | An installed client with a project-scoped sign-in. Select the project there. |
| Custom | Chosen by the user | A display name and an installed app. No compatibility is inferred from its name. |

Provider and model selection is independent of the runtime. An entry such as Ollama with qwen3:8b is an example of a preference, not a compatibility guarantee. The client owns the actual model selection and any usage charges. Only bind a client you trust. Several profiles can open the same terminal. They share that terminal's current state. Use isolated client profiles if separate sessions are required.

## States and data ownership

1. **Local** calls agentOpen directly. An invalid preference document falls back to this route.
2. **Selected** stores a profile and optional binding in the device-local visorRuntime1 record. It is separate from the workspace export. The user can set the app to the unbound option and clear the model. Never enter private keys or credentials.
3. **Visible** means the current Android app list contains the saved component. The review sheet identifies the selected activity. A component name does not verify its publisher or any remote connection.
4. **Launch requested** means the bridge received a request. Android rechecks visibility and eligibility before starting the activity. The bridge returns no execution or connection receipt.
5. **Unavailable** reopens the picker if a component disappears. Offline previews do not enumerate installed apps. Choosing local commands does not overwrite the selected preference.

## Direct integration proposal

This build performs no remote handshake. A future adapter must bind an authenticated client identity and project to a revocable device pairing. Request a protocol version, runtime identity, available providers, supported models, expiry and granted capabilities. Render the effective provider only after a response tied to the current pairing. Reject stale replies after profile changes. Require explicit permission before sending a prompt. Start with one project and read-only metrics. Give message access, writes and additional tools separate consent and independent revocation. Keep credentials in the trusted client. Clear connection state and project caches on revocation. Retain the local fallback during outages.

## Verification

Run the standard [launcher suite](tests/run.sh) from the repository root with Python, Node.js, Playwright and WebKit available.

    bash launcher/tests/run.sh

[Runtime test](tests/runtime.cjs) uses a simulated app list and records bridge arguments. It covers the review boundary, persistence, provider isolation, rejection of addresses, removed applications, malformed preferences and local fallback. Real pairing, a successful client start and server access require independent device observations.

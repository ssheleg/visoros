package org.visoros.home.lab;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public final class Home extends Activity {
    private static final int PICK = 42, EXPORT = 43;
    private static final String ORIGIN = "https://home.visor.invalid/";
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView view;
    private Telemetry telemetry;
    private Gadgets gadgets;
    private Forecast forecast;
    private LocalModels models;
    private Inbox inbox, serverPanels;
    private Server server;
    private SharedPreferences links;
    private String pickedKind, export;
    private Uri pending;
    // The launcher stores this preference. Never change the Android system locale.
    private volatile boolean russian;
    private boolean restarting;

    String localized(String english, String translation) {
        return russian ? translation : english;
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        links = getSharedPreferences("project-links", MODE_PRIVATE);
        view = new WebView(this);
        telemetry = new Telemetry(this);
        gadgets = new Gadgets(this);
        forecast = new Forecast(this, view);
        models = new LocalModels(view);
        inbox = new Inbox(this, view, false);
        serverPanels = new Inbox(this, view, true);
        server = new Server(this, serverPanels);
        view.setBackgroundColor(Color.rgb(6,11,18));
        getWindow().setStatusBarColor(Color.rgb(6,11,18));
        getWindow().setNavigationBarColor(Color.rgb(6,11,18));
        // WebView padding does not constrain its document viewport. Resize the child instead.
        FrameLayout viewport = new FrameLayout(this);
        viewport.setBackgroundColor(Color.BLACK);
        viewport.addView(view, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            viewport.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(viewport);
        viewport.requestApplyInsets();
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return true;
            }
        });
        view.addJavascriptInterface(new Host(), "Visor");
        try (InputStream stream = getAssets().open("home.html")) {
            view.loadDataWithBaseURL(ORIGIN, read(stream), "text/html", "UTF-8", ORIGIN);
        } catch (IOException e) {
            inform(localized("Could not open Visor Home", "Не удалось открыть Visor Home"));
            choose();
        }
    }

    private static String read(InputStream stream) throws IOException {
        if (stream == null) throw new IOException();
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = stream.read(chunk)) != -1) {
            if (data.size() + n > 524288) throw new IOException();
            data.write(chunk, 0, n);
        }
        return data.toString("UTF-8");
    }

    private void inform(String message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_SHORT).show());
    }
    private void choose() {
        try { startActivity(new Intent(Settings.ACTION_HOME_SETTINGS)); }
        catch (RuntimeException e) { inform(localized("Home app settings are unavailable", "Выбор главного экрана недоступен")); }
    }

    private List<ResolveInfo> available() {
        Intent apps = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        return getPackageManager().queryIntentActivities(apps, 0);
    }
    private String activityId(ResolveInfo info) {
        return new ComponentName(info.activityInfo.packageName, info.activityInfo.name).flattenToString();
    }

    public final class Host {
        @JavascriptInterface public String reminderSync(String raw) { return Reminders.sync(Home.this, raw); }
        @JavascriptInterface public void reminderPermission() { runOnUiThread(() -> Reminders.ask(Home.this, view)); }
        @JavascriptInterface public void setLanguage(String code) {
            russian = "ru".equals(code);
        }
        @JavascriptInterface public void restartForLanguage() {
            runOnUiThread(() -> {
                if (restarting || isFinishing() || isDestroyed()) return;
                restarting = true;
                recreate();
            });
        }
        @JavascriptInterface public String gadgets() { return gadgets.read(); }
        @JavascriptInterface public void bluetoothSettings() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); }
                catch (RuntimeException e) { inform(localized("Bluetooth settings are unavailable", "Настройки Bluetooth недоступны")); }
            });
        }
        @JavascriptInterface public boolean ceoAvailable() {
            for (String client : new String[]{"org.telegram.messenger", "org.telegram.messenger.web"})
                if (getPackageManager().getLaunchIntentForPackage(client) != null) return true;
            return false;
        }
        @JavascriptInterface public void ceoDraft(String handle, String draft) {
            if (handle == null || !handle.matches("[a-zA-Z][a-zA-Z0-9_]{4,31}") || draft == null || draft.length() > 600) return;
            runOnUiThread(() -> {
                Uri.Builder destination = new Uri.Builder().scheme("tg").authority("resolve").appendQueryParameter("domain", handle);
                if (!draft.isEmpty()) destination.appendQueryParameter("text", draft);
                for (String client : new String[]{"org.telegram.messenger", "org.telegram.messenger.web"}) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, destination.build()).setPackage(client));
                        return;
                    } catch (ActivityNotFoundException | SecurityException ignored) { }
                }
                inform(localized("Sign in to Telegram and reopen the chat", "Для чата нужен Telegram. Войдите в клиент и откройте чат ещё раз"));
            });
        }
        @JavascriptInterface public void modelRequest(int id, String op, String model, String text) {
            models.request(id, op, model, text);
        }
        @JavascriptInterface public void modelCancel(int id) { models.cancel(id); }
        @JavascriptInterface public String telemetry() { return telemetry.read(); }
        @JavascriptInterface public void forecast(String city) { forecast.request(city); }
        @JavascriptInterface public String serverInfo() { return server.info(); }
        @JavascriptInterface public void serverAction(int id) { runOnUiThread(() -> server.act(id)); }
        @JavascriptInterface public String inboxState(int slot) { return inbox.state(slot); }
        @JavascriptInterface public void openInbox(int slot) { runOnUiThread(() -> inbox.open(slot)); }
        @JavascriptInterface public void forgetInbox(int slot) { runOnUiThread(() -> inbox.forget(slot)); }
        @JavascriptInterface public void chooseHome() { runOnUiThread(Home.this::choose); }
        @JavascriptInterface public String apps() throws JSONException {
            JSONArray data = new JSONArray();
            List<ResolveInfo> all = new ArrayList<>(available());
            all.sort(new ResolveInfo.DisplayNameComparator(getPackageManager()));
            Set<String> seen = new HashSet<>();
            for (ResolveInfo item : all) {
                if (!item.activityInfo.exported || getPackageName().equals(item.activityInfo.packageName)
                        || !seen.add(activityId(item))) continue;
                data.put(new JSONObject().put("name", item.loadLabel(getPackageManager()).toString())
                        .put("id", activityId(item)));
            }
            return data.toString();
        }
        @JavascriptInterface public void launch(String id) {
            runOnUiThread(() -> {
                for (ResolveInfo info : available()) {
                    if (info.activityInfo.exported && activityId(info).equals(id)
                            && !getPackageName().equals(info.activityInfo.packageName)) {
                        try {
                            startActivity(Intent.makeMainActivity(ComponentName.unflattenFromString(id)));
                            return;
                        } catch (RuntimeException e) { break; }
                    }
                }
                inform(localized("App unavailable", "Приложение недоступно"));
            });
        }
        @JavascriptInterface public void pick(String kind) {
            if (!"layout".equals(kind) && !"project".equals(kind) && !"server".equals(kind) && !"panel".equals(kind)) return;
            runOnUiThread(() -> {
                pickedKind = kind;
                pending = null;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                try { startActivityForResult(i, PICK); }
                catch (RuntimeException e) { inform(localized("No file picker available", "Нет приложения для выбора файла")); }
            });
        }
        @JavascriptInterface public void exportLayout(String raw) { saveDocument(raw, "visor-home.json"); }
        @JavascriptInterface public void exportPanel(String raw) { saveDocument(raw, "visor-panel.json"); }
        @JavascriptInterface public void exportContext(String raw) { saveDocument(raw, "visor-context.json"); }
        private void saveDocument(String raw, String filename) {
            if (raw == null || raw.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 524288) {
                inform(localized("File too large", "Слишком большой файл")); return;
            }
            runOnUiThread(() -> {
                if (export != null) return;
                export = raw;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, filename);
                try { startActivityForResult(i, EXPORT); }
                catch (RuntimeException e) { export = null; inform(localized("Saving is unavailable", "Сохранение недоступно")); }
            });
        }
        @JavascriptInterface public void keep(String key) {
            runOnUiThread(() -> {
                Uri uri = pending;
                pending = null;
                if (uri == null) return;
                String old = links.getString(key, null);
                try {
                    getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    links.edit().putString(key, uri.toString()).apply();
                } catch (RuntimeException e) {
                    links.edit().remove(key).apply();
                    inform(localized("Snapshot saved. Select the file again to refresh it", "Сохранён снимок. Для обновления выберите файл заново"));
                }
                release(old);
            });
        }
        @JavascriptInterface public void forget(String key) {
            runOnUiThread(() -> {
                String old = links.getString(key, null);
                links.edit().remove(key).apply();
                release(old);
            });
        }
        @JavascriptInterface public void refresh(String key) {
            String uri = links.getString(key, null);
            if (uri == null) { inform(localized("Select the project file again", "Выберите файл проекта заново")); return; }
            load(Uri.parse(uri), "project", key);
        }
    }

    private void release(String old) {
        if (old == null || links.getAll().containsValue(old)) return;
        try { getContentResolver().releasePersistableUriPermission(Uri.parse(old), Intent.FLAG_GRANT_READ_URI_PERMISSION); }
        catch (RuntimeException ignored) { }
    }
    private void load(Uri uri, String kind, String key) {
        io.execute(() -> {
            try (InputStream stream = getContentResolver().openInputStream(uri)) {
                String raw = read(stream);
                String call = "receive(" + JSONObject.quote(kind) + "," + JSONObject.quote(raw)
                        + "," + key.isEmpty() + "," + JSONObject.quote(key) + ")";
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (key.isEmpty() && (kind.equals("project") || kind.equals("server"))) pending = uri;
                    view.evaluateJavascript(call, null);
                });
            } catch (IOException | RuntimeException e) { inform(localized("File unavailable or larger than 512 KiB", "Файл недоступен или больше 512 КБ")); }
        });
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (inbox.result(request, result, data) || serverPanels.result(request, result, data)) return;
        final String payload = request == EXPORT ? export : null;
        if (request == EXPORT) export = null;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())) return;
        if (request == PICK && pickedKind != null) load(uri, pickedKind, "");
        if (request == EXPORT && payload != null) {
            io.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                } catch (IOException | RuntimeException e) { inform(localized("Could not save file", "Не удалось сохранить файл")); return; }
                inform(localized("File saved", "Файл сохранён"));
            });
        }
    }
    @Override public void onBackPressed() {
        view.evaluateJavascript("goHome()", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);
        });
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        view.evaluateJavascript("if(typeof returnHome==='function')returnHome()", null);
    }
    @Override protected void onStart() {
        super.onStart();
        Reminders.visible(this, true);
        serverPanels.start();
        inbox.start();
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] grants) {
        super.onRequestPermissionsResult(code, names, grants);
        Reminders.permission(this, view, code);
        forecast.permission(code, grants);
    }
    @Override protected void onStop() {
        forecast.stop();
        serverPanels.stop();
        inbox.stop();
        Reminders.visible(this, false);
        super.onStop();
    }
    @Override protected void onDestroy() {
        models.close();
        forecast.close();
        io.shutdownNow();
        view.removeJavascriptInterface("Visor");
        view.destroy();
        super.onDestroy();
    }
}

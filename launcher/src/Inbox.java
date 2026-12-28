package org.visoros.home.lab;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Process;
import android.view.*;
import android.webkit.WebView;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;

/** Only the provider renders messages. A slot identifies a widget, never an account. */
public final class Inbox {
    private static final String[] PACKAGES = {"org.telegram.messenger", "org.telegram.messenger.web"};
    private static final String CHATS = "org.telegram.messenger.ChatsWidgetProvider";
    private final int BIND, CONFIGURE;
    private final boolean server;
    private volatile int supported;
    private final Home activity;
    private final WebView view;
    private final SharedPreferences store;
    private final AppWidgetManager manager;
    private final AppWidgetHost host;
    private Dialog dialog;
    private boolean listening;
    private volatile int availability;

    public Inbox(Home activity, WebView view, boolean server) {
        this.server = server;
        BIND = server ? 330 : 310;
        CONFIGURE = BIND + 4;
        this.activity = activity;
        this.view = view;
        store = activity.getSharedPreferences(server ? "server-widgets" : "home-widgets", Activity.MODE_PRIVATE);
        manager = AppWidgetManager.getInstance(activity);
        host = new AppWidgetHost(activity, server ? 732 : 731);
    }

    private boolean valid(int slot) { return slot >= 1 && slot <= (server ? 2 : 3); }
    private int current(int slot) { return store.getInt("widget" + slot, 0); }

    // Only this nonblocking snapshot is read from the WebView bridge thread.
    public String state(int slot) {
        int value = availability;
        if (!valid(slot) || value == 0 || (supported & (1 << slot)) == 0) return "unsupported";
        return (value & (1 << slot)) != 0 ? "bound" : "ready";
    }

    private boolean approved(AppWidgetProviderInfo info, int slot) {
        if (info == null || info.provider == null || !Process.myUserHandle().equals(info.getProfile())
                || (info.widgetCategory & AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN) == 0) return false;
        if (server) return Server.PKG.equals(info.provider.getPackageName())
                && (Server.PKG + (slot == 1 ? ".StatusWidget" : ".DockClockWidget")).equals(info.provider.getClassName())
                && Server.trusted(activity);
        if (!CHATS.equals(info.provider.getClassName())) return false;
        String pkg = info.provider.getPackageName();
        return PACKAGES[0].equals(pkg) || PACKAGES[1].equals(pkg);
    }

    private List<ComponentName> providers(int slot) {
        List<ComponentName> list = new ArrayList<>();
        if (manager != null) for (String pkg : (server ? new String[]{Server.PKG} : PACKAGES)) {
            try {
                for (AppWidgetProviderInfo p : manager.getInstalledProvidersForPackage(pkg, Process.myUserHandle()))
                    if (approved(p, slot)) list.add(p.provider);
            } catch (RuntimeException unavailable) { /* Another distribution may be installed. */ }
        }
        return list;
    }

    private AppWidgetProviderInfo lookup(int id, int slot) {
        if (id > 0 && manager != null) try {
            AppWidgetProviderInfo p = manager.getAppWidgetInfo(id);
            if (approved(p, slot)) return p;
        } catch (RuntimeException unavailable) { /* Package removal or profile change. */ }
        return null;
    }

    private void update() {
        int value = 1, mask = 0;
        boolean telegram = !server && !providers(1).isEmpty();
        for (int i = 1; valid(i); i++) {
            if (telegram || (server && !providers(i).isEmpty())) mask |= 1 << i;
            if (lookup(current(i), i) != null) value |= 1 << i;
        }
        supported = mask;
        availability = value;
        if (!activity.isDestroyed())
            view.evaluateJavascript("if(typeof draw==='function')draw()", null);
    }

    private void notice(String text) {
        Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
    }

    public void start() {
        if (!listening && manager != null) try {
            host.startListening();
            listening = true;
        } catch (RuntimeException unavailable) { availability = 0; return; }
        update();
    }

    public void stop() {
        if (dialog != null) dialog.dismiss();
        if (listening) try {
            host.stopListening();
        } catch (RuntimeException ignored) { /* Service may be stopped. */ }
        listening = false;
    }

    private void release(int id) {
        if (id > 0) try {
            host.deleteAppWidgetId(id);
        } catch (RuntimeException ignored) { /* Already removed by the system. */ }
    }

    private void clearPending() {
        int id = store.getInt("pending", 0);
        store.edit().remove("pending").remove("request").remove("provider").apply();
        release(id);
    }

    public void forget(int slot) {
        if (!valid(slot)) return;
        if (dialog != null) dialog.dismiss();
        int request = store.getInt("request", 0);
        if (request == BIND + slot || request == CONFIGURE + slot) clearPending();
        int id = current(slot);
        store.edit().remove("widget" + slot).apply();
        release(id);
        update();
    }

    public void open(int slot) {
        if (!valid(slot) || activity.isFinishing() || activity.isDestroyed()) return;
        if (dialog != null && dialog.isShowing()) return;
        if (!listening) start();
        if (!listening) { notice(activity.localized("This device does not support widgets", "Система не поддерживает виджеты")); return; }
        int id = current(slot);
        AppWidgetProviderInfo info = lookup(id, slot);
        if (info != null) { show(slot, id, info); return; }
        List<ComponentName> choices = providers(slot);
        if (choices.isEmpty()) {
            update();
            notice(server ? activity.localized("HomeDroid widget unavailable", "Виджет HomeDroid недоступен")
                    : activity.localized("Telegram chat widget unavailable on this device", "Виджет чатов Telegram недоступен на этом устройстве"));
            return;
        }
        if (server) { begin(slot, choices.get(0)); return; }
        String[] labels = new String[choices.size()];
        for (int i = 0; i < labels.length; i++) labels[i] = choices.get(i).getPackageName();
        dialog = new AlertDialog.Builder(activity)
                .setTitle("Telegram / " + slot + activity.localized(" · Choose an app", " · Выберите клиент"))
                .setItems(labels, (d, i) -> begin(slot, choices.get(i)))
                .setNegativeButton(activity.localized("Cancel", "Отмена"), null).show();
    }

    private void begin(int slot, ComponentName component) {
        clearPending();
        try {
            int id = host.allocateAppWidgetId();
            if (id <= 0) throw new IllegalStateException();
            store.edit().putInt("pending", id).putInt("request", BIND + slot)
                    .putString("provider", component.flattenToString()).apply();
            Bundle options = new Bundle();
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY,
                    AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN);
            if (manager.bindAppWidgetIdIfAllowed(id, component, options)) {
                advance(slot, id, false);
            } else {
                Intent bind = new Intent(AppWidgetManager.ACTION_APPWIDGET_BIND)
                        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER, component)
                        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_OPTIONS, options);
                activity.startActivityForResult(bind, BIND + slot);
            }
        } catch (RuntimeException e) { failed(); }
    }

    private void failed() {
        clearPending();
        notice(server ? activity.localized("Could not connect the HomeDroid widget", "Не удалось подключить виджет HomeDroid")
                    : activity.localized("Could not connect the widget. Check your Telegram settings", "Не удалось подключить виджет. Проверьте настройки Telegram"));
        update();
    }

    public boolean result(int requestCode, int resultCode, Intent data) {
        if (requestCode < BIND || requestCode > BIND + 9) return false;
        if (store.getInt("request", 0) != requestCode) return true;
        int id = store.getInt("pending", 0);
        try {
            if (resultCode != Activity.RESULT_OK) {
                clearPending();
                update();
            } else if (data != null && data.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id) != id) {
                failed();
            } else {
                boolean configured = requestCode > CONFIGURE;
                advance(requestCode - (configured ? CONFIGURE : BIND), id, configured);
            }
        } catch (RuntimeException e) { failed(); }
        return true;
    }

    private void advance(int slot, int id, boolean configured) {
        AppWidgetProviderInfo p = lookup(id, slot);
        if (!valid(slot) || p == null || !p.provider.flattenToString().equals(store.getString("provider", ""))) {
            failed();
            return;
        }
        if (!configured && p.configure != null) {
            store.edit().putInt("request", CONFIGURE + slot).apply();
            host.startAppWidgetConfigureActivityForResult(activity, id, 0, CONFIGURE + slot, null);
            return;
        }
        int old = current(slot);
        store.edit().putInt("widget" + slot, id)
                .remove("pending").remove("request").remove("provider").apply();
        if (old != id) release(old);
        update();
        show(slot, id, p);
    }

    @SuppressWarnings("deprecation")
    private void show(int slot, int id, AppWidgetProviderInfo info) {
        try {
            if (dialog != null) dialog.dismiss();
            Dialog panel = new Dialog(activity, android.R.style.Theme_Material_Dialog_NoActionBar);
            Window window = panel.getWindow();
            if (window == null) throw new IllegalStateException();
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            float density = activity.getResources().getDisplayMetrics().density;
            int pad = Math.round(12 * density);
            LinearLayout body = new LinearLayout(activity);
            body.setOrientation(LinearLayout.VERTICAL);
            body.setBackgroundColor(Color.rgb(11, 16, 32));
            body.setPadding(pad, pad, pad, pad);
            LinearLayout bar = new LinearLayout(activity);
            bar.setGravity(Gravity.CENTER_VERTICAL);
            TextView title = new TextView(activity);
            title.setText(server ? (slot == 1 ? "HOMEDROID" : "DOCK") : "TELEGRAM / 0" + slot);
            title.setTypeface(Typeface.MONOSPACE);
            title.setTextColor(Color.rgb(34, 211, 238));
            title.setTextSize(15);
            bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
            Button close = new Button(activity);
            close.setText(activity.localized("Close", "Закрыть"));
            close.setOnClickListener(v -> panel.dismiss());
            bar.addView(close);
            body.addView(bar, new LinearLayout.LayoutParams(-1, -2));
            AppWidgetHostView widget = host.createView(activity, id, info);
            body.addView(widget, new LinearLayout.LayoutParams(-1, 0, 1));
            widget.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
                if (r <= l || b <= t || (r - l == or - ol && b - t == ob - ot)) return;
                int width = Math.round((r - l) / density), height = Math.round((b - t) / density);
                try { widget.updateAppWidgetSize(null, width, height, width, height); }
                catch (RuntimeException unavailable) {
                    panel.dismiss();
                    notice(activity.localized("This widget size is unavailable", "Размер виджета недоступен"));
                }
            });
            panel.setContentView(body);
            dialog = panel;
            panel.show();
            window.setLayout(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.MATCH_PARENT);
        } catch (RuntimeException e) { notice(server ? activity.localized("HomeDroid widget unavailable", "Виджет HomeDroid недоступен")
                    : activity.localized("Could not open the Telegram widget", "Не удалось открыть виджет Telegram")); }
    }
}

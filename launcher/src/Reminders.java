package org.visoros.home.lab;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.WebView;
import java.util.Calendar;
import org.json.*;

// One inexact alarm per installation. The receiver has no network or command surface.
public final class Reminders extends BroadcastReceiver {
    private static final String CHANNEL = "local-messages", POST = "android.permission.POST_NOTIFICATIONS";
    private static final int REQUEST = 943;
    private static boolean visible;
    private static long now() { return System.currentTimeMillis() / 60000; }
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }
    private static NotificationManager manager(Context c) { return c.getSystemService(NotificationManager.class); }
    private static boolean allowed(Context c) {
        NotificationChannel channel = manager(c).getNotificationChannel(CHANNEL);
        return (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(POST) == PackageManager.PERMISSION_GRANTED)
            && manager(c).areNotificationsEnabled() && channel != null
            && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
    private static void reply(WebView view, boolean enabled) {
        view.evaluateJavascript("window.visorAgendaPermission?.(" + enabled + ")", null);
    }
    public static void ask(Activity activity, WebView view) {
        try {
            manager(activity).createNotificationChannel(new NotificationChannel(CHANNEL,
                "Local messages", NotificationManager.IMPORTANCE_DEFAULT));
            if (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(POST) != PackageManager.PERMISSION_GRANTED)
                activity.requestPermissions(new String[]{POST}, REQUEST);
            else reply(view, allowed(activity));
        } catch (RuntimeException e) { reply(view, false); }
    }
    public static void permission(Activity a, WebView view, int code) {
        if (code != REQUEST) return;
        try { reply(view, allowed(a)); } catch (RuntimeException e) { reply(view, false); }
    }

    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, REQUEST, new Intent(c, Reminders.class), PendingIntent.FLAG_IMMUTABLE);
    }
    private static void cancel(Context c) {
        c.getSystemService(AlarmManager.class).cancel(alarm(c));
    }
    private static String fail(Context c) {
        prefs(c).edit().putBoolean("error", true).remove("rules").commit();
        try { cancel(c); } catch (RuntimeException ignored) {}
        return "error";
    }
    // Called after consent, edits and startup. An empty array also revokes old alarms.
    public static synchronized String sync(Context c, String raw) {
        try {
            cancel(c);
            if (raw == null || raw.length() > 16384) return fail(c);
            JSONArray rules = new JSONArray(raw);
            if (rules.length() > 12) return fail(c);
            boolean enabled = rules.length() > 0;
            if (enabled && !allowed(c)) {
                prefs(c).edit().remove("rules").commit();
                return "blocked";
            }
            SharedPreferences p = prefs(c);
            boolean previous = p.getBoolean("error", false);
            if (!raw.equals(p.getString("rules", ""))) {
                for (int i = 0; i < 12; i++) manager(c).cancel(CHANNEL, i);
            }
            if (!p.edit().putString("rules", raw).putLong("after", now()).remove("error").commit())
                return fail(c);
            if (!visible && enabled) arm(c, rules, now());
            return previous && enabled ? "error" : "ready";
        } catch (Exception e) { return fail(c); }
    }
    public static synchronized void visible(Context c, boolean active) {
        visible = active;
        try {
            cancel(c);
            if (active) return;
            JSONArray rules = new JSONArray(prefs(c).getString("rules", "[]"));
            if (rules.length() > 0 && allowed(c)) arm(c, rules, now());
        } catch (Exception e) { fail(c); }
    }
    private static boolean match(int value, String spec) {
        if ("*".equals(spec)) return true;
        if (spec.startsWith("*/")) return value % Integer.parseInt(spec.substring(2)) == 0;
        return value == Integer.parseInt(spec);
    }
    private static boolean matches(Calendar at, String[] f) {
        int day = at.get(Calendar.DAY_OF_WEEK) - 1;
        return match(at.get(Calendar.MINUTE), f[0]) && match(at.get(Calendar.HOUR_OF_DAY), f[1])
            && ("1-5".equals(f[4]) ? day >= 1 && day <= 5 : match(day, f[4]));
    }
    private static String[] fields(JSONObject r) throws JSONException {
        String[] f = r.getString("cron").split(" ");
        String body = r.getString("text");
        if (body.isEmpty() || body.length() > 144 || f.length != 5 || !"*".equals(f[2]) || !"*".equals(f[3]))
            throw new IllegalArgumentException();
        return f;
    }
    private static void arm(Context c, JSONArray rules, long after) throws JSONException {
        Calendar clock = Calendar.getInstance();
        long next = after + 8 * 1440 + 1;
        for (int i = 0; i < rules.length(); i++) {
            String[] f = fields(rules.getJSONObject(i));
            for (long m = after + 1; m < next; m++) {
                clock.setTimeInMillis(m * 60000);
                if (matches(clock, f)) { next = m; break; }
            }
        }
        if (next > after + 8 * 1440) throw new IllegalArgumentException();
        if (!prefs(c).edit().putLong("after", after).commit()) throw new IllegalStateException();
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC_WAKEUP, next * 60000, alarm(c));
    }
    @Override public void onReceive(Context c, Intent intent) {
        synchronized (Reminders.class) {
            if (visible) return;
            try {
                if (!allowed(c)) return;
                SharedPreferences p = prefs(c);
                JSONArray rules = new JSONArray(p.getString("rules", "[]"));
                if (rules.length() == 0) return;
                long end = now(), after = Math.max(end - 1440, p.getLong("after", end));
                if (after >= end) return;
                // Persist the new cursor before posting. Replayed broadcasts cannot post a second time.
                arm(c, rules, end);
                Calendar clock = Calendar.getInstance();
                for (int i = 0; i < rules.length(); i++) {
                    JSONObject item = rules.getJSONObject(i);
                    String[] f = fields(item);
                    for (long m = end; m > after; m--) {
                        clock.setTimeInMillis(m * 60000);
                        if (!matches(clock, f)) continue;
                        Intent home = new Intent(c, Home.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        Notification n = new Notification.Builder(c, CHANNEL)
                            .setSmallIcon(c.getApplicationInfo().icon)
                            .setContentTitle("Visor Home").setContentText(item.getString("text"))
                            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
                            .setContentIntent(PendingIntent.getActivity(c, REQUEST, home, PendingIntent.FLAG_IMMUTABLE))
                            .build();
                        manager(c).notify(CHANNEL, i, n);
                        break;
                    }
                }
            } catch (Exception e) { fail(c); }
        }
    }
}

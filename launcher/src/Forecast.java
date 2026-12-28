package org.visoros.home.lab;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.net.URLEncoder;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Single foreground fix or city lookup. Never enables location in the WebView. */
final class Forecast {
    private static final int REQUEST = 605;
    private static final String PROVIDER = LocationManager.NETWORK_PROVIDER;
    private final Activity host;
    private final WebView view;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final LocationManager manager;
    private CancellationSignal signal;
    private LocationListener legacy;
    private boolean waitingPermission, busy, closed;
    private final Runnable timeout = () -> located(null);

    Forecast(Activity host, WebView view) {
        this.host = host;
        this.view = view;
        manager = host.getSystemService(LocationManager.class);
    }

    void request(String city) {
        ui.post(() -> {
            if (closed || busy || host.isFinishing()) return;
            busy = true;
            if (city == null || city.length() > 48 || city.trim().length() == 1) {
                finish(null, "city");
            } else if (!city.trim().isEmpty()) {
                query(city.trim(), Double.NaN, Double.NaN);
            } else if (host.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                    != PackageManager.PERMISSION_GRANTED) {
                waitingPermission = true;
                try {
                    host.requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, REQUEST);
                } catch (RuntimeException e) {
                    waitingPermission = false;
                    finish(null, "denied");
                }
            } else locate();
        });
    }

    void permission(int code, int[] grants) {
        if (closed || code != REQUEST || !waitingPermission) return;
        waitingPermission = false;
        if (grants.length == 0 || grants[0] != PackageManager.PERMISSION_GRANTED) finish(null, "denied");
        else locate();
    }

    @SuppressWarnings("deprecation")
    private void locate() {
        try {
            if (manager == null || !manager.isProviderEnabled(PROVIDER)) {
                finish(null, "location");
                return;
            }
            ui.postDelayed(timeout, 15000);
            if (Build.VERSION.SDK_INT >= 30) {
                CancellationSignal current = new CancellationSignal();
                signal = current;
                manager.getCurrentLocation(PROVIDER, current, host.getMainExecutor(), point -> {
                    if (signal == current) located(point);
                });
            } else {
                legacy = new LocationListener() {
                    public void onLocationChanged(Location point) { if (legacy == this) located(point); }
                    public void onProviderDisabled(String name) { if (legacy == this) located(null); }
                    public void onProviderEnabled(String name) {}
                    public void onStatusChanged(String name, int state, Bundle extra) {}
                };
                manager.requestSingleUpdate(PROVIDER, legacy, Looper.getMainLooper());
            }
        } catch (RuntimeException e) { located(null); }
    }

    private void located(Location point) {
        ui.removeCallbacks(timeout);
        CancellationSignal current = signal;
        signal = null;
        if (current != null) current.cancel();
        LocationListener previous = legacy;
        legacy = null;
        if (previous != null) {
            try { manager.removeUpdates(previous); } catch (RuntimeException ignored) {}
        }
        if (closed) return;
        if (point == null) finish(null, "location");
        else query("", point.getLatitude(), point.getLongitude());
    }

    void stop() {
        if (signal != null || legacy != null) located(null);
    }

    void close() {
        closed = true;
        stop();
        io.shutdownNow();
    }

    private void finish(JSONObject data, String error) {
        ui.post(() -> {
            busy = false;
            if (closed || host.isDestroyed()) return;
            String payload = data == null ? "null" : JSONObject.quote(data.toString());
            view.evaluateJavascript("forecastReceive(" + payload + "," + JSONObject.quote(error) + ")", null);
        });
    }

    private void query(String city, double latitude, double longitude) {
        io.execute(() -> {
            try {
                double lat = latitude, lon = longitude;
                String name = "";
                if (!city.isEmpty()) {
                    String encoded = URLEncoder.encode(city, "UTF-8");
                    JSONArray matches = read("https://geocoding-api.open-meteo.com/v1/search?name="
                            + encoded + "&count=1&language=ru").optJSONArray("results");
                    if (matches == null || matches.length() == 0) { finish(null, "city"); return; }
                    JSONObject match = matches.getJSONObject(0);
                    lat = match.getDouble("latitude");
                    lon = match.getDouble("longitude");
                    name = match.getString("name") + " " + match.optString("country_code", "");
                }
                if (!Double.isFinite(lat) || !Double.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
                    throw new IOException();
                lat = Math.round(lat * 10) / 10.0;
                lon = Math.round(lon * 10) / 10.0;
                JSONObject source = read("https://api.open-meteo.com/v1/forecast?latitude=" + lat
                        + "&longitude=" + lon + "&current=temperature_2m,weather_code"
                        + "&daily=temperature_2m_min,temperature_2m_max,weather_code&forecast_days=4&timezone=auto");
                finish(new JSONObject().put("name", name).put("lat", lat).put("lon", lon)
                        .put("current", source.getJSONObject("current"))
                        .put("daily", source.getJSONObject("daily")), "");
            } catch (Exception e) { finish(null, "offline"); }
        });
    }

    private static JSONObject read(String endpoint) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(endpoint).openConnection();
        connection.setUseCaches(false);
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(6500);
        connection.setReadTimeout(8000);
        try {
            if (connection.getResponseCode() != 200) throw new IOException();
            try (InputStream input = connection.getInputStream()) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                byte[] chunk = new byte[2048];
                int n;
                while ((n = input.read(chunk)) != -1) {
                    if (bytes.size() + n > 32768) throw new IOException();
                    bytes.write(chunk, 0, n);
                }
                return new JSONObject(bytes.toString("UTF-8"));
            }
        } finally { connection.disconnect(); }
    }
}

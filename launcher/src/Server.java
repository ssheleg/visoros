package org.visoros.home.lab;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.widget.Toast;
import org.json.JSONException;
import org.json.JSONObject;

/** Explicit handoff to the separately signed companion. No network or service control. */
final class Server {
    static final String PKG = "dev.homedroid";
    private static final String RELEASE = "https://github.com/sudiptacmd/homedroid/releases/tag/v2.1.1";
    private static final String SIGNER = "6c88b998279bedaa1ff6725d25aa9d570b130bb415280874101ae0a2858eb5b4";
    private final Home activity;
    private final Inbox panels;

    Server(Home activity, Inbox panels) {
        this.activity = activity;
        this.panels = panels;
    }

    static boolean trusted(Activity activity) {
        byte[] digest = new byte[32];
        for (int i = 0; i < digest.length; i++)
            digest[i] = (byte)Integer.parseInt(SIGNER.substring(i*2, i*2+2), 16);
        try {
            return activity.getPackageManager().hasSigningCertificate(PKG, digest, PackageManager.CERT_INPUT_SHA256);
        } catch (RuntimeException unavailable) { return false; }
    }

    String info() {
        JSONObject data = new JSONObject();
        try {
            data.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "");
            data.put("api", Build.VERSION.SDK_INT);
            data.put("state", "unknown");
            try {
                PowerManager power = activity.getSystemService(PowerManager.class);
                data.put("heat", power.getCurrentThermalStatus());
                data.put("saving", power.isPowerSaveMode());
            } catch (RuntimeException ignored) {}
            try {
                PackageInfo pkg = activity.getPackageManager().getPackageInfo(PKG, 0);
                if (trusted(activity)) {
                    data.put("state", "verified");
                    data.put("version", pkg.versionName);
                    data.put("status", panels.state(1));
                    data.put("clock", panels.state(2));
                } else data.put("state", "untrusted");
            } catch (PackageManager.NameNotFoundException absent) { data.put("state", "missing"); }
        } catch (RuntimeException | JSONException ignored) {}
        return data.toString();
    }

    void act(int id) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        try {
            if (id == 3 || id == 4) { panels.forget(id - 2); return; }
            if (id == 5) { activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASE))); return; }
            if (!trusted(activity)) throw new IllegalStateException();
            if (id == 0) activity.startActivity(new Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER).setClassName(PKG, PKG+".MainActivity"));
            else if (id == 1 || id == 2) panels.open(id);
        } catch (RuntimeException unavailable) {
            Toast.makeText(activity, activity.localized("Check that HomeDroid and a browser are installed",
                "Проверьте установку HomeDroid и доступность браузера"), Toast.LENGTH_LONG).show();
        }
    }
}

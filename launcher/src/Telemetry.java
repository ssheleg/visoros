package org.visoros.home.lab;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.StatFs;
import org.json.JSONException;
import org.json.JSONObject;

/** On-demand, local measurements only. No listener registration or device identifiers. */
final class Telemetry {
    private final Activity host;

    Telemetry(Activity host) {
        this.host = host;
    }

    String read() {
        JSONObject data = new JSONObject();
        try {
            Intent info = host.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (info != null && info.getBooleanExtra(BatteryManager.EXTRA_PRESENT, true)) {
                int level = info.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int max = info.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (max > 0 && level >= 0 && level <= max) {
                    int status = info.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                    data.put("battery", Math.round(100.0 * level / max));
                    data.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING);
                }
            }
        } catch (RuntimeException | JSONException ignored) {}
        try {
            ActivityManager manager = host.getSystemService(ActivityManager.class);
            ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(memory);
            if (memory.totalMem > 0 && memory.availMem >= 0 && memory.availMem <= memory.totalMem) {
                data.put("ramUsed", memory.totalMem - memory.availMem);
                data.put("ramTotal", memory.totalMem);
            }
        } catch (RuntimeException | JSONException ignored) {}
        try {
            StatFs disk = new StatFs(host.getFilesDir().getAbsolutePath());
            data.put("diskFree", disk.getAvailableBytes());
            data.put("diskTotal", disk.getTotalBytes());
        } catch (RuntimeException | JSONException ignored) {}
        return data.toString();
    }
}

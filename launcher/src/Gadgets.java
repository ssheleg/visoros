package org.visoros.home.lab;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Read current host peripherals and available audio output types only. */
final class Gadgets {
    private final Activity host;

    Gadgets(Activity host) {
        this.host = host;
    }

    private static int category(UsbDevice device) {
        int type = device.getDeviceClass();
        if (type != UsbConstants.USB_CLASS_PER_INTERFACE || device.getInterfaceCount() == 0) return type;
        int first = device.getInterface(0).getInterfaceClass();
        for (int i = 1; i < device.getInterfaceCount(); i++) {
            if (device.getInterface(i).getInterfaceClass() != first) return type;
        }
        return first;
    }

    String read() {
        JSONObject out = new JSONObject();
        try {
            boolean supported = host.getPackageManager().hasSystemFeature(PackageManager.FEATURE_USB_HOST);
            out.put("host", supported);
            if (supported) {
                UsbManager manager = host.getSystemService(UsbManager.class);
                JSONArray items = new JSONArray();
                for (UsbDevice device : manager.getDeviceList().values()) {
                    items.put(new JSONObject().put("type", category(device))
                            .put("vid", device.getVendorId()).put("pid", device.getProductId()));
                }
                out.put("usb", items);
            }
        } catch (RuntimeException | JSONException ignored) {}
        try {
            AudioManager audio = host.getSystemService(AudioManager.class);
            JSONArray outputs = new JSONArray();
            for (AudioDeviceInfo info : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                outputs.put(info.getType());
            }
            out.put("audio", outputs);
        } catch (RuntimeException | JSONException ignored) {}
        return out.toString();
    }
}

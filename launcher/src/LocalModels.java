package org.visoros.home.lab;

import android.webkit.WebView;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.*;

final class LocalModels {
    private final WebView view;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService clock = Executors.newSingleThreadScheduledExecutor();
    private volatile Job current;
    private volatile boolean closed;

    LocalModels(WebView view) { this.view = view; }

    private void send(int id, String result) {
        view.post(() -> {
            if (!closed) view.evaluateJavascript("window.visorModels.receive(" + id + "," + result + ")", null);
        });
    }

    private String error(String code) { return "{\"error\":\"" + code + "\"}"; }

    synchronized void request(int id, String op, String model, String text) {
        if (closed) return;
        if (current != null) { send(id, error("busy")); return; }
        Job job = current = new Job(id);
        int seconds = "pull".equals(op) ? 900 : "chat".equals(op) ? 120 : 8;
        job.alarm = clock.schedule(() -> finish(job, error("timeout")), seconds, TimeUnit.SECONDS);
        worker.execute(() -> {
            if (job != current) return;
            String response;
            try { response = job.run(op, model, text, seconds); }
            catch (ConnectException e) { response = error("offline"); }
            catch (SocketTimeoutException e) { response = error("timeout"); }
            catch (Exception e) { response = error("failed"); }
            finish(job, response);
        });
    }

    private synchronized void finish(Job job, String result) {
        if (current != job) return;
        current = null;
        job.alarm.cancel(false);
        HttpURLConnection conn = job.connection;
        if (conn != null) clock.execute(conn::disconnect);
        if (result != null) send(job.id, result);
    }

    synchronized void cancel(int id) {
        if (current != null && id == current.id) finish(current, null);
    }

    synchronized void close() {
        closed = true;
        if (current != null) finish(current, null);
        worker.shutdownNow();
        clock.shutdown();
    }

    private final class Job {
        final int id;
        ScheduledFuture<?> alarm;
        volatile HttpURLConnection connection;

        Job(int id) { this.id = id; }

        JSONObject call(String op, JSONObject body, int seconds) throws Exception {
            URL url = new URL("http://127.0.0.1:11434/api/" + op);
            HttpURLConnection c = connection = (HttpURLConnection)url.openConnection(Proxy.NO_PROXY);
            try {
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setConnectTimeout(2500);
                c.setReadTimeout(seconds * 1000);
                if (current != this) throw new IOException();
                if (body != null) {
                    byte[] data = body.toString().getBytes("UTF-8");
                    c.setRequestMethod("POST");
                    c.setRequestProperty("Content-Type","application/json");
                    c.setFixedLengthStreamingMode(data.length);
                    c.setDoOutput(true);
                    try (OutputStream out = c.getOutputStream()) {
                        if (current == this) out.write(data);
                    }
                }
                if (c.getResponseCode() != 200) throw new IOException();
                try (InputStream in = c.getInputStream()) {
                    ByteArrayOutputStream data = new ByteArrayOutputStream();
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (current != this || data.size() + n > 131072) throw new IOException();
                        data.write(buf, 0, n);
                    }
                    JSONObject result = new JSONObject(data.toString("UTF-8"));
                    if (result.has("error")) throw new IOException();
                    return result;
                }
            } finally {
                connection = null;
                c.disconnect();
            }
        }

        String run(String op, String model, String text, int seconds) throws Exception {
            if ("pull".equals(op)) {
                if (!"qwen3:0.6b".equals(model)) return error("unsupported");
                JSONObject result = call("pull", new JSONObject().put("model",model).put("stream",false), seconds);
                return "success".equals(result.optString("status")) ? "{\"installed\":true}" : error("failed");
            }
            boolean chat = "chat".equals(op);
            if (!"tags".equals(op) && !(chat && model != null && model.length() <= 128 &&
                text != null && text.length() <= 4096 && !text.trim().isEmpty())) return error("unsupported");
            JSONArray tags = call("tags", null, 8).getJSONArray("models");
            JSONArray local = new JSONArray();
            boolean found = false;
            for (int i = 0; i < tags.length(); i++) {
                JSONObject t = tags.optJSONObject(i);
                if (t == null || t.has("remote_model") || t.has("remote_host")) continue;
                String name = t.optString("name","");
                long size = t.optLong("size",0);
                if (size <= 0 || !name.matches("[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}") ||
                        name.toLowerCase(java.util.Locale.ROOT).contains("cloud")) continue;
                if (name.equals(model)) found = true;
                if (local.length()<128) local.put(new JSONObject().put("name",name).put("size",size));
            }
            if (!chat) return new JSONObject().put("models",local).toString();
            if (!found) return error("unsupported");
            JSONObject msg = new JSONObject().put("role","user").put("content",text+"\n");
            JSONObject body = new JSONObject().put("model",model).put("stream",false)
                .put("options",new JSONObject().put("num_predict",256).put("temperature",0)).put("messages",new JSONArray().put(msg));
            if (model.startsWith("qwen3:")) body.put("think",false);
            JSONObject reply = call("chat", body, seconds);
            Object answer = reply.getJSONObject("message").get("content");
            if (!(answer instanceof String) || ((String)answer).trim().isEmpty() ||
                ((String)answer).length()>16384) return error("failed");
            return new JSONObject().put("answer",answer).toString();
        }
    }
}

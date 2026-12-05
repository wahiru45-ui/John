package kr.matbap.bank;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** 입금 문자를 가게 Firebase(bankIn)로 보내는 일 */
public final class Sender {
    static final String API_KEY = "AIzaSyC2zCKXtWxY9vgHf2bS_L1bvuXUUvKQpSA";
    static final String PROJECT = "house-order-a689f";
    static final String REFERER = "https://wahiru45-ui.github.io/";

    private Sender() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("bank", Context.MODE_PRIVATE);
    }

    static boolean loggedIn(Context c) {
        return prefs(c).getString("refresh", null) != null;
    }

    /** 문자가 입금 문자인지 (출금·배달앱 정산 자동입금은 직원 화면이 걸러 줌) */
    static boolean isDeposit(String text) {
        return text != null && text.contains("입금");
    }

    /** 잔액 뒤는 보내지 않음 */
    static String trim(String text) {
        int i = text.indexOf("잔액");
        String t = i >= 0 ? text.substring(0, i) : text;
        t = t.trim();
        return t.length() > 480 ? t.substring(0, 480) : t;
    }

    /** 같은 문자를 두 번 보내지 않게 (문자·알림 둘 다로 들어오거나 알림이 다시 뜰 때) */
    static synchronized boolean seen(Context c, String text) {
        String k = text.replaceAll("\\s", "");
        long now = System.currentTimeMillis();
        try {
            JSONObject m = new JSONObject(prefs(c).getString("seen", "{}"));
            JSONObject keep = new JSONObject();
            java.util.Iterator<String> it = m.keys();
            while (it.hasNext()) {
                String x = it.next();
                long t = m.optLong(x);
                if (now - t < 6 * 3600 * 1000L) keep.put(x, t);
            }
            boolean dup = keep.has(k);
            if (!dup) keep.put(k, now);
            prefs(c).edit().putString("seen", keep.toString()).apply();
            return dup;
        } catch (Exception e) {
            return false;
        }
    }

    // ---------- 로그인 ----------

    /** 이메일·비밀번호로 로그인. 실패하면 이유 문장을 돌려줌, 성공하면 null */
    static String login(Context c, String email, String password) {
        try {
            JSONObject body = new JSONObject();
            body.put("email", email);
            body.put("password", password);
            body.put("returnSecureToken", true);
            JSONObject r = post("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY,
                    body.toString(), "application/json", null);
            saveToken(c, r.getString("idToken"), r.getString("refreshToken"), r.optString("expiresIn", "3600"));
            prefs(c).edit().putString("email", email).apply();
            return null;
        } catch (HttpError e) {
            String m = e.body == null ? "" : e.body;
            if (m.contains("INVALID") || m.contains("EMAIL_NOT_FOUND") || m.contains("PASSWORD"))
                return "이메일이나 비밀번호가 맞지 않아요";
            if (m.contains("TOO_MANY")) return "로그인 시도가 너무 많아요. 잠시 뒤 다시 해 주세요";
            return "로그인하지 못했어요 (" + e.code + ")";
        } catch (Exception e) {
            return "인터넷 연결을 확인해 주세요";
        }
    }

    static void logout(Context c) {
        prefs(c).edit().remove("refresh").remove("id").remove("exp").apply();
    }

    private static void saveToken(Context c, String id, String refresh, String expiresIn) {
        long exp = System.currentTimeMillis() + (Long.parseLong(expiresIn) - 300) * 1000L;
        prefs(c).edit().putString("id", id).putString("refresh", refresh).putLong("exp", exp).apply();
    }

    private static String token(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        String id = p.getString("id", null);
        if (id != null && System.currentTimeMillis() < p.getLong("exp", 0)) return id;
        String refresh = p.getString("refresh", null);
        if (refresh == null) throw new Exception("로그인이 필요해요");
        JSONObject r = post("https://securetoken.googleapis.com/v1/token?key=" + API_KEY,
                "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refresh, "UTF-8"),
                "application/x-www-form-urlencoded", null);
        saveToken(c, r.getString("id_token"), r.getString("refresh_token"), r.optString("expires_in", "3600"));
        return r.getString("id_token");
    }

    // ---------- 보내기 ----------

    /** 문자를 대기열에 넣고 바로 보내 봄 */
    static void enqueue(Context c, String text) {
        synchronized (Sender.class) {
            try {
                JSONArray q = new JSONArray(prefs(c).getString("queue", "[]"));
                JSONObject item = new JSONObject();
                item.put("text", text);
                item.put("at", iso(new Date()));
                q.put(item);
                prefs(c).edit().putString("queue", q.toString()).apply();
            } catch (Exception ignored) {}
        }
        flush(c);
    }

    /** 대기열을 모두 보냄. 다 보내면 true */
    static boolean flush(Context c) {
        synchronized (Sender.class) {
            JSONArray q;
            try {
                q = new JSONArray(prefs(c).getString("queue", "[]"));
            } catch (Exception e) {
                q = new JSONArray();
            }
            JSONArray left = new JSONArray();
            boolean failed = false;
            for (int i = 0; i < q.length(); i++) {
                JSONObject item = q.optJSONObject(i);
                if (item == null) continue;
                if (failed) { left.put(item); continue; }
                try {
                    send(c, item.getString("text"), item.getString("at"));
                    addLog(c, "✔ 보냄", item.getString("text"));
                } catch (Exception e) {
                    failed = true;
                    left.put(item);
                    addLog(c, "⏳ 못 보냄 (" + e.getMessage() + ") — 인터넷 되면 다시 보내요", item.optString("text"));
                }
            }
            prefs(c).edit().putString("queue", left.toString()).apply();
            if (left.length() > 0) scheduleRetry(c);
            return left.length() == 0;
        }
    }

    static int pending(Context c) {
        try {
            return new JSONArray(prefs(c).getString("queue", "[]")).length();
        } catch (Exception e) {
            return 0;
        }
    }

    private static void send(Context c, String text, String at) throws Exception {
        JSONObject fields = new JSONObject();
        fields.put("text", new JSONObject().put("stringValue", text));
        fields.put("at", new JSONObject().put("stringValue", at));
        JSONObject doc = new JSONObject().put("fields", fields);
        try {
            post("https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/bankIn",
                    doc.toString(), "application/json", token(c));
        } catch (HttpError e) {
            if (e.code == 401) { // 열쇠가 만료됨 → 한 번 새로 받아서 다시
                prefs(c).edit().remove("id").apply();
                post("https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/bankIn",
                        doc.toString(), "application/json", token(c));
            } else if (e.code == 403) {
                throw new Exception("권한 없음");
            } else {
                throw new Exception("서버 " + e.code);
            }
        }
    }

    static void scheduleRetry(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        js.schedule(new JobInfo.Builder(7, new ComponentName(c, RetryJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setMinimumLatency(15000)
                .setBackoffCriteria(30000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .build());
    }

    // ---------- 기록 ----------

    static void addLog(Context c, String result, String text) {
        try {
            JSONArray log = new JSONArray(prefs(c).getString("log", "[]"));
            JSONObject e = new JSONObject();
            e.put("t", new SimpleDateFormat("M/d HH:mm", Locale.KOREA).format(new Date()));
            e.put("r", result);
            e.put("x", text.replace("\n", " ").length() > 40 ? text.replace("\n", " ").substring(0, 40) + "…" : text.replace("\n", " "));
            JSONArray out = new JSONArray();
            out.put(e);
            for (int i = 0; i < log.length() && i < 19; i++) out.put(log.get(i));
            prefs(c).edit().putString("log", out.toString()).apply();
        } catch (Exception ignored) {}
    }

    static String iso(Date d) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(d);
    }

    // ---------- 인터넷 요청 ----------

    static class HttpError extends Exception {
        final int code;
        final String body;
        HttpError(int code, String body) {
            super("HTTP " + code);
            this.code = code;
            this.body = body;
        }
    }

    private static JSONObject post(String url, String body, String type, String bearer) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(20000);
        h.setRequestMethod("POST");
        h.setDoOutput(true);
        h.setRequestProperty("Content-Type", type + "; charset=utf-8");
        h.setRequestProperty("Referer", REFERER);
        if (bearer != null) h.setRequestProperty("Authorization", "Bearer " + bearer);
        try (OutputStream o = h.getOutputStream()) {
            o.write(body.getBytes(StandardCharsets.UTF_8));
        }
        int code = h.getResponseCode();
        InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
        String res = read(in);
        h.disconnect();
        if (code >= 400) throw new HttpError(code, res);
        return new JSONObject(res.isEmpty() ? "{}" : res);
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return b.toString("UTF-8");
    }
}

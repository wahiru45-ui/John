package kr.matbap.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 한집 배달: 배달 중인 기사 위치를 서버로 보내는 서비스.
 * - 기사가 화면에서 '배달 출발'을 누르면 시작하고, '배달 완료'를 누르면 멈춰요.
 * - 폰 화면을 꺼도, 내비를 켜도 계속 보내요 (위쪽 알림창에 '위치 보내는 중'이 떠 있어요).
 * - 서버가 "그만"이라고 답하거나(배달이 끝남·근무 끝) 14시간이 지나면 스스로 멈춰요.
 */
public class LocService extends Service implements LocationListener {
    static final String API = "https://plain-sunset-1525.wahiru45.workers.dev/loc";
    static final String CH = "loc";
    static final int NID = 7301;
    static final long SEND_GAP = 8000, MAX_RUN = 14 * 60 * 60 * 1000L;   // 근무 끝을 깜빡해도 14시간 뒤에는 꺼져요

    private final Map<String, String> jobs = new ConcurrentHashMap<>();   // 주문번호 → 열쇠
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService net = Executors.newSingleThreadExecutor();
    private LocationManager lm;
    private volatile Location last;
    private long lastSend = 0, startedAt = 0;
    private boolean listening = false;

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (jobs.isEmpty() || System.currentTimeMillis() - startedAt > MAX_RUN) { shutdown(); return; }
            send(false);   // 멈춰 서 있어도 '방금 위치'로 보이게 10초마다 한 번
            handler.postDelayed(this, 10000);
        }
    };

    static void start(Context c, String id, String k) {
        Intent i = new Intent(c, LocService.class).setAction("start").putExtra("id", id).putExtra("k", k);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    static void stop(Context c, String id) {
        try { c.startService(new Intent(c, LocService.class).setAction("stop").putExtra("id", id)); } catch (Exception ignored) { }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences sp = getSharedPreferences("loc", MODE_PRIVATE);
        if (intent == null) {   // 시스템이 다시 살렸을 때: 적어 둔 배달을 이어서
            for (Map.Entry<String, ?> e : sp.getAll().entrySet()) if (e.getValue() instanceof String) jobs.put(e.getKey(), (String) e.getValue());
        } else if ("stop".equals(intent.getAction())) {
            String id = intent.getStringExtra("id");
            if (id != null) { jobs.remove(id); sp.edit().remove(id).apply(); }
        } else {
            String id = intent.getStringExtra("id"), k = intent.getStringExtra("k");
            if (id != null && k != null) { jobs.put(id, k); sp.edit().putString(id, k).apply(); }
        }
        if (jobs.isEmpty()) { shutdown(); return START_NOT_STICKY; }
        try {
            Notification n = note();
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NID, n);
        } catch (Exception e) { shutdown(); return START_NOT_STICKY; }   // 위치 권한이 없으면 시작하지 못해요
        if (startedAt == 0) startedAt = System.currentTimeMillis();
        listen();
        handler.removeCallbacks(tick);
        handler.postDelayed(tick, 3000);
        return START_STICKY;
    }

    private void listen() {
        if (listening) return;
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (lm == null) return;
        try {
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 5000, 5f, this, Looper.getMainLooper());
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 8000, 10f, this, Looper.getMainLooper());
            listening = true;
            Location g = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (g == null) g = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (g != null && System.currentTimeMillis() - g.getTime() < 60000) last = g;
        } catch (SecurityException ignored) { }
    }

    @Override
    public void onLocationChanged(Location loc) {
        if (loc == null) return;
        // 더 부정확한 위치(기지국)가 방금 받은 정확한 위치(GPS)를 덮어쓰지 않게
        Location p = last;
        if (p != null && loc.getTime() - p.getTime() < 15000 && loc.hasAccuracy() && p.hasAccuracy() && loc.getAccuracy() > p.getAccuracy() * 2) return;
        last = loc;
        send(false);
    }

    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }

    private void send(boolean force) {
        final Location l = last;
        long now = System.currentTimeMillis();
        if (l == null || (!force && now - lastSend < SEND_GAP)) return;
        lastSend = now;
        for (final Map.Entry<String, String> e : jobs.entrySet()) {
            final String id = e.getKey(), k = e.getValue();
            net.execute(() -> {
                String res = post(String.format(Locale.US, "{\"id\":\"%s\",\"k\":\"%s\",\"lat\":%.6f,\"lng\":%.6f}", id, k, l.getLatitude(), l.getLongitude()));
                if (res != null && res.replace(" ", "").contains("\"stop\":true")) {   // 배달이 끝났어요 → 이 주문은 그만 보내요
                    jobs.remove(id);
                    getSharedPreferences("loc", MODE_PRIVATE).edit().remove(id).apply();
                    if (jobs.isEmpty()) handler.post(this::shutdown);
                }
            });
        }
    }

    private static String post(String body) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(API).openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
            if (in == null) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[1024]; int n;
            while ((n = in.read(buf)) > 0 && b.size() < 4096) b.write(buf, 0, n);
            in.close();
            return b.toString("UTF-8");
        } catch (Exception e) {
            return null;   // 인터넷이 잠깐 끊겨도 다음 번에 다시 보내요
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private Notification note() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "근무·배달 중 위치 보내기", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("근무 중이거나 배달 중일 때 가게(한집 배달은 손님에게도)에 기사 위치를 보내는 동안 떠 있어요");
            nm.createNotificationChannel(ch);
        }
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        return b.setContentTitle(getString(R.string.app_name) + " · 위치 보내는 중")
                .setContentText("근무 중이거나 배달 중이에요. 근무 끝·배달 완료를 누르면 꺼져요")
                .setSmallIcon(android.R.drawable.ic_menu_mylocation)
                .setOngoing(true)
                .setContentIntent(open)
                .build();
    }

    private void shutdown() {
        handler.removeCallbacks(tick);
        if (listening && lm != null) { try { lm.removeUpdates(this); } catch (Exception ignored) { } }
        listening = false;
        jobs.clear();
        getSharedPreferences("loc", MODE_PRIVATE).edit().clear().apply();
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception ignored) { }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        if (listening && lm != null) { try { lm.removeUpdates(this); } catch (Exception ignored) { } }
        net.shutdown();
        super.onDestroy();
    }
}

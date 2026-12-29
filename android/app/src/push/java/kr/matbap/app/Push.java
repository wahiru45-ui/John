package kr.matbap.app;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import com.google.firebase.messaging.FirebaseMessaging;

/** 손님 앱 알림 받기 (주문 상태·도시락 소식) */
final class Push {
    static final String CHANNEL = "orders";
    /** 외부기사 앱 전용: 새 콜 알림 칸 (앱에 들어 있는 크고 긴 소리). 소리 파일이 없는 앱에서는 안 만들어요 */
    static final String CALLS = "calls";
    private static volatile String token = "";

    private Push() {}

    static void init(Activity a) {
        try {
            channel(a);
            if (Build.VERSION.SDK_INT >= 33
                    && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 201);
            }
            FirebaseMessaging fm = FirebaseMessaging.getInstance();
            fm.getToken().addOnSuccessListener(t -> token = t == null ? "" : t);
            if (!BuildConfig.PUSH_TOPIC.isEmpty()) fm.subscribeToTopic(BuildConfig.PUSH_TOPIC);
        } catch (Exception e) {
            Log.w("Push", "알림 준비 실패", e);
        }
    }

    static String token() {
        return token;
    }

    static void setToken(String t) {
        token = t == null ? "" : t;
    }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "주문 알림", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("주문 접수, 배달 출발, 도시락 소식을 알려 드려요");
            ch.enableVibration(true);
            ch.setLightColor(Color.RED);
            nm.createNotificationChannel(ch);
        }
        int snd = callSound(c);
        if (snd != 0 && nm.getNotificationChannel(CALLS) == null) {
            NotificationChannel ch = new NotificationChannel(CALLS, "새 콜 알림", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("새 배달 콜과 음식 준비를 큰 소리로 알려 드려요");
            ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + snd),
                    new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 500, 200, 500, 200, 500, 200, 800});
            ch.enableLights(true);
            ch.setLightColor(Color.RED);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }

    /** 앱에 들어 있는 새 콜 소리 (외부기사 앱에만 있어요). 없으면 0 */
    static int callSound(Context c) {
        try { return c.getResources().getIdentifier("call_alarm", "raw", c.getPackageName()); } catch (Exception e) { return 0; }
    }

    /** 앱을 보고 있을 때 온 알림도 위에 띄움 */
    static void show(Context c, String title, String body, String url) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (url != null) i.putExtra("url", url);
        PendingIntent pi = PendingIntent.getActivity(c, (int) System.currentTimeMillis(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int snd = callSound(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, snd != 0 ? CALLS : CHANNEL)
                : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_bowl)
                .setContentTitle(title == null ? "맛있는밥집" : title)
                .setContentText(body == null ? "" : body)
                .setStyle(new Notification.BigTextStyle().bigText(body == null ? "" : body))
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) {
            b.setPriority(Notification.PRIORITY_HIGH);
            if (snd != 0) b.setDefaults(Notification.DEFAULT_LIGHTS).setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + snd)).setVibrate(new long[]{0, 500, 200, 500, 200, 500, 200, 800});
            else b.setDefaults(Notification.DEFAULT_ALL);
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }
}

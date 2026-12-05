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
import android.os.Build;
import android.util.Log;

import com.google.firebase.messaging.FirebaseMessaging;

/** 손님 앱 알림 받기 (주문 상태·도시락 소식) */
final class Push {
    static final String CHANNEL = "orders";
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
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "주문 알림", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("주문 접수, 배달 출발, 도시락 소식을 알려 드려요");
        ch.enableVibration(true);
        ch.setLightColor(Color.RED);
        nm.createNotificationChannel(ch);
    }

    /** 앱을 보고 있을 때 온 알림도 위에 띄움 */
    static void show(Context c, String title, String body, String url) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (url != null) i.putExtra("url", url);
        PendingIntent pi = PendingIntent.getActivity(c, (int) System.currentTimeMillis(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, CHANNEL)
                : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_bowl)
                .setContentTitle(title == null ? "맛있는밥집" : title)
                .setContentText(body == null ? "" : body)
                .setStyle(new Notification.BigTextStyle().bigText(body == null ? "" : body))
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }
}

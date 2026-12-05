package kr.matbap.bank;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** 문자 앱 알림에서 농협 입금 문자를 읽음 (RCS '알림' 메시지는 문자로 안 들어와서 이 방법이 필요) */
public class NotiListener extends NotificationListenerService {

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (!Sender.loggedIn(this)) return;
            String pkg = sbn.getPackageName() == null ? "" : sbn.getPackageName();
            if (pkg.equals(getPackageName())) return;
            Notification n = sbn.getNotification();
            if (n == null) return;
            Bundle ex = n.extras;
            String title = str(ex.getCharSequence(Notification.EXTRA_TITLE));
            String best = "";
            for (String t : new String[]{
                    str(ex.getCharSequence(Notification.EXTRA_BIG_TEXT)),
                    str(ex.getCharSequence(Notification.EXTRA_TEXT)),
                    lastMessage(ex)}) {
                if (t.contains("입금") && t.length() > best.length()) best = t;
            }
            if (best.isEmpty()) return;
            String all = title + " " + best;
            if (!(all.contains("농협") || all.contains("NH") || all.contains("1588-2100") || all.contains("15882100"))) return;
            final String text = Sender.trim(best);
            if (Sender.seen(this, text)) return;
            new Thread(() -> Sender.enqueue(getApplicationContext(), text)).start();
        } catch (Exception ignored) {}
    }

    private static String lastMessage(Bundle ex) {
        Parcelable[] msgs = ex.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (msgs == null || msgs.length == 0) return "";
        Parcelable p = msgs[msgs.length - 1];
        if (p instanceof Bundle) return str(((Bundle) p).getCharSequence("text"));
        return "";
    }

    private static String str(CharSequence c) {
        return c == null ? "" : c.toString();
    }
}

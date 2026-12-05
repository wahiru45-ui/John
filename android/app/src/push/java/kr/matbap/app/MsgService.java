package kr.matbap.app;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class MsgService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String t) {
        Push.setToken(t);
    }

    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        String title = m.getNotification() != null ? m.getNotification().getTitle() : d.get("title");
        String body = m.getNotification() != null ? m.getNotification().getBody() : d.get("body");
        Push.show(this, title, body, d.get("url"));
    }
}

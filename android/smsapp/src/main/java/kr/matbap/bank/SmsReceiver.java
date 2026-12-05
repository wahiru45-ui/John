package kr.matbap.bank;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

import java.util.LinkedHashMap;
import java.util.Map;

/** 문자가 오면: 입금 문자만 골라서 가게로 보냄 */
public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        if (!Sender.loggedIn(context)) return;

        SmsMessage[] msgs = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (msgs == null) return;

        // 긴 문자는 여러 조각으로 오니 보낸 번호별로 합침
        Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        for (SmsMessage m : msgs) {
            if (m == null) continue;
            String from = m.getDisplayOriginatingAddress();
            if (from == null) from = "";
            StringBuilder sb = bySender.get(from);
            if (sb == null) { sb = new StringBuilder(); bySender.put(from, sb); }
            sb.append(m.getDisplayMessageBody());
        }

        final Context app = context.getApplicationContext();
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                for (StringBuilder sb : bySender.values()) {
                    String text = sb.toString();
                    if (Sender.isDeposit(text) && !Sender.seen(app, Sender.trim(text))) Sender.enqueue(app, Sender.trim(text));
                }
            } finally {
                pr.finish();
            }
        }).start();
    }
}

package kr.matbap.app;

import android.app.Activity;

/** 가게·배달기사 앱은 알림 받기를 쓰지 않음 */
final class Push {
    private Push() {}
    static void init(Activity a) {}
    static String token() { return ""; }
}

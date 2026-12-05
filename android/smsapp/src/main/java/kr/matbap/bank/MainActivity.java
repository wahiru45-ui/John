package kr.matbap.bank;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/** 입금알리미 첫 화면: 로그인 한 번, 문자 권한, 배터리 설정, 최근 기록 */
public class MainActivity extends Activity {

    private static final int INK = Color.parseColor("#1f1a15");
    private static final int SOFT = Color.parseColor("#6f6358");
    private static final int OK = Color.parseColor("#2f7d4f");
    private static final int RED = Color.parseColor("#c3321c");

    private LinearLayout box;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(OK);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor("#f6f1e8"));
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = dp(18);
        box.setPadding(p, p, p, p);
        sv.addView(box);
        setContentView(sv);
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
        // 열 때마다 못 보낸 문자가 있으면 다시 보내 봄
        if (Sender.loggedIn(this) && Sender.pending(this) > 0) {
            new Thread(() -> { Sender.flush(this); runOnUiThread(this::render); }).start();
        }
    }

    private void render() {
        box.removeAllViews();
        TextView title = text("맛있는밥집 입금알리미", 26, INK, true);
        box.addView(title);
        box.addView(text("농협 입금 문자가 오면 자동으로 가게 직원 화면(배달·포장 접수)에 보내요. 이 폰은 켜 두기만 하면 돼요.", 15, SOFT, false));
        space(14);

        boolean logged = Sender.loggedIn(this);
        boolean sms = Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED;
        boolean battery = batteryFree();
        boolean noti = notiAllowed();

        // 상태 카드
        String state;
        int color;
        if (logged && noti) { state = "✅ 작동 중"; color = OK; }
        else { state = "⚠️ 아래 설정을 마쳐 주세요"; color = RED; }
        TextView st = text(state, 22, Color.WHITE, true);
        st.setGravity(Gravity.CENTER);
        st.setPadding(dp(12), dp(16), dp(12), dp(16));
        st.setBackground(round(color));
        box.addView(st);
        int q = Sender.pending(this);
        if (q > 0) box.addView(text("⏳ 아직 못 보낸 문자 " + q + "건 — 인터넷이 되면 자동으로 다시 보내요", 14, RED, true));
        space(16);

        // 1. 로그인
        box.addView(step("1", "가게 직원 계정으로 로그인", logged));
        if (logged) {
            box.addView(text("로그인됨: " + Sender.prefs(this).getString("email", ""), 15, SOFT, false));
        } else {
            box.addView(text("직원 화면에 로그인할 때 쓰는 이메일과 비밀번호를 넣어 주세요. 처음 한 번만 하면 돼요.", 14, SOFT, false));
            final EditText email = input("이메일", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            final EditText pw = input("비밀번호", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            final TextView err = text("", 14, RED, true);
            final Button go = button("로그인", OK);
            go.setOnClickListener(v -> {
                String e = email.getText().toString().trim(), w = pw.getText().toString();
                if (e.isEmpty() || w.isEmpty()) { err.setText("이메일과 비밀번호를 모두 넣어 주세요"); return; }
                go.setEnabled(false);
                go.setText("로그인 중…");
                new Thread(() -> {
                    String why = Sender.login(this, e, w);
                    runOnUiThread(() -> {
                        if (why == null) render();
                        else { err.setText(why); go.setEnabled(true); go.setText("로그인"); }
                    });
                }).start();
            });
            box.addView(email);
            box.addView(pw);
            box.addView(go);
            box.addView(err);
        }
        space(14);

        // 2. 알림 읽기 (농협 '알림' 메시지는 이걸로 읽어요)
        box.addView(step("2", "알림 읽기 허용 (꼭 해 주세요)", noti));
        if (!noti) {
            box.addView(text("농협 입금 문자는 '알림' 모양 메시지로 와서, 휴대폰 알림을 읽어야 해요. 누른 뒤 목록에서 '입금알리미'를 켜 주세요.", 14, SOFT, false));
            Button nb = button("알림 읽기 허용하기", OK);
            nb.setOnClickListener(v -> {
                try { startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); }
                catch (Exception e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            });
            box.addView(nb);
            box.addView(text("'제한된 설정'이라며 안 켜지면: 설정 → 애플리케이션 → 입금알리미 → 오른쪽 위 ⋮ → 제한된 설정 허용 후 다시 해 주세요.", 13, SOFT, false));
        } else {
            box.addView(text("허용됨", 15, SOFT, false));
        }
        space(14);

        // 2-1. 문자 권한 (일반 문자로 올 때 대비)
        box.addView(step("·", "문자 읽기 허용 (일반 문자 대비)", sms));
        if (!sms) {
            Button b = button("문자 허용하기", OK);
            b.setOnClickListener(v -> requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS}, 1));
            box.addView(b);
            box.addView(text("입금 문자만 골라서 보내고, 잔액은 보내지 않아요.", 14, SOFT, false));
        } else {
            box.addView(text("허용됨", 15, SOFT, false));
        }
        space(14);

        // 3. 배터리
        box.addView(step("3", "배터리 제한 없음 (꼭 해 주세요)", battery));
        if (!battery) {
            box.addView(text("폰이 쉬는 동안에도 문자를 놓치지 않도록 해요. 누르고 \"허용\"을 눌러 주세요.", 14, SOFT, false));
            Button b = button("배터리 제한 풀기", OK);
            b.setOnClickListener(v -> {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + getPackageName())));
                }
            });
            box.addView(b);
        } else {
            box.addView(text("설정됨", 15, SOFT, false));
        }
        space(14);

        // 4. 매크로드로이드 끄기 안내
        box.addView(step("4", "매크로드로이드 '농협입금' 매크로 끄기", false));
        box.addView(text("이 앱이 작동하면 매크로드로이드는 꺼 주세요. 둘 다 켜 두면 같은 문자가 두 번 가서 직원 화면에 \"직접 확인\" 알림이 뜰 수 있어요.", 14, SOFT, false));
        space(18);

        // 연결 시험
        if (logged) {
            Button test = button("📨 연결 시험 보내기", INK);
            test.setOnClickListener(v -> {
                test.setEnabled(false);
                test.setText("보내는 중…");
                new Thread(() -> {
                    Sender.enqueue(this, "[연결 시험] 입금알리미 연결 확인용 문자예요");
                    runOnUiThread(this::render);
                }).start();
            });
            box.addView(test);
            box.addView(text("성공하면 아래 기록에 ✔ 보냄이 떠요. 직원 화면 '최근 입금 문자'에는 \"입금 문자로 못 읽음\"으로 한 줄 보이는데, 시험 문자라서 정상이에요.", 13, SOFT, false));
            space(18);
        }

        // 최근 기록
        box.addView(text("최근 기록", 18, INK, true));
        try {
            JSONArray log = new JSONArray(Sender.prefs(this).getString("log", "[]"));
            if (log.length() == 0) box.addView(text("아직 보낸 문자가 없어요", 14, SOFT, false));
            for (int i = 0; i < log.length(); i++) {
                JSONObject e = log.getJSONObject(i);
                String r = e.optString("r");
                box.addView(text(e.optString("t") + "  " + r + "\n" + e.optString("x"), 14,
                        r.startsWith("✔") ? OK : RED, false));
            }
        } catch (Exception ignored) {}
        space(24);

        if (logged) {
            Button out = button("로그아웃", Color.parseColor("#9a8f84"));
            out.setOnClickListener(v -> { Sender.logout(this); render(); });
            box.addView(out);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        render();
    }

    private boolean notiAllowed() {
        String s = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        return s != null && s.contains(getPackageName());
    }

    private boolean batteryFree() {
        if (Build.VERSION.SDK_INT < 23) return true;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    // ---------- 화면 조각 ----------

    private View step(String n, String label, boolean done) {
        TextView t = text((done ? "✅ " : n + ". ") + label, 18, INK, true);
        t.setPadding(0, dp(4), 0, dp(4));
        return t;
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(2), 0, dp(2));
        return t;
    }

    private EditText input(String hint, int type) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setInputType(type);
        e.setTextSize(17);
        e.setSingleLine(true);
        return e;
    }

    private Button button(String s, int color) {
        Button b = new Button(this);
        b.setText(s);
        b.setTextSize(17);
        b.setTextColor(Color.WHITE);
        b.setAllCaps(false);
        b.setBackground(round(color));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(54));
        lp.topMargin = dp(8);
        b.setLayoutParams(lp);
        return b;
    }

    private GradientDrawable round(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(14));
        return g;
    }

    private void space(int h) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, dp(h)));
        box.addView(v);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}

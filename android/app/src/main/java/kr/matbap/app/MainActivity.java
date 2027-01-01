package kr.matbap.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebBackForwardList;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {

    private static final int REQ_FILE = 101;
    private static final int REQ_VOICE = 104;
    private static final int REQ_PERM_WEB = 102;
    private static final int REQ_PERM_START = 103;

    /** 앱 밖(브라우저·지도 앱)으로 여는 주소 */
    private static final String[] EXTERNAL_HOSTS = {
            "map.kakao.com", "m.map.kakao.com", "map.naver.com", "m.map.naver.com",
            "naver.me", "play.google.com"
    };

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingWebPermission;
    private long lastBack = 0;
    private static final int REQ_PERM_LOC = 7302;
    private String[] pendingLoc = null;   // 위치 허용을 기다리는 한집 배달 (주문번호, 열쇠)
    // 화면 받기에 실패했을 때 스스로 다시 받아 보기 (순간 끊김에 안내 화면이 뜨지 않게)
    private String retryUrl = null;
    private int retryCount = 0;
    private boolean loadFailed = false;
    private long pausedAt = 0;
    /** 이만큼 쉬었다가 다시 열면 최신 화면으로 새로고침 */
    private static final long REFRESH_AFTER = 10 * 60 * 1000L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (BuildConfig.KEEP_SCREEN_ON) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        // 화면 위 상태바·아래 버튼줄에 가리지 않게 여백을 둠 (안드로이드 15 이상)
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#1f1a15"));
        root.addView(web);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(
                        android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.ime()
                                | android.view.WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, b);
            return insets;
        });
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " MatbapApp/" + BuildConfig.FLAVOR);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        // 화면이 처음부터 터치 입력을 받을 준비를 해 두어, 글자칸을 한 번만 눌러도 자판이 뜨게 함
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus(android.view.View.FOCUS_DOWN);
        // 손가락이 닿는 순간 화면이 입력을 받을 준비를 먼저 해요 (첫 터치에 글자칸이 제대로 연결되게)
        web.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN && !v.hasFocus()) v.requestFocus();
            return false;
        });
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "MatbapNative");

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            // 저장된 화면은 지우지 않아요 (매번 처음부터 다시 받아서 느렸음).
            // 첫 화면은 주소에 시각을 붙여 항상 새로 받고, 나머지는 서버에 '바뀌었는지'만 물어보고 바뀐 것만 받아요.
            String fromPush = getIntent() == null ? null : getIntent().getStringExtra("url");
            web.loadUrl(safeUrl(fromPush) != null ? safeUrl(fromPush)
                    : BuildConfig.START_URL + "?v=" + System.currentTimeMillis());
        }
        Push.init(this);

        // 안드로이드 13 이상 뒤로가기 (최신 방식)
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        if (BuildConfig.ASK_LOCATION && Build.VERSION.SDK_INT >= 23
                && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_PERM_START);
        }
    }

    /** 알림을 눌렀을 때 열 주소 (가게 웹 주소만 허용) */
    private static String safeUrl(String u) {
        return u != null && u.startsWith("https://wahiru45-ui.github.io/John/") ? u : null;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String u = safeUrl(intent == null ? null : intent.getStringExtra("url"));
        if (u != null) web.loadUrl(u);
    }

    // ===== 정해진 시간 동안 듣기 (말로 주문) =====
    private static final int REQ_MIC = 105;
    private android.speech.SpeechRecognizer sr;
    private final android.os.Handler srH = new android.os.Handler(android.os.Looper.getMainLooper());
    private final StringBuilder srText = new StringBuilder();
    private String srPartial = "";
    private boolean srOn = false;
    private long srUntil = 0;
    private int srRetry = 0;

    private void voiceJs(String js) {
        try { web.evaluateJavascript(js, null); } catch (Exception ignored) { }
    }

    private void voiceTimedStart(int seconds) {
        if (srOn) return;
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
            voiceJs("window.onMatbapVoiceError&&window.onMatbapVoiceError('마이크 사용을 허용한 뒤 다시 눌러 주세요.')");
            return;
        }
        if (!android.speech.SpeechRecognizer.isRecognitionAvailable(this)) {
            voiceJs("window.onMatbapVoiceError&&window.onMatbapVoiceError('이 폰에 구글 음성 인식이 없어요. 구글 앱을 설치하거나 켜 주세요.')");
            return;
        }
        try {
            if (sr == null) {
                sr = android.speech.SpeechRecognizer.createSpeechRecognizer(this);
                sr.setRecognitionListener(new android.speech.RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle b) { }
                    @Override public void onBeginningOfSpeech() { }
                    @Override public void onRmsChanged(float v) { }
                    @Override public void onBufferReceived(byte[] b) { }
                    @Override public void onEndOfSpeech() { }
                    @Override public void onEvent(int t, Bundle b) { }
                    @Override public void onPartialResults(Bundle b) {
                        if (!srOn) return;
                        ArrayList<String> rs = b == null ? null : b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
                        srPartial = rs != null && !rs.isEmpty() && rs.get(0) != null ? rs.get(0) : "";
                        voiceJs("window.onMatbapVoicePartial&&window.onMatbapVoicePartial(" + org.json.JSONObject.quote((srText + " " + srPartial).trim()) + ")");
                    }
                    @Override public void onResults(Bundle b) {
                        if (!srOn) return;
                        ArrayList<String> rs = b == null ? null : b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
                        if (rs != null && !rs.isEmpty() && rs.get(0) != null && !rs.get(0).trim().isEmpty()) srText.append(' ').append(rs.get(0).trim());
                        srPartial = "";
                        srRetry = 0;
                        voiceTimedNext();
                    }
                    @Override public void onError(int code) {
                        if (!srOn) return;
                        if (code == android.speech.SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                            srOn = false; srH.removeCallbacksAndMessages(null);
                            voiceJs("window.onMatbapVoiceError&&window.onMatbapVoiceError('마이크 사용을 허용해 주세요.')");
                            return;
                        }
                        if (!srPartial.isEmpty()) { srText.append(' ').append(srPartial.trim()); srPartial = ""; }
                        voiceTimedNext();   // 말이 없었거나 잠깐 끊긴 것: 시간이 남았으면 이어서 들어요
                    }
                });
            }
            srText.setLength(0); srPartial = ""; srRetry = 0; srOn = true;
            srUntil = android.os.SystemClock.elapsedRealtime() + seconds * 1000L;
            voiceTimedListen();
            srH.postDelayed(this::voiceTimedFinish, seconds * 1000L);
        } catch (Exception e) {
            srOn = false;
            voiceJs("window.onMatbapVoiceError&&window.onMatbapVoiceError('마이크를 켜지 못했어요. 다시 눌러 주세요.')");
        }
    }

    private void voiceTimedListen() {
        if (!srOn || sr == null) return;
        try {
            Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, "ko-KR");
            i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ko-KR");
            i.putExtra(android.speech.RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
            i.putExtra(android.speech.RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            sr.startListening(i);
        } catch (Exception e) {
            voiceTimedDeliver();
        }
    }

    /** 한 마디가 끝났을 때: 시간이 남았으면 이어서 듣고, 다 됐으면 돌려줘요 */
    private void voiceTimedNext() {
        if (!srOn) return;
        if (android.os.SystemClock.elapsedRealtime() < srUntil - 700 && srRetry++ < 40) srH.postDelayed(this::voiceTimedListen, 150);
        else voiceTimedDeliver();
    }

    /** 시간이 다 됐거나 버튼을 다시 눌렀을 때: 듣기를 멈추고 마지막 말을 기다려요 */
    private void voiceTimedFinish() {
        if (!srOn) return;
        srUntil = 0;
        try { if (sr != null) sr.stopListening(); } catch (Exception ignored) { }
        srH.postDelayed(this::voiceTimedDeliver, 1500);   // 마지막 결과가 안 오면 지금까지 들은 것만 돌려줘요
    }

    private void voiceTimedDeliver() {
        if (!srOn) return;
        srOn = false;
        srH.removeCallbacksAndMessages(null);
        String t = (srText + " " + srPartial).trim();
        try { if (sr != null) sr.cancel(); } catch (Exception ignored) { }
        if (t.isEmpty()) voiceJs("window.onMatbapVoiceEnd&&window.onMatbapVoiceEnd()");
        else voiceJs("window.onMatbapVoice&&window.onMatbapVoice(" + org.json.JSONObject.quote(t) + ")");
    }

    /** 웹 화면에서 부르는 앱 기능 */
    private class Bridge {
        @android.webkit.JavascriptInterface
        public String getPushToken() {
            return Push.token();
        }

        // 말로 주문: 구글 음성 인식 창을 띄우고, 알아들은 말을 화면(window.onMatbapVoice)으로 돌려줘요
        @android.webkit.JavascriptInterface
        public void startVoice() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, "ko-KR");
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ko-KR");
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, "주문을 말하고 끝에 '주문 완료'");
                    // 말하다 잠깐 쉬어도 바로 끊기지 않게 (폰에 따라 무시될 수 있어요)
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
                    i.putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
                    startActivityForResult(i, REQ_VOICE);
                } catch (Exception e) {
                    web.evaluateJavascript("window.onMatbapVoiceError&&window.onMatbapVoiceError('이 폰에 구글 음성 인식이 없어요. 구글 앱을 설치하거나 켜 주세요.')", null);
                }
            });
        }

        // 말로 주문(새 방식): 구글 창을 띄우지 않고 정해진 시간(보통 10초) 동안 계속 들어요.
        // 중간에 말이 끊겨도 시간이 남았으면 이어서 듣고, 끝나면 들은 말을 모두 합쳐 화면으로 돌려줘요.
        @android.webkit.JavascriptInterface
        public void startVoiceTimed(final int seconds) {
            runOnUiThread(() -> voiceTimedStart(Math.max(3, Math.min(60, seconds))));
        }

        // 듣는 중에 버튼을 다시 누르면 바로 끝내고 지금까지 들은 말을 돌려줘요
        @android.webkit.JavascriptInterface
        public void stopVoiceTimed() {
            runOnUiThread(() -> voiceTimedFinish());
        }

        // ===== 한집 배달: 배달 중인 기사 위치 보내기 (밥집 배달 앱만) =====
        // 화면에서 '배달 출발'을 누르면 불러요. 폰 화면을 꺼도 계속 보내요.
        @android.webkit.JavascriptInterface
        public boolean canLoc() {
            return BuildConfig.LOC_SHARE;
        }

        @android.webkit.JavascriptInterface
        public void startLoc(String id, String k) {
            if (!BuildConfig.LOC_SHARE || id == null || k == null) return;
            if (!id.matches("[A-Za-z0-9_-]{10,40}") || !k.matches("[a-f0-9]{32}")) return;
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    pendingLoc = new String[]{id, k};   // 위치를 허용하면 그때 시작해요
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_PERM_LOC);
                    return;
                }
                try { LocService.start(MainActivity.this, id, k); } catch (Exception ignored) { }
            });
        }

        @android.webkit.JavascriptInterface
        public void stopLoc(String id) {
            if (!BuildConfig.LOC_SHARE || id == null) return;
            runOnUiThread(() -> LocService.stop(MainActivity.this, id));
        }

        // 지금 깔린 앱이 몇 번째 버전인지 (가게 메뉴가 새 버전 안내를 띄울 때 봐요)
        @android.webkit.JavascriptInterface
        public int getVersion() {
            return BuildConfig.VERSION_CODE;
        }

        @android.webkit.JavascriptInterface
        public boolean isApp() {
            return true;
        }

        // 글자칸을 처음 눌렀는데 자판이 안 뜰 때 화면에서 불러 자판을 직접 띄움
        @android.webkit.JavascriptInterface
        public void showKeyboard() {
            runOnUiThread(() -> {
                android.view.inputmethod.InputMethodManager imm =
                        (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm == null) return;
                if (!web.hasFocus()) web.requestFocus();
                // 글자칸을 한 번 놓았다가 다시 잡아서 자판과 글자칸을 새로 연결한 뒤 자판을 띄워요
                // (억지로 띄우기만 하면 자판은 보이는데 글자가 안 써지는 문제가 생겨서)
                web.evaluateJavascript("(function(){var e=document.activeElement;if(e&&e.blur){e.blur();setTimeout(function(){e.focus();},0);}})()", null);
                web.postDelayed(() -> {
                    imm.restartInput(web);
                    imm.showSoftInput(web, 0);
                }, 120);
            });
        }
    }

    // ---------- 주소 처리 ----------

    private boolean handleUrl(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();

        if (scheme.equals("http") || scheme.equals("https")) {
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
            for (String h : EXTERNAL_HOSTS) {
                if (host.equals(h) || host.endsWith("." + h)) {
                    openExternal(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
            }
            return false; // 앱 안에서 열기 (가게 화면, 결제창 등)
        }

        if (scheme.equals("intent")) {
            try {
                Intent intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.setComponent(null);
                intent.setSelector(null);
                try {
                    startActivity(intent);
                } catch (ActivityNotFoundException e) {
                    String fallback = intent.getStringExtra("browser_fallback_url");
                    if (fallback != null) {
                        web.loadUrl(fallback);
                    } else if (intent.getPackage() != null) {
                        openExternal(new Intent(Intent.ACTION_VIEW,
                                Uri.parse("market://details?id=" + intent.getPackage())));
                    }
                }
            } catch (Exception e) {
                toast("열 수 없는 주소예요");
            }
            return true;
        }

        if (scheme.equals("tel")) {
            openExternal(new Intent(Intent.ACTION_DIAL, uri));
            return true;
        }
        if (scheme.equals("sms") || scheme.equals("smsto")) {
            Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + uri.getSchemeSpecificPart().split("\\?")[0]));
            // sms:번호?body=내용 → 내용만 꺼냄
            String body = null;
            String ssp = uri.getSchemeSpecificPart();
            int q = ssp.indexOf("body=");
            if (q >= 0) body = ssp.substring(q + 5);
            if (body != null) i.putExtra("sms_body", body);
            openExternal(i);
            return true;
        }

        // kakaomap://, nmap://, market:// 등 다른 앱 주소
        Intent i = new Intent(Intent.ACTION_VIEW, uri);
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            if (scheme.equals("kakaomap")) {
                // 카카오맵이 없으면 웹 페이지가 알아서 웹 지도로 넘어감
                return true;
            }
            toast("이 기능을 열 앱이 없어요");
        }
        return true;
    }

    private void openExternal(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("이 기능을 열 앱이 없어요");
        }
    }

    private void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    private class Client extends WebViewClient {
        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            super.onPageStarted(view, url, favicon);
            loadFailed = false;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            if (!view.hasFocus()) view.requestFocus(android.view.View.FOCUS_DOWN);
            // 제대로 열렸으면 다시 받기 횟수를 처음으로
            if (!loadFailed && url != null && url.startsWith("http")) { retryUrl = null; retryCount = 0; }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return handleUrl(request.getUrl().toString());
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                loadFailed = true;
                final String failed = request.getUrl().toString();
                // 순간 끊김일 수 있으니 안내 화면을 띄우기 전에 두 번까지 스스로 다시 받아 봐요
                if (failed.startsWith("http")) {
                    if (!failed.equals(retryUrl)) { retryUrl = failed; retryCount = 0; }
                    if (retryCount < 2) {
                        retryCount++;
                        String wait = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                                + "<body style='font-family:sans-serif;text-align:center;padding:90px 20px;background:#f6f1e8;color:#6f6358'>"
                                + "<p style='font-size:17px'>다시 연결하는 중이에요…</p></body></html>";
                        view.loadDataWithBaseURL(null, wait, "text/html", "utf-8", null);
                        view.postDelayed(new Runnable() {
                            @Override
                            public void run() { if (!isFinishing() && failed.equals(retryUrl)) web.loadUrl(failed); }
                        }, 1500L * retryCount);
                        return;
                    }
                    retryCount = 0;   // 손으로 '다시 시도'를 누르면 처음부터 다시 세요
                }
                String retry = failed.replace("'", "%27");
                String html = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                        + "<body style='font-family:sans-serif;text-align:center;padding:60px 20px;background:#f6f1e8;color:#1f1a15'>"
                        + "<div style='font-size:48px'>📶</div>"
                        + "<h2>인터넷 연결을 확인해 주세요</h2>"
                        + "<p style='color:#6f6358'>와이파이나 데이터가 켜져 있는지 확인한 뒤 다시 눌러 주세요.</p>"
                        + "<button onclick=\"location.href='" + retry + "'\" "
                        + "style='font-size:18px;padding:14px 28px;border:0;border-radius:12px;background:#c3321c;color:#fff'>다시 시도</button>"
                        + "</body></html>";
                view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
            }
        }
    }

    private class Chrome extends WebChromeClient {
        // window.open, target=_blank → 주소만 받아서 같은 방식으로 처리
        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
            WebView temp = new WebView(MainActivity.this);
            temp.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                    String url = req.getUrl().toString();
                    if (!handleUrl(url)) web.loadUrl(url);
                    v.destroy();
                    return true;
                }
            });
            WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
            t.setWebView(temp);
            resultMsg.sendToTarget();
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (Build.VERSION.SDK_INT >= 23
                    && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_PERM_START);
            }
            callback.invoke(origin, true, false);
        }

        @Override
        public void onPermissionRequest(PermissionRequest request) {
            List<String> need = new ArrayList<>();
            for (String r : request.getResources()) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)
                        && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    need.add(Manifest.permission.CAMERA);
                }
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)
                        && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    need.add(Manifest.permission.RECORD_AUDIO);
                }
            }
            if (need.isEmpty()) {
                request.grant(request.getResources());
            } else {
                pendingWebPermission = request;
                requestPermissions(need.toArray(new String[0]), REQ_PERM_WEB);
            }
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), REQ_FILE);
            } catch (Exception e) {
                fileCallback = null;
                toast("사진·파일을 고를 수 없어요");
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_VOICE) {
            java.util.ArrayList<String> rs = resultCode == RESULT_OK && data != null
                    ? data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS) : null;
            if (rs != null && !rs.isEmpty() && rs.get(0) != null) {
                web.evaluateJavascript("window.onMatbapVoice&&window.onMatbapVoice(" + org.json.JSONObject.quote(rs.get(0)) + ")", null);
            } else {
                web.evaluateJavascript("window.onMatbapVoiceEnd&&window.onMatbapVoiceEnd()", null);   // 창을 닫았거나 말이 없었음
            }
            return;
        }
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERM_LOC && pendingLoc != null) {
            String[] p = pendingLoc; pendingLoc = null;
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                try { LocService.start(this, p[0], p[1]); } catch (Exception ignored) { }
            }
        }
        if (requestCode == REQ_PERM_WEB && pendingWebPermission != null) {
            boolean ok = true;
            for (int g : grantResults) if (g != PackageManager.PERMISSION_GRANTED) ok = false;
            if (ok) pendingWebPermission.grant(pendingWebPermission.getResources());
            else pendingWebPermission.deny();
            pendingWebPermission = null;
        }
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (web.canGoBack()) {
            // '인터넷 연결을 확인해 주세요'·'다시 연결하는 중' 안내 화면은 지나온 화면 목록에 남아 있어도 건너뛰어요.
            // (예전엔 뒤로가기를 누르다 그 자리에 닿으면 인터넷이 멀쩡해도 안내 화면이 다시 보였어요)
            WebBackForwardList list = web.copyBackForwardList();
            int cur = list.getCurrentIndex(), steps = 0;
            for (int i = cur - 1; i >= 0; i--) {
                String u = list.getItemAtIndex(i).getUrl();
                if (u != null && u.startsWith("http")) { steps = cur - i; break; }
            }
            if (steps > 0) { web.goBackOrForward(-steps); return; }
            // 뒤에 진짜 화면이 없는데 지금이 안내 화면이면 시작 화면을 다시 열어요
            String nowUrl = web.getUrl();
            if (nowUrl == null || !nowUrl.startsWith("http")) {
                web.loadUrl(BuildConfig.START_URL + "?v=" + System.currentTimeMillis());
                return;
            }
        }
        long now = System.currentTimeMillis();
        if (now - lastBack < 2000) {
            finish();
        } else {
            lastBack = now;
            toast("한 번 더 누르면 앱이 닫혀요");
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        String now = web.getUrl();
        if (pausedAt > 0 && System.currentTimeMillis() - pausedAt > REFRESH_AFTER
                && now != null && now.startsWith("https://wahiru45-ui.github.io/John/")
                && !now.contains("toss")) {
            web.reload();   // 저장된 건 그대로 두고, 바뀐 화면만 새로 받아요
        }
        pausedAt = 0;
    }

    @Override
    protected void onPause() {
        pausedAt = System.currentTimeMillis();
        // 가게·배달 앱은 화면을 내려도 주문 알림 소리가 계속 나도록 멈추지 않음
        if (!BuildConfig.KEEP_SCREEN_ON) web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        try { srOn = false; srH.removeCallbacksAndMessages(null); if (sr != null) { sr.destroy(); sr = null; } } catch (Exception ignored) { }
        super.onDestroy();
    }
}

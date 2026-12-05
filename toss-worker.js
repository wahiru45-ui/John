// 맛있는밥집 서버 (Cloudflare Worker): ① 토스 결제 승인  ② 손님 앱 알림 보내기 (/push)
// 비밀 값은 이 파일에 넣지 마세요! Cloudflare 설정 → 변수 및 비밀 에 넣어요.
//   TOSS_SECRET_KEY : 토스 라이브 시크릿 키
//   FIREBASE_SA     : Firebase 서비스 계정 비공개 키(JSON 파일 내용 전체)
const ALLOW = "https://wahiru45-ui.github.io";
const PROJECT = "house-order-a689f";
const SITE = "https://wahiru45-ui.github.io/John/";
export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": ALLOW, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" };
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (new URL(req.url).pathname === "/push") {
      try { return json(await push(req, env)); }
      catch (e) { return json({ ok: false, message: String(e.message || e) }, e.status || 500); }
    }
    if (req.method !== "POST") return json({ ok: true, msg: "맛있는밥집 결제 승인 서버 작동 중", key: env.TOSS_SECRET_KEY ? "시크릿 키 있음" : "시크릿 키 없음" });
    if (!env.TOSS_SECRET_KEY) return json({ code: "NO_KEY", message: "서버에 시크릿 키가 없어요" }, 500);
    let b; try { b = await req.json(); } catch { return json({ code: "BAD", message: "잘못된 요청" }, 400); }
    const { paymentKey, orderId } = b || {}, amount = Number(b && b.amount);
    if (!paymentKey || !orderId || !Number.isInteger(amount) || amount <= 0) return json({ code: "BAD", message: "잘못된 요청" }, 400);
    const r = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: { Authorization: "Basic " + btoa(env.TOSS_SECRET_KEY + ":"), "Content-Type": "application/json" },
      body: JSON.stringify({ paymentKey, orderId, amount })
    });
    const d = await r.json().catch(() => ({ code: "PARSE", message: "토스 응답을 읽지 못했어요" }));
    // 손님 앱에는 필요한 것만 돌려줘요
    if (!r.ok) return json({ code: d.code, message: d.message }, r.status);
    return json({ status: d.status, method: d.method, totalAmount: d.totalAmount, approvedAt: d.approvedAt, orderId: d.orderId, receipt: d.receipt && d.receipt.url, easyPay: d.easyPay && d.easyPay.provider });
  }
};

// ===================== 손님 앱 알림 =====================
const ORDER_MSG = {
  accepted: o => ["주문이 접수됐어요 🍚", `맛있게 준비할게요. 주문번호 ${o.code || ""}`],
  ready: o => ["음식이 준비됐어요", o.type === "delivery" ? "곧 배달 출발해요" : "가게로 찾으러 오세요"],
  out: o => ["배달 출발했어요 🛵", "조금만 기다려 주세요"],
  done: o => [o.type === "delivery" ? "배달 완료! 맛있게 드세요" : "주문이 완료됐어요", "맛있는밥집을 이용해 주셔서 감사해요"],
  canceled: o => ["주문이 취소됐어요", "궁금한 점은 062-385-3450으로 전화 주세요"]
};
const SUB_MSG = {
  "진행중": () => ["정기도시락 신청이 확인됐어요 🍱", "정해진 날짜에 따뜻하게 보내 드릴게요"],
  "종료": () => ["정기도시락이 끝났어요", "그동안 이용해 주셔서 감사해요. 다시 신청은 앱에서 해 주세요"]
};

async function push(req, env) {
  if (req.method !== "POST") return { ok: true, msg: "알림 서버 작동 중", key: env.FIREBASE_SA ? "서비스 계정 있음" : "서비스 계정 없음" };
  if (!env.FIREBASE_SA) throw Object.assign(new Error("서버에 FIREBASE_SA가 없어요"), { status: 500 });
  const b = await req.json().catch(() => ({}));
  const tok = await gToken(env);

  // 1) 주문 상태 알림
  if (b.order || b.sub) {
    const col = b.order ? "onlineOrders" : "subscriptions";
    const id = String(b.order || b.sub);
    if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw Object.assign(new Error("잘못된 번호"), { status: 400 });
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${col}/${id}`;
    const r = await fetch(url, { headers: { Authorization: "Bearer " + tok } });
    if (!r.ok) return { ok: false, skip: "주문 없음" };
    const doc = await r.json();
    const f = plain(doc.fields || {});
    const msg = (b.order ? ORDER_MSG : SUB_MSG)[f.status];
    if (!f.pushToken || !msg || f.pushedStatus === f.status) return { ok: true, skip: "보낼 것 없음" };
    // 먼저 '보냄' 표시 (문서가 그새 바뀌었으면 실패 → 다른 요청이 보냄)
    const mark = await fetch(`${url}?updateMask.fieldPaths=pushedStatus&currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}`, {
      method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { pushedStatus: { stringValue: f.status } } })
    });
    if (!mark.ok) return { ok: true, skip: "이미 처리 중" };
    const [title, body] = msg(f);
    const sent = await fcm(tok, { token: f.pushToken }, title, body, SITE + (b.order ? "order.html" : "dosirak.html"));
    return { ok: sent.ok, status: f.status, fcm: sent.status };
  }

  // 2) 도시락 손님 전체 공지 (직원만)
  if (b.topic) {
    if (b.topic !== "dosirak") throw Object.assign(new Error("잘못된 대상"), { status: 400 });
    const idt = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    // 직원만 읽을 수 있는 입금 기록을 그 사람 열쇠로 읽어 보면 직원인지 알 수 있어요
    const chk = idt && await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/bankIn?pageSize=1`, { headers: { Authorization: "Bearer " + idt } });
    if (!chk || !chk.ok) throw Object.assign(new Error("직원 로그인이 필요해요"), { status: 403 });
    const title = String(b.title || "").slice(0, 60), body = String(b.body || "").slice(0, 300);
    if (!title || !body) throw Object.assign(new Error("제목과 내용을 넣어 주세요"), { status: 400 });
    const sent = await fcm(tok, { topic: "dosirak" }, title, body, SITE + "dosirak.html");
    return { ok: sent.ok, fcm: sent.status };
  }
  throw Object.assign(new Error("잘못된 요청"), { status: 400 });
}

async function fcm(tok, target, title, body, url) {
  return fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { ...target, notification: { title, body }, data: { url },
      android: { priority: "high", notification: { channel_id: "orders", sound: "default" } } } })
  });
}

// Firestore 값 → 보통 값
function plain(fields) {
  const o = {};
  for (const [k, v] of Object.entries(fields)) o[k] = v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? null;
  return o;
}

// 서비스 계정으로 구글 열쇠 받기 (50분 동안 다시 씀)
let cached = { t: "", exp: 0 };
async function gToken(env) {
  if (cached.t && Date.now() < cached.exp) return cached.t;
  const sa = JSON.parse(env.FIREBASE_SA);
  const now = Math.floor(Date.now() / 1000);
  const b64 = x => btoa(typeof x === "string" ? unescape(encodeURIComponent(x)) : String.fromCharCode(...new Uint8Array(x))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64(JSON.stringify({ iss: sa.client_email, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
    scope: "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore" }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim));
  const jwt = head + "." + claim + "." + b64(sig);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + jwt
  });
  const d = await r.json();
  if (!d.access_token) throw new Error("구글 열쇠를 못 받았어요: " + (d.error_description || d.error || r.status));
  cached = { t: d.access_token, exp: Date.now() + 50 * 60 * 1000 };
  return cached.t;
}

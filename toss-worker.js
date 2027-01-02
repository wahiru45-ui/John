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
    if (new URL(req.url).pathname === "/rider") {
      try { return json(await rider(req, env)); }
      catch (e) { return json({ ok: false, message: String(e.message || e) }, e.status || 500); }
    }
    if (new URL(req.url).pathname === "/check") {
      try { return json(await tossCheck(req, env)); }
      catch (e) { return json({ ok: false, message: String(e.message || e) }, e.status || 500); }
    }
    if (new URL(req.url).pathname === "/mine") {
      try { return json(await mine(req, env)); }
      catch (e) { return json({ ok: false, message: String(e.message || e) }, e.status || 500); }
    }
    if (new URL(req.url).pathname === "/loc") {
      try { return json(await loc(req, env)); }
      catch (e) { return json({ ok: false, message: String(e.message || e) }, e.status || 500); }
    }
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

// ===================== 결제 진짜인지 확인 (/check) =====================
// 주문·결제 기록에 적힌 결제를 토스에 직접 물어보고 결과를 tossCheck 에 적어요 (손님은 이 칸을 쓸 수 없어요)
//   ok = 맞음 · bad = 토스에 없거나 다른 주문의 결제 · canceled = 취소된 결제 · diff = 금액이 다름 · old = 직접 확인 필요
const CHECK_COL = { order: "onlineOrders", dosirak: "dosirakPays", group: "groupPays" };
async function tossCheck(req, env) {
  const b = await req.json().catch(() => ({})), col = CHECK_COL[b.kind], id = String(b.id || "");
  if (!col || !/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw Object.assign(new Error("잘못된 요청"), { status: 400 });
  // 로그인한 가게 화면이 보낸 열쇠(1시간짜리)로 기록을 읽고 써요. 직원이 아니면 Firebase 규칙이 막아요
  const idt = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!idt && !env.FIREBASE_SA) throw Object.assign(new Error("직원 로그인이 필요해요"), { status: 403 });
  if (!env.TOSS_SECRET_KEY) throw Object.assign(new Error("서버 설정이 없어요"), { status: 500 });
  const tok = idt || await gToken(env), { doc, f } = await fsGet(tok, col + "/" + id);
  if (!doc) return { ok: false, message: "기록 없음" };
  if (f.tossCheck) return { ok: true, result: f.tossCheck };
  const p = b.kind === "order" ? f.payment || {} : f, orderId = b.kind === "order" ? p.tossOrderId : id, want = Number(b.kind === "order" ? f.total : f.amount);
  if (p.method !== "toss") return { ok: false, message: "앱 결제가 아니에요" };
  let result = "bad", paid = null;
  if (p.paymentKey && orderId && /^[A-Za-z0-9_-]{1,200}$/.test(p.paymentKey)) {
    const r = await fetch("https://api.tosspayments.com/v1/payments/" + encodeURIComponent(p.paymentKey), { headers: { Authorization: "Basic " + btoa(env.TOSS_SECRET_KEY + ":") } });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      paid = d.totalAmount ?? null;
      result = d.orderId !== orderId ? "bad" : d.status === "CANCELED" ? "canceled" : !["DONE", "PARTIAL_CANCELED"].includes(d.status) ? "bad"
        : d.totalAmount !== want || d.status !== "DONE" ? "diff" : id !== orderId ? "old" : "ok";   // 결제 하나는 같은 번호의 주문 하나에만 써요
    } else if (d.code !== "NOT_FOUND_PAYMENT") throw new Error("토스 확인 실패 " + (d.code || r.status));   // 서버 문제면 판단하지 않아요
  }
  await fsPatch(tok, col + "/" + id, { tossCheck: result, tossPaid: paid });
  return { ok: true, result };
}

// ===================== 손님 앱 알림 =====================
const ORDER_MSG = {
  accepted: o => ["주문이 접수됐어요 🍚", `맛있게 준비할게요. 주문번호 ${o.code || ""}`],
  ready: o => ["음식이 준비됐어요", o.type === "delivery" ? "곧 배달 출발해요" : "가게로 찾으러 오세요"],
  out: o => ["배달 출발했어요 🛵", "조금만 기다려 주세요"],
  done: o => [o.type === "delivery" ? "배달 완료! 맛있게 드세요" : "주문이 완료됐어요", "맛있는밥집을 이용해 주셔서 감사해요"],
  canceled: o => ["주문이 취소됐어요", "궁금한 점은 010-6572-5152으로 전화 주세요"]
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

  // 1-1) 가게 앱 알림: 손님이 새 주문·신청을 넣었을 때 (가게 앱들이 "store" 주제를 듣고 있어요)
  if (b.fresh) {
    const kind = String(b.fresh), id = String(b.id || "");
    const col = { order: "onlineOrders", sub: "subscriptions", group: "groupOrders" }[kind];
    if (!col || !/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw Object.assign(new Error("잘못된 번호"), { status: 400 });
    // 가게 화면의 자동 접수·자동 출력이 주문서를 바로 고치면 '보냄' 표시가 튕겨요 → 다시 읽어서 최대 4번까지 해 봐요
    for (let turn = 0; turn < 4; turn++) {
    const { doc, f } = await fsGet(tok, col + "/" + id);
    if (!doc) return { ok: false, skip: "주문 없음" };
    const made = Date.parse(doc.createTime || "") || 0;
    // 정기·단체도시락: 손님이 나중에 신청을 바꾸거나 취소하면 한 번 더 알려요 (바꾼 시각보다 뒤에 보낸 적이 없을 때만)
    const edited = kind === "order" ? 0 : Date.parse(f.editedAt || "") || 0;
    const again = edited > made + 60000 && (+f.storePushedAt || 0) < edited;
    if (f.storePushed && !again) return { ok: true, skip: "이미 보냄" };
    let title, body, page;
    const won = n => Number(n || 0).toLocaleString("ko-KR") + "원";
    const menu = items => { const a = Array.isArray(items) ? items : []; return a.length ? `${a[0].name || "메뉴"} ${a[0].qty || 1}개` + (a.length > 1 ? ` 외 ${a.length - 1}개` : "") : "메뉴 확인"; };
    if (kind === "order") {
      // 계좌이체는 손님이 '입금했어요'를 누른 뒤에 알려요 (가게 화면 알림과 같은 기준)
      // 자동 접수가 켜져 있으면 주문이 들어오자마자 '접수'로 바뀌어요 → 그런 주문도 새 주문으로 알려요 (들어온 지 15분 안)
      const autoNow = f.status === "accepted" && f.autoAccepted === true && Date.now() - made < 15 * 60 * 1000;
      if (!(f.status === "new" || autoNow) || (f.payWait && !f.paySent)) return { ok: true, skip: "아직 알릴 때가 아님" };
      const pay = { card: "만나서 카드결제", transfer: "계좌이체", cash: "만나서 현금", toss: "앱카드결제" }[(f.payment || {}).method] || "";
      const dong = (String((f.customer || {}).address || "").match(/[가-힣]+\d*동(?![가-힣])/) || [""])[0];
      const del = f.type === "delivery";
      title = `새 ${del ? "배달" : "포장"} 주문이 들어왔어요`;
      body = `${menu(f.items)} · ${won(f.total)}\n` + [del ? dong || "배달" : "포장", f.reserve && f.reserve.label ? "예약 " + f.reserve.label : "", pay].filter(Boolean).join(" · ");
      page = "orders.html";
    } else {
      if (f.by === "사장님 직접 추가" || Date.now() - Math.max(made, edited) > 15 * 60 * 1000) return { ok: true, skip: "알릴 것 없음" };
      const os = Array.isArray(f.orders) ? f.orders : [], o = os[0] || {};
      const day = /^\d{4}-(\d\d)-(\d\d)$/.exec(String(o.date || ""));
      const what = kind === "sub" ? "정기도시락 신청" : "단체도시락 주문";
      title = !again ? (kind === "sub" ? "정기도시락 신청이 들어왔어요" : "단체도시락 주문이 들어왔어요") : f.status === "종료" ? `${what}이 취소됐어요` : `${what}이 바뀌었어요`;
      body = again && !os.length ? "신청 관리에서 확인해 주세요" : [day ? `${+day[1]}월 ${+day[2]}일${kind === "sub" ? " " + (o.meal || "점심") : ""}` : "", menu(o.items), os.length > 1 ? `외 ${os.length - 1}일` : ""].filter(Boolean).join(" · ");
      // 정기도시락은 알림을 누르면 그 신청이 있는 날짜로 바로 가요 (주소 끝의 new=신청번호)
      page = kind === "sub" ? "dosirak-admin.html?new=" + id : "danche-admin.html";
    }
    // 먼저 '보냄' 표시 (문서가 그새 바뀌었으면 실패 → 다른 요청이 보냄)
    if (!(await fsMark(tok, col + "/" + id, doc.updateTime, { storePushed: true, storePushedAt: Date.now() }))) { await new Promise(r => setTimeout(r, 400 + turn * 400)); continue; }
    const sent = await fcm(tok, { topic: "store" }, title, body, SITE + page);
    // 배달 주문이면 가게 배달기사 앱("밥집 배달")에도 같은 내용으로 알려요 (실패해도 가게 알림 결과는 그대로)
    let riderFcm = null;
    if (kind === "order" && f.type === "delivery") { try { riderFcm = (await fcm(tok, { topic: "rider" }, title, body, SITE + "deliverider.html")).status; } catch { riderFcm = "실패"; } }
    return { ok: sent.ok, fcm: sent.status, rider: riderFcm };
    }
    return { ok: true, skip: "이미 처리 중" };
  }

  // 1-2) 외부 기사 콜·음식 준비 알림
  if (b.job) {
    const id = String(b.job);
    if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw Object.assign(new Error("잘못된 번호"), { status: 400 });
    const { doc, f } = await fsGet(tok, "riderJobs/" + id);
    if (!doc) return { ok: false, skip: "콜 없음" };
    if (f.status === "open" && !f.callPushed) {
      if (!(await fsMark(tok, "riderJobs/" + id, doc.updateTime, { callPushed: true }))) return { ok: true, skip: "이미 처리 중" };
      const riders = await fsList(tok, "freeRiders");
      let n = 0;
      for (const r of riders) {
        if (r.f.approved !== true || r.f.demo === true || !r.f.pushToken) continue;
        const res = await fcm(tok, { token: r.f.pushToken }, "🛵 새 배달 콜", `${f.area || "배달"} · ${f.fee ? Number(f.fee).toLocaleString() + "원" : "배달료 가게 문의"} · 먼저 누르면 배정돼요`, SITE + "freerider.html", "calls");
        if (res.ok) n++;
      }
      return { ok: true, sent: n };
    }
    if (["taken", "out"].includes(f.status) && f.ready === true && !f.readyPushed && f.riderId) {
      if (!(await fsMark(tok, "riderJobs/" + id, doc.updateTime, { readyPushed: true }))) return { ok: true, skip: "이미 처리 중" };
      const { f: r } = await fsGet(tok, "freeRiders/" + f.riderId);
      if (r && r.pushToken) await fcm(tok, { token: r.pushToken }, "🍱 음식이 준비됐어요", `주문 ${f.code || ""} 가지러 와 주세요`, SITE + "freerider.html", "calls");
      return { ok: true, ready: true };
    }
    return { ok: true, skip: "보낼 것 없음" };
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

// 정기도시락·단체도시락 손님 화면: 내 신청서 번호를 하나라도 가진 폰에, 전화번호·이름이 같은 다른 신청서(가게가 대신 넣은 것) 번호도 알려 줘요.
// 번호는 추측할 수 없어서, 남이 전화번호와 이름만 알아서는 찾을 수 없어요.
async function mine(req, env) {
  if (req.method !== "POST") return { ok: true, msg: "내 신청서 찾기 작동 중" };
  if (!env.FIREBASE_SA) throw Object.assign(new Error("서버에 FIREBASE_SA가 없어요"), { status: 500 });
  const b = await req.json().catch(() => ({}));
  const col = b.kind === "group" ? "groupOrders" : "subscriptions";   // 단체도시락 / 정기도시락
  const have = (Array.isArray(b.have) ? b.have : []).map(String).filter(x => /^[A-Za-z0-9_-]{10,40}$/.test(x)).slice(-8);
  if (!have.length) return { ok: true, ids: [] };
  const tok = await gToken(env);
  const dg = x => String(x || "").replace(/[^0-9]/g, ""), nm = x => String(x || "").trim();
  let phone = "", raw = "", name = "";
  for (const id of have.reverse()) {
    const { doc, f } = await fsGet(tok, col + "/" + id);
    const d = dg(f.phone);
    if (doc && d.length >= 9 && !/^(\d)\1*$/.test(d) && nm(f.name)) { phone = d; raw = String(f.phone); name = nm(f.name); break; }
  }
  if (!phone) return { ok: true, ids: [] };
  // 전화번호가 "010-1234-5678"처럼 적힌 것도 같이 찾아요
  const dash = phone.length === 11 ? `${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}` : phone;
  const forms = [...new Set([raw, phone, dash])];
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }],
      where: { fieldFilter: { field: { fieldPath: "phone" }, op: "IN", value: { arrayValue: { values: forms.map(x => ({ stringValue: x })) } } } },
      select: { fields: [{ fieldPath: "name" }, { fieldPath: "phone" }] }, limit: 400 } })
  });
  if (!r.ok) return { ok: false, ids: [] };
  const arr = await r.json();
  const ids = arr.filter(x => x.document).filter(x => nm(fromFs((x.document.fields || {}).name)) === name && dg(fromFs((x.document.fields || {}).phone)) === phone)
    .map(x => x.document.name.split("/").pop());
  return { ok: true, ids };
}

// channel: 폰의 알림 칸. "calls"는 외부기사 앱의 큰 소리 칸 (예전 버전 앱에는 없어서 그때는 기본 칸으로 떠요)
async function fcm(tok, target, title, body, url, channel = "orders") {
  return fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { ...target, notification: { title, body }, data: { url },
      android: { priority: "high", notification: { channel_id: channel, sound: channel === "calls" ? "call_alarm" : "default" } } } })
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

// ===================== 외부 배달기사 (/rider) =====================
// 기사는 Firebase에 직접 접근하지 않고 이 서버만 써요. 기사 열쇠(key)는 기사 폰에만 있고,
// 서버에는 열쇠의 지문(sha256)을 문서 번호로만 저장해요. 배달이 끝나면 손님 정보를 지워요.
const ACTIVE = ["taken", "out"];
async function rider(req, env) {
  if (req.method !== "POST") return { ok: true, msg: "외부 기사 서버 작동 중" };
  if (!env.FIREBASE_SA) throw Object.assign(new Error("서버 설정이 아직 안 됐어요 (FIREBASE_SA)"), { status: 500 });
  const b = await req.json().catch(() => ({}));
  const tok = await gToken(env);
  const S = (x, n) => String(x ?? "").trim().slice(0, n);

  if (b.act === "register") {
    const name = S(b.name, 20), phone = S(b.phone, 13).replace(/\D/g, ""), insurer = S(b.insurer, 30), policy = S(b.policy, 40);
    if (!name || phone.length < 10 || !insurer || !policy) throw Object.assign(new Error("이름·전화번호·보험사·증권번호를 모두 넣어 주세요"), { status: 400 });
    if (b.agree !== true) throw Object.assign(new Error("확인 항목에 모두 동의해 주세요"), { status: 400 });
    const key = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");
    const id = await sha(key);
    // 구글 플레이 심사용: 보험사 DEMO + 증권번호 MATBAP-REVIEW-2026 이면 예시 콜만 보이는 시험 기사로 등록 (진짜 주문은 못 봐요)
    const demo = insurer === "DEMO" && policy === "MATBAP-REVIEW-2026";
    await fsSet(tok, "freeRiders/" + id, { name, phone, insurer, policy, approved: demo, demo, agreedAt: new Date().toISOString(), createdAt: new Date().toISOString() });
    return { ok: true, key };
  }

  // 아래는 등록된 기사만
  const key = S(b.key, 100);
  if (!/^[0-9a-f]{48}$/.test(key)) throw Object.assign(new Error("등록이 필요해요"), { status: 401 });
  const rid = await sha(key);
  const { doc: rdoc, f: me } = await fsGet(tok, "freeRiders/" + rid);
  if (!rdoc) throw Object.assign(new Error("등록 정보가 없어요. 다시 등록해 주세요"), { status: 401 });
  const profile = { name: me.name, phone: me.phone, approved: me.approved === true, blocked: me.blocked === true };

  if (b.act === "token") {
    await fsPatch(tok, "freeRiders/" + rid, { pushToken: S(b.token, 300) });
    return { ok: true };
  }
  if (b.act === "me") return { ok: true, me: profile };
  if (me.demo === true) return demoRider(tok, rid, me, b, profile);
  if (!profile.approved || profile.blocked) return { ok: true, me: profile, open: [], mine: [] };

  if (b.act === "jobs") {
    const jobs = await fsRecent(tok, "riderJobs", "createdAt", new Date(Date.now() - 12 * 3600e3).toISOString());
    const dayAgo = Date.now() - 12 * 3600e3;
    const open = jobs.filter(j => j.f.status === "open" && Date.parse(j.f.createdAt || 0) > dayAgo)
      .map(j => ({ id: j.id, area: j.f.area, items: j.f.items, fee: j.f.fee, created: j.f.createdAt, ready: j.f.ready === true, solo: j.f.solo === true }));
    const mine = jobs.filter(j => j.f.riderId === rid && ACTIVE.includes(j.f.status))
      .map(j => ({ id: j.id, status: j.f.status, code: j.f.code, area: j.f.area, fee: j.f.fee, ready: j.f.ready === true, items: j.f.items, priv: j.f.priv || {}, solo: j.f.solo === true, ...(j.f.solo === true && j.f.orderId ? { orderId: j.f.orderId } : {}) }));
    return { ok: true, me: profile, open, mine };
  }

  const jid = S(b.job, 40);
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(jid)) throw Object.assign(new Error("잘못된 콜"), { status: 400 });
  const { doc: jdoc, f: job } = await fsGet(tok, "riderJobs/" + jid);
  if (!jdoc) throw Object.assign(new Error("없는 콜이에요"), { status: 404 });

  if (b.act === "take") {
    if (job.status !== "open") return { ok: false, message: "다른 기사님이 먼저 가져갔어요" };
    const ok = await fsMark(tok, "riderJobs/" + jid, jdoc.updateTime,
      { status: "taken", riderId: rid, riderName: me.name, riderPhone: me.phone, takenAt: new Date().toISOString() });
    return ok ? { ok: true } : { ok: false, message: "다른 기사님이 먼저 가져갔어요" };
  }
  if (job.riderId !== rid || !ACTIVE.includes(job.status)) throw Object.assign(new Error("내 배달이 아니에요"), { status: 403 });

  if (b.act === "out" || b.act === "done") {
    const now = new Date().toISOString();
    const up = b.act === "out" ? { status: "out", outAt: now } : { status: "done", doneAt: now, priv: null };
    await fsPatch(tok, "riderJobs/" + jid, up);   // 완료하면 손님 정보(priv)를 지워요
    if (job.orderId) {
      const order = b.act === "out" ? { status: "out" } : { status: "done", doneBy: "외부기사 " + (me.name || ""), doneAt: new Date() };
      await fsPatch(tok, "onlineOrders/" + job.orderId, order).catch(() => {});
      try { await push(new Request("https://x/push", { method: "POST", body: JSON.stringify({ order: job.orderId }) }), env); } catch {}
      // 한집 배달: 출발하면 위치 보낼 열쇠를 만들어 기사 앱에 주고, 완료하면 위치·열쇠를 지워요
      if (job.solo === true) {
        if (b.act === "out") { const k = locKeyNew(); try { await fsSet(tok, "riderLocKey/" + job.orderId, { k, at: Date.now() }); return { ok: true, loc: { id: job.orderId, k } }; } catch {} }
        else await locClear(tok, job.orderId);
      }
    }
    return { ok: true };
  }
  throw Object.assign(new Error("잘못된 요청"), { status: 400 });
}

// ===== 한집 배달: 기사 앱이 보낸 위치를 저장 (손님 앱이 riderLoc/<주문번호>를 읽어 지도에 찍어요) =====
// 열쇠(riderLocKey/<주문번호>.k)가 맞고, 그 주문이 '배달 중'일 때만 받아요. 가게 지도(riderShop)에는 모든 배달, 손님 지도(riderLoc)에는 한집 배달만 적어요. 아니면 stop:true 로 기사 앱에 그만 보내라고 알려요.
async function loc(req, env) {
  if (req.method !== "POST") throw Object.assign(new Error("POST만 돼요"), { status: 405 });
  const b = await req.json().catch(() => ({}));
  const id = String(b.id || ""), k = String(b.k || ""), lat = Number(b.lat), lng = Number(b.lng);
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(id) || !/^[a-f0-9]{32}$/.test(k)) throw Object.assign(new Error("잘못된 요청"), { status: 400 });
  if (!(lat >= 32 && lat <= 39.5 && lng >= 123 && lng <= 132.5)) throw Object.assign(new Error("위치가 이상해요"), { status: 400 });   // 우리나라 밖 좌표는 안 받아요
  const tok = await gToken(env);
  const { doc: kd, f: kf } = await fsGet(tok, "riderLocKey/" + id);
  if (!kd || kf.k !== k) return { ok: false, stop: true };
  const who = { d: String(kf.d || "").slice(0, 40), n: Number(kf.n) >= 1 && Number(kf.n) <= 10 ? Number(kf.n) : 0 };
  // 근무 중 위치 (duty-<기사 폰>): 배달이 없어도 가게 '배달 현황' 지도에 보여요. 기사가 '근무 끝'을 누르면(열쇠가 지워지면) 멈추고, 16시간이 지나면 스스로 꺼져요
  if (id.startsWith("duty-")) {
    if (Date.now() - Number(kf.at || 0) > 16 * 3600e3) { await locClear(tok, id); return { ok: false, stop: true }; }
    await fsSet(tok, "riderShop/" + id, { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, at: Date.now(), ...who, duty: true });
    return { ok: true };
  }
  const { doc, f } = await fsGet(tok, "onlineOrders/" + id);
  if (!doc || f.type !== "delivery" || !["new", "accepted", "ready", "out"].includes(f.status)) { await locClear(tok, id); return { ok: false, stop: true }; }   // 끝났거나 취소된 주문
  if (f.status !== "out") return { ok: false, wait: true };   // '배달 출발'이 아직 저장되는 중이에요. 조금 뒤 다시 보내요
  const p = { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, at: Date.now() };
  // 가게의 '배달 현황' 지도용 (직원만 읽어요). 어느 기사 폰인지(d)도 같이 적어요
  await fsSet(tok, "riderShop/" + id, { ...p, ...who });
  if (f.solo === true) await fsSet(tok, "riderLoc/" + id, p);   // 손님에게는 한집 배달일 때만 보여요
  return { ok: true };
}
// 배달이 끝나면 위치와 열쇠를 지워요 (기사 위치는 배달 중에만 남겨요)
async function locClear(tok, id) {
  for (const col of ["riderLoc/", "riderLocKey/", "riderShop/"]) { try { await fetch(FS + col + id, { method: "DELETE", headers: { Authorization: "Bearer " + tok } }); } catch {} }
}
const locKeyNew = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");

// ===== 심사용 시험 기사: 예시 콜 2개만 보이고, 진짜 주문·손님 정보에는 닿지 않아요 =====
const DEMO_JOBS = [
  { id: "DEMOJOB000000001", code: "예시-1", area: "쌍촌동", items: 2, fee: 4000, ready: false,
    priv: { address: "광주 서구 예시로 1, 101동 101호 (시험용 주소)", phone: "01000000000", door: "#0000", memo: "시험용 예시 주문이에요" } },
  { id: "DEMOJOB000000002", code: "예시-2", area: "치평동", items: 3, fee: 4500, ready: true,
    priv: { address: "광주 서구 예시대로 2, 2층 (시험용 주소)", phone: "01000000000", collect: "현장 결제 예시 15,000원", memo: "" } }
];
async function demoRider(tok, rid, me, b, profile) {
  let st = {}; try { st = JSON.parse(me.demoState || "{}"); } catch {}
  if (DEMO_JOBS.every(j => st[j.id] === "done")) st = {};   // 다 끝나면 처음부터 다시
  const save = () => fsPatch(tok, "freeRiders/" + rid, { demoState: JSON.stringify(st) });
  const now = new Date(Date.now() - 2 * 60000).toISOString();
  if (b.act === "jobs") {
    return { ok: true, me: profile,
      open: DEMO_JOBS.filter(j => !st[j.id]).map(j => ({ id: j.id, area: j.area, items: j.items, fee: j.fee, created: now, ready: j.ready })),
      mine: DEMO_JOBS.filter(j => ["taken", "out"].includes(st[j.id])).map(j => ({ id: j.id, status: st[j.id], code: j.code, area: j.area, fee: j.fee, ready: j.ready, items: j.items, priv: j.priv })) };
  }
  const j = DEMO_JOBS.find(x => x.id === String(b.job || ""));
  if (!j) throw Object.assign(new Error("없는 콜이에요"), { status: 404 });
  if (b.act === "take") { if (st[j.id]) return { ok: false, message: "다른 기사님이 먼저 가져갔어요" }; st[j.id] = "taken"; await save(); return { ok: true }; }
  if (b.act === "out" || b.act === "done") { st[j.id] = b.act === "out" ? "out" : "done"; await save(); return { ok: true }; }
  throw Object.assign(new Error("잘못된 요청"), { status: 400 });
}

async function sha(x) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x));
  return [...new Uint8Array(h)].map(v => v.toString(16).padStart(2, "0")).join("");
}

// ---- Firestore 도우미 ----
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;
function toFs(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFs) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
}
function fromFs(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFs);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  return null;
}
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toFs(v)]));
async function fsGet(tok, path) {
  const r = await fetch(FS + path, { headers: { Authorization: "Bearer " + tok } });
  if (!r.ok) return { doc: null, f: {} };
  const doc = await r.json();
  return { doc, f: Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, fromFs(v)])) };
}
async function fsList(tok, col) {
  const out = []; let page = "";
  for (let i = 0; i < 10; i++) {
    const r = await fetch(`${FS}${col}?pageSize=300${page ? "&pageToken=" + page : ""}`, { headers: { Authorization: "Bearer " + tok } });
    if (!r.ok) break;
    const d = await r.json();
    for (const doc of d.documents || []) out.push({ id: doc.name.split("/").pop(), f: Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, fromFs(v)])) });
    if (!d.nextPageToken) break; page = d.nextPageToken;
  }
  return out;
}
async function fsPatch(tok, path, obj, pre) {
  const mask = Object.keys(obj).map(k => "updateMask.fieldPaths=" + encodeURIComponent(k)).join("&");
  const r = await fetch(`${FS}${path}?${mask}${pre ? "&currentDocument.updateTime=" + encodeURIComponent(pre) : ""}`, {
    method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields(obj) })
  });
  if (!r.ok && !pre) throw new Error("저장 실패 " + r.status);
  return r.ok;
}
const fsMark = (tok, path, updateTime, obj) => fsPatch(tok, path, obj, updateTime);
async function fsSet(tok, path, obj) {
  const r = await fetch(FS + path, { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields(obj) }) });
  if (!r.ok) throw new Error("저장 실패 " + r.status);
}

// 최근 것만 읽기 (오래된 기록까지 매번 읽지 않게)
async function fsRecent(tok, col, field, sinceIso) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }],
      where: { fieldFilter: { field: { fieldPath: field }, op: "GREATER_THAN_OR_EQUAL", value: { timestampValue: sinceIso } } }, limit: 200 } })
  });
  if (!r.ok) return [];
  const arr = await r.json();
  return arr.filter(x => x.document).map(x => ({ id: x.document.name.split("/").pop(), f: Object.fromEntries(Object.entries(x.document.fields || {}).map(([k, v]) => [k, fromFs(v)])) }));
}

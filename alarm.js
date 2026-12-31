// 가게 화면 공통 주문 알림: 배달·포장 / 정기도시락 / 단체도시락 주문이 들어오면 소리 + 위쪽 빨간 띠
// 사용법: <script type="module" src="alarm.js?v=1" data-skip="order,group"></script>
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, query, where, onSnapshot, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 휴대폰 가게 앱(MatbapApp)에서만 울려요. 포스기·노트북 같은 PC 크롬에서는 아무것도 안 해요.
const IN_APP = /MatbapApp/.test(navigator.userAgent || "");
const me = document.querySelector('script[src*="alarm.js"]');
const SKIP = ((me && me.dataset.skip) || "").split(",").map(s => s.trim());
const app = initializeApp({
  apiKey: "AIzaSyC2zCKXtWxY9vgHf2bS_L1bvuXUUvKQpSA",
  authDomain: "house-order-a689f.firebaseapp.com",
  projectId: "house-order-a689f",
  storageBucket: "house-order-a689f.firebasestorage.app",
  messagingSenderId: "621901289473",
  appId: "1:621901289473:web:952c5951744cd9f5b40800"
});
const db = getFirestore(app), auth = getAuth(app);
const RING_MS = 2 * 60 * 1000, EVERY_MS = 6000;
const ms = t => t?.toMillis ? t.toMillis() : 0;
const PAGE = { order: "orders.html", dosirak: "dosirak-admin.html", group: "danche-admin.html" };
const NAME = { order: "배달·포장 주문", dosirak: "정기도시락 신청", group: "단체도시락 주문" };
const SAY = { order: "배달 포장 주문이 들어왔어요", dosirak: "정기 도시락 신청이 들어왔어요", group: "단체 도시락 주문이 들어왔어요" };
const SAY_EDIT = { dosirak: "정기 도시락 신청이 바뀌었어요", group: "단체 도시락 주문이 바뀌었어요" }, SAY_END = { dosirak: "정기 도시락 신청이 취소됐어요", group: "단체 도시락 주문이 취소됐어요" };
const COLOR = { order: "#c0392b", dosirak: "#b8610f", group: "#2f5d8a" }, ICON = { order: "🛵", dosirak: "🍱", group: "🏢" };
const here = location.pathname.split("/").pop() || "index.html";

// 기기마다 "확인한 시각"을 기억해요 (처음 쓰는 기기는 지금부터)
const seen = k => { try { const v = +localStorage.getItem("alarmSeen-" + k); if (v) return v; localStorage.setItem("alarmSeen-" + k, Date.now()); } catch {} return Date.now(); };
const markSeen = k => { try { localStorage.setItem("alarmSeen-" + k, Date.now()); } catch {} };

const LIST = { order: [], dosirak: [], group: [] };   // [{id, at}] 알려야 할 것
const muted = new Set();

// ----- 화면 띠 -----
const bar = document.createElement("div");
bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:99999;display:none;flex-direction:column;gap:6px;padding:10px 12px calc(10px);background:#1f1a15;color:#fff;font:700 18px 'Noto Sans KR',sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)";
if (IN_APP) {
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(bar));
  if (document.body) document.body.appendChild(bar);
}
// 띠가 떠 있는 동안 화면 내용과 위에 붙는 머리말을 띠 높이만큼 내려서 버튼이 가려지지 않게 해요
function fit() {
  if (!document.body) return;
  const h = bar.style.display === "none" ? 0 : bar.offsetHeight;
  document.body.style.paddingTop = h ? h + "px" : "";
  for (const el of document.body.querySelectorAll("*")) {
    if (el === bar || bar.contains(el)) continue;
    if (el.dataset.alTop === undefined) {
      const s = getComputedStyle(el);
      if (s.position !== "sticky" || parseFloat(s.top) !== 0) continue;
      el.dataset.alTop = el.style.top || "";
    }
    el.style.top = h ? h + "px" : el.dataset.alTop;
  }
}
// 띠 글: "새 단체도시락 주문 1건" / "단체도시락 주문 · 새로 1건 · 바뀜 1건 · 취소 1건"
const KIND = { new: "새로", edit: "바뀜", end: "취소" };
function label(k) {
  const c = { new: 0, edit: 0, end: 0 }; LIST[k].forEach(i => { c[i.kind || "new"]++; });
  if (!c.edit && !c.end) return `새 ${NAME[k]} ${c.new}건`;
  return `${NAME[k]} · ` + ["new", "edit", "end"].filter(x => c[x]).map(x => `${KIND[x]} ${c[x]}건`).join(" · ");
}
function draw() {
  const rows = Object.keys(LIST).filter(k => LIST[k].length);
  if (!rows.length) { if (bar.style.display !== "none") { bar.style.display = "none"; fit(); } return; }
  const now = ringing();
  bar.innerHTML = rows.map(k => `<div style="display:flex;align-items:center;gap:8px;background:${COLOR[k]};border-radius:12px;padding:8px 10px;border:3px solid ${now.includes(k) ? "#fff" : "transparent"}">
    <a href="${PAGE[k]}" data-k="${k}" style="flex:1;color:#fff;text-decoration:none">${ICON[k]} ${now.includes(k) ? "지금 울림 · " : ""}${label(k)} <span style="font-weight:400;font-size:15px">· 눌러서 보기</span></a>
    <button data-x="${k}" style="border:0;border-radius:10px;background:rgba(255,255,255,.25);color:#fff;font:700 15px sans-serif;padding:8px 12px">확인</button></div>`).join("");
  bar.style.display = "flex"; fit();
}
bar.addEventListener("click", e => {
  const x = e.target.closest("[data-x]"), a = e.target.closest("[data-k]");
  const k = x ? x.dataset.x : a ? a.dataset.k : null; if (!k) return;
  LIST[k].forEach(i => muted.add(k + i.id + i.at));
  if (k !== "order") { markSeen(k); LIST[k] = []; } else dropAuto();
  draw(); stopIfQuiet();
  if (a && PAGE[k] === here) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
});

// ----- 소리 -----
let ac = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
const unlock = () => { try { ac && ac.resume(); const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch {} };
["pointerdown", "keydown", "touchstart"].forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true, once: true }));
// 종류마다 소리가 달라요: 배달·포장 = 높은 "딩동" / 정기도시락 = 올라가는 세 음 "도미솔" / 단체도시락 = 낮고 긴 두 번 "뚜— 뚜—"
const TONE = { order: [[0, 988], [0.28, 784]], dosirak: [[0, 523], [0.22, 659], [0.44, 784]], group: [[0, 330], [0.5, 330]] };
function ding(k) {
  if (!ac) return;
  try { ac.resume(); } catch {}
  (TONE[k] || TONE.order).forEach(([t, f]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.5, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.6); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.6); });
}
function say(t) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "ko-KR"; u.rate = 0.95;
    const v = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)); if (v.length) u.voice = v.find(x => /google/i.test(x.name)) || v[0];
    speechSynthesis.speak(u); } catch {}
}
const ringing = () => Object.keys(LIST).filter(k => LIST[k].some(i => !muted.has(k + i.id + i.at) && Date.now() - i.at < RING_MS));
let timer = null;
function ringOnce() {
  const ks = ringing(); if (!ks.length) return stopIfQuiet();
  const k0 = ks[0], it = LIST[k0].filter(i => !muted.has(k0 + i.id + i.at) && Date.now() - i.at < RING_MS).sort((x, y) => y.at - x.at)[0];
  const words = it && it.kind === "edit" ? SAY_EDIT[k0] : it && it.kind === "end" ? SAY_END[k0] : SAY[k0];
  ding(k0); setTimeout(() => say(words), 900);
  try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch {}
}
// 자동 접수된 주문은 2분이 지났거나 '확인'을 눌렀으면 띠에서 빼요 (이미 접수된 주문이라 계속 띄워 둘 필요가 없어요)
const dropAuto = () => { LIST.order = LIST.order.filter(i => !i.auto || (Date.now() - i.at < RING_MS && !muted.has("order" + i.id + i.at))); };
function check() { dropAuto(); draw(); if (ringing().length && !timer) { ringOnce(); timer = setInterval(ringOnce, EVERY_MS); } stopIfQuiet(); }
function stopIfQuiet() { if (!ringing().length && timer) { clearInterval(timer); timer = null; } }
if (IN_APP) setInterval(check, 15000);

// ----- 주문 듣기 -----
function listen() {
  const since = Timestamp.fromMillis(Date.now() - 2 * 864e5);
  if (!SKIP.includes("order")) {
    // 새 주문(new) + 자동 접수로 들어오자마자 '접수'가 된 주문(2분 동안만). 자동 접수가 켜져 있으면 새 주문이 바로 접수로 바뀌어서 예전엔 안 울렸어요
    const got = { n: [], a: [] };
    const merge = () => { LIST.order = [...got.n, ...got.a]; check(); };
    onSnapshot(query(collection(db, "onlineOrders"), where("status", "==", "new")), s => {
      got.n = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(o => !o.payWait || o.paySent)
        .map(o => ({ id: o.id, at: o.payWait ? ms(o.paySentAt) || ms(o.createdAt) : ms(o.paidAt) || ms(o.createdAt) }));
      merge();
    }, e => console.warn("alarm order", e.message));
    onSnapshot(query(collection(db, "onlineOrders"), where("status", "==", "accepted")), s => {
      got.a = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(o => o.autoAccepted)
        .map(o => ({ id: o.id, auto: true, at: ms(o.acceptedAt) || ms(o.paidAt) || ms(o.createdAt) }));
      merge();
    }, e => console.warn("alarm order", e.message));
  }
  for (const [k, col] of [["dosirak", "subscriptions"], ["group", "groupOrders"]]) {
    if (SKIP.includes(k)) continue;
    const got = { c: [], e: [] };
    const merge = () => {
      const m = new Map(); [...got.c, ...got.e].forEach(d => m.set(d.id, d));
      const s0 = seen(k);
      // 가게에서 직접 넣은 것은 알리지 않아요. 손님이 한 것만: 새로 넣음(new) / 바꿈(edit) / 취소(end)
      // 가게가 끝낸 것(손님이 바꾼 적 없는 '종료')과 가게가 이미 처리한 것(shopSeenAt)도 빼요
      LIST[k] = [...m.values()].filter(d => d.by !== "사장님 직접 추가" && !(d.status === "종료" && !ms(d.editedAt)) && !(+d.shopSeenAt >= Math.max(ms(d.createdAt), ms(d.editedAt))))
        .map(d => ({ id: d.id, at: Math.max(ms(d.createdAt), ms(d.editedAt)), kind: d.status === "종료" ? "end" : ms(d.editedAt) > ms(d.createdAt) + 60000 ? "edit" : "new" }))
        .filter(i => i.at > s0);
      check();
    };
    onSnapshot(query(collection(db, col), where("createdAt", ">=", since)), s => { got.c = s.docs.map(d => ({ id: d.id, ...d.data() })); merge(); }, e => console.warn("alarm " + k, e.message));
    onSnapshot(query(collection(db, col), where("editedAt", ">=", since)), s => { got.e = s.docs.map(d => ({ id: d.id, ...d.data() })); merge(); }, e => console.warn("alarm " + k, e.message));
  }
  // 그 화면을 열면 '확인한 것'으로 쳐요
  if (here === PAGE.dosirak) markSeen("dosirak");
  if (here === PAGE.group) markSeen("group");
}
let started = false;
if (IN_APP) onAuthStateChanged(auth, u => { if (u && !started) { started = true; listen(); } });
// 이 기기가 가게 로그인이 되어 있는지 적어 둬요 → 다음에 화면을 열 때 로그인 확인을 기다리지 않고 바로 보여 줘요
onAuthStateChanged(auth, u => { try { localStorage.setItem("mbj-staff", u && !u.isAnonymous ? "1" : ""); } catch {} });

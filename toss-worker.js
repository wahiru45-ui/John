// 맛있는밥집 토스 결제 승인 서버 (Cloudflare Worker)
// 시크릿 키는 이 파일에 넣지 마세요! Cloudflare 설정 → 변수 및 비밀 → TOSS_SECRET_KEY 로 넣어요.
const ALLOW = "https://wahiru45-ui.github.io";
export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": ALLOW, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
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

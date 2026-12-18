// receipts(배달앱 주문지) 중 45일 지난 것만 지워요
import crypto from "node:crypto";
const DAYS = 45, DRY = process.env.DRY === "true", sa = JSON.parse(process.env.SA);
const API = process.env.FS_API || "https://firestore.googleapis.com/v1";
const ROOT = `projects/${sa.project_id}/databases/(default)/documents`;
async function token() {
  if (process.env.FS_API) return "owner";   // 시험용 모의 서버
  const b = x => Buffer.from(x).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const head = b(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const jwt = head + "." + crypto.sign("RSA-SHA256", Buffer.from(head), sa.private_key).toString("base64url");
  const d = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }) })).json();
  if (!d.access_token) throw new Error("로그인 실패: " + (d.error || ""));
  return d.access_token;
}
const tok = await token(), cut = Date.now() - DAYS * 86400e3;
const call = async (path, body) => {
  const r = await fetch(`${API}/${path}`, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`서버 오류 ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
let total = 0;
for (let i = 0; i < 100; i++) {
  const rows = (await call(`${ROOT}:runQuery`, { structuredQuery: {
    from: [{ collectionId: "receipts" }], select: { fields: [{ fieldPath: "at" }] },
    where: { fieldFilter: { field: { fieldPath: "at" }, op: "LESS_THAN", value: { integerValue: String(cut) } } }, limit: 300 } })).filter(x => x.document);
  const old = rows.filter(x => { const v = x.document.fields?.at, n = Number(v?.integerValue ?? v?.doubleValue); return n > 0 && n < cut && x.document.name.includes("/documents/receipts/"); });
  total += old.length;
  if (DRY || !old.length) break;
  await call(`${ROOT}:commit`, { writes: old.map(x => ({ delete: x.document.name })) });
  if (rows.length < 300) break;
}
console.log(DRY ? `세어 보기: 45일 지난 주문지 ${total}장${total >= 300 ? " 이상" : ""} (지우지 않음)` : `✅ 45일 지난 주문지 ${total}장을 지웠어요`);

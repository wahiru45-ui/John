// 새로 만든 윈도우 프로그램을 구글 서버(Firestore updates/…)에도 올려요.
// 오래된 윈도우는 깃허브에 연결이 안 돼서 자동 업데이트가 안 되는데, 구글 서버는 연결돼요 (예비 길)
import crypto from "node:crypto";
import fs from "node:fs";
const sa = JSON.parse(process.env.SA), ver = Number(process.env.VER);
const b = x => Buffer.from(x).toString("base64url"), now = Math.floor(Date.now() / 1000);
const head = b(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600 }));
const jwt = head + "." + crypto.sign("RSA-SHA256", Buffer.from(head), sa.private_key).toString("base64url");
const d = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }) })).json();
if (!d.access_token) throw new Error("로그인 실패: " + (d.error || ""));
const ROOT = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
for (const [name, file] of [["relay", "winrelay/matbap-relay.exe"], ["banner", "winbanner/matbap-banner.exe"]]) {
  const buf = fs.readFileSync(file), sha = crypto.createHash("sha256").update(buf).digest("hex");
  if (buf.length > 700000) throw new Error(name + " 파일이 너무 커요 (" + buf.length + ")");
  const r = await fetch(`${ROOT}/updates/${name}`, { method: "PATCH", headers: { Authorization: "Bearer " + d.access_token, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { ver: { integerValue: String(ver) }, sha: { stringValue: sha }, size: { integerValue: String(buf.length) }, at: { integerValue: String(Date.now()) }, b64: { stringValue: buf.toString("base64") } } }) });
  if (!r.ok) throw new Error(`${name} 올리기 실패 ${r.status}: ${(await r.text()).slice(0, 200)}`);
  console.log(`✅ ${name} 버전 ${ver} · ${buf.length}바이트 · ${sha.slice(0, 12)}…`);
}

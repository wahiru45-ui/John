// 정기도시락 "말로 신청" — 들은 말에서 날짜 · 아침/점심/저녁 · 도시락 · 개수를 찾아요.
// 손님 앱(dosirak.html)과 가게 앱(dosirak-admin.html)이 같이 써요.
// 예) "12월 25일 점심 발열도시락 2개 보온도시락 2개" → [{dates:["2026-12-25"], meal:"점심", items:[{id:"heat",qty:2},{id:"warm",qty:2}]}]

const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = s => new Date(s + "T00:00");
const plus = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return ymd(d); };

// 한자말 숫자(일·이·삼…) → 숫자. "이십오" → 25, "십일" → 11
const SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 유: 6, 칠: 7, 팔: 8, 구: 9, 시: 10 };
function sino(s) {
  if (/^\d+$/.test(s)) return Number(s);
  let n = 0, cur = 0;
  for (const ch of s) {
    if (ch === "십") { n += (cur || 1) * 10; cur = 0; }
    else if (ch === "시" && s.length === 1) return 10;
    else if (SINO[ch]) cur = SINO[ch];
    else return NaN;
  }
  return n + cur;
}
// 우리말 숫자(한·두·세…)
const NATIVE = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };

const MEAL = { 아침: "아침", 조식: "아침", 점심: "점심", 중식: "점심", 저녁: "저녁", 석식: "저녁" };
// 도시락 이름 (말로 하면 조금씩 다르게 들릴 수 있어서 비슷한 말도 같이 받아요)
const ALIAS = {
  special: "(?:5\\s*찬|오\\s*찬)[\\s+]*(?:국)?[\\s+]*특식|특식\\s*도시락|특식|5\\s*찬|오찬",
  heat: "발열|발렬|바렬|발여",
  warm: "보온|보운",
  salad: "샐러드|셀러드|쌜러드",
};
const WDAY = "일월화수목금토";
export const DSR_DONE = /신청\s*완료|주문\s*완료|신청\s*끝|주문\s*끝/;

export function parseDsrVoice(raw, opts = {}) {
  const today = opts.today || ymd(new Date());
  const ids = (opts.menus || [{ id: "heat" }, { id: "warm" }, { id: "salad" }, { id: "special" }]).map(m => m.id);
  const heard = String(raw || "").replace(/\s+/g, " ").trim();
  const fin = DSR_DONE.test(heard);
  let t = " " + heard.replace(new RegExp(DSR_DONE.source, "g"), " ") + " ";
  (opts.ignore || []).filter(Boolean).forEach(w => { t = t.split(w).join(" "); });

  const D = [];   // 찾은 날짜들 (각각 날짜 목록)
  const WK = {};  // 요일로 말한 날짜 표시 ("월요일부터 금요일까지"에서 뒤 요일을 앞 날짜 다음으로 맞추려고)
  const putD = (list, wk) => { D.push(list); if (wk) WK[D.length - 1] = 1; return ` §D${D.length - 1}§ `; };
  const T = at(today);
  const fromMD = (m, d) => {
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    let x = new Date(T.getFullYear(), m - 1, d);
    if (x.getMonth() !== m - 1) return null;
    if (ymd(x) < today) x = new Date(T.getFullYear() + 1, m - 1, d);
    return ymd(x);
  };
  const fromDay = d => {   // "25일"만 말했을 때: 오늘부터 가장 가까운 그 날짜
    if (!(d >= 1 && d <= 31)) return null;
    for (let k = 0; k < 3; k++) {
      const x = new Date(T.getFullYear(), T.getMonth() + k, d);
      if (x.getDate() === d && ymd(x) >= today) return ymd(x);
    }
    return null;
  };
  const monOf = s => plus(s, -((at(s).getDay() + 6) % 7));
  const fromWd = (pre, w) => {
    const wd = WDAY.indexOf(w), off = (wd + 6) % 7;   // 월요일부터 며칠째인지
    if (pre) {
      const weeks = /다다음/.test(pre) ? 2 : /다음/.test(pre) ? 1 : 0;
      return plus(monOf(today), weeks * 7 + off);
    }
    for (let k = 0; k < 7; k++) { const s = plus(today, k); if (at(s).getDay() === wd) return s; }
    return null;
  };
  const NUMD = "(\\d{1,2}|[일이삼사오육칠팔구십]{1,3})";
  // 1) "12월 25일"
  t = t.replace(new RegExp("(\\d{1,2}|십이|십일|[일이삼사오육유칠팔구시십])\\s*월\\s*" + NUMD + "\\s*일", "g"), (m, a, b) => {
    const s = fromMD(sino(a), sino(b)); return s ? putD([s]) : m;
  });
  // 2) 오늘 · 내일 · 모레 · 글피
  t = t.replace(/오늘|내일|모레|글피/g, m => putD([plus(today, { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m])]));
  // 3) "금요일", "다음 주 월요일"
  t = t.replace(/(이번\s*주|다다음\s*주|다음\s*주)?\s*([월화수목금토일])요일/g, (m, pre, w) => { const s = fromWd(pre, w); return s ? putD([s], !pre) : m; });
  // 4) "25일"만
  t = t.replace(new RegExp("(^|[^0-9가-힣])" + NUMD + "\\s*일(?![가-힣])", "g"), (m, lead, b) => { const s = fromDay(sino(b)); return s ? lead + putD([s]) : m; });
  // 5) "~부터 ~까지" → 그 사이 날짜 모두
  t = t.replace(/§D(\d+)§\s*부터\s*§D(\d+)§\s*(?:까지)?/g, (m, a, b) => {
    const from = D[a][0], list = [];
    let to = D[b][0];
    if (WK[b]) while (to < from) to = plus(to, 7);
    if (from > to) return m;
    for (let s = from, n = 0; s <= to && n < 40; s = plus(s, 1), n++) list.push(s);
    return putD(list).trim();
  });
  // 6) 아침 · 점심 · 저녁
  t = t.replace(/아침|조식|점심|중식|저녁|석식/g, m => ` §M${MEAL[m]}§ `);
  // 7) 도시락 + 개수
  const QTY = "(\\d{1,3})\\s*(?:개|게|계|인분|명|통|박스|세트)?|(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)\\s*(?:개|게|계)?|(한|두|세|네)\\s*(?:개|게|계)";
  ["special", "heat", "warm", "salad"].filter(id => ids.includes(id)).forEach(id => {
    t = t.replace(new RegExp("(?:" + ALIAS[id] + ")\\s*(?:도시락)?\\s*(?:은|는|을|를|으로|로)?\\s*(?:" + QTY + ")?", "g"), (m, a, b, c) => {
      const q = a ? Number(a) : b ? NATIVE[b] : c ? NATIVE[c] : 1;
      return ` §I${id}:${q}§ `;
    });
  });

  // 순서대로 읽어서 (날짜, 식사, 도시락) 묶음으로
  const groups = [];
  let g = null;
  const toks = [...t.matchAll(/§(D|M|I)([^§]*)§/g)];
  // 이 식사 낱말 뒤(다음 날짜 전)에 도시락이 또 나오나? 나오면 그 식사는 뒤에 오는 도시락 것이에요
  const itemsAhead = i => { for (let j = i + 1; j < toks.length; j++) { if (toks[j][1] === "D") return false; if (toks[j][1] === "I") return true; } return false; };
  for (let ti = 0; ti < toks.length; ti++) {
    const m = toks[ti];
    if (m[1] === "D") { g = { dates: D[Number(m[2])], meal: null, items: [] }; groups.push(g); }
    else if (m[1] === "M") {
      if (!g) { g = { dates: null, meal: m[2], items: [] }; groups.push(g); }
      else if (g.meal && g.items.length) { g = { dates: g.dates, meal: m[2], items: [] }; groups.push(g); }
      else if (!g.meal && g.items.length && itemsAhead(ti)) { g = { dates: g.dates, meal: m[2], items: [] }; groups.push(g); }   // "25일 발열 2개, 저녁 보온 1개" → 앞의 발열은 식사를 되물어요
      else g.meal = m[2];
    } else {
      if (!g) { g = { dates: null, meal: null, items: [] }; groups.push(g); }
      const [id, q] = m[2].split(":");
      const old = g.items.find(x => x.id === id);
      if (old) old.qty = Number(q); else g.items.push({ id, qty: Math.max(1, Math.min(999, Number(q))) });
    }
  }
  // 못 알아들은 말
  const rest = t.replace(/§[^§]*§/g, " ")
    .replace(/도시락|그리고|하고|이랑|해\s*주세요|주세요|해\s*줘|부탁|드려요|드립니다|합니다|할게요|신청|주문|추가|배달|까지|부터|날짜|이요|이고|에는|에도|으로|씩|총|좀|더/g, " ")
    .replace(/[.,!?~"'“”‘’·+]/g, " ");
  const miss = rest.split(/\s+/).map(w => w.replace(/^(에|은|는|을|를|도|와|과|랑|요|로|개)$/, "")).filter(w => w.replace(/[^0-9가-힣a-zA-Z]/g, "").length >= 2);
  return { heard, fin, groups, miss };
}

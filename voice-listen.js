// 말로 주문·말로 신청이 같이 쓰는 "정해진 시간 동안 듣기" (보통 10초).
// 듣는 동안 남은 시간을 1초마다 알려 주고(onTick), 말이 잠깐 끊겨도 시간이 남았으면 계속 들어요.
//  - 새 가게 앱·새 손님 앱: 앱의 마이크로 10초 동안 들어요 (startVoiceTimed)
//  - 예전 앱: 구글 음성 창을 띄워요 (시간 표시는 못 해요)
//  - 크롬 같은 인터넷 화면: 브라우저 음성 인식으로 10초 동안 들어요
const IN_APP = /MatbapApp\//.test(navigator.userAgent);
const SR = IN_APP ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);   // 앱 안에서는 브라우저 음성 인식이 동작하지 않아요
const nat = () => { try { return window.MatbapNative || null; } catch { return null; } };
let cur = null;

export const voiceCan = () => { const n = nat(); return !!(n && (n.startVoiceTimed || n.startVoice)) || !!SR; };
export const voiceBusy = () => !!cur;
/** 듣는 중에 부르면 바로 끝내고, 지금까지 들은 말을 onDone으로 돌려줘요 */
export function voiceStop() { if (cur) cur.finish(); }

export function voiceListen({ seconds = 10, onTick, onPartial, onDone, onError } = {}) {
  if (cur) return;
  const n = nat();
  let left = seconds, timer = null, ended = false;
  const clearCb = () => { window.onMatbapVoice = window.onMatbapVoiceError = window.onMatbapVoiceEnd = window.onMatbapVoicePartial = null; };
  const end = (ok, v) => {
    if (ended) return; ended = true;
    clearInterval(timer); cur = null; clearCb();
    try { onTick && onTick(0, true); } catch {}
    if (ok) onDone && onDone(String(v || "").trim()); else onError && onError(v || "말소리를 못 들었어요. 다시 눌러 주세요.");
  };
  const tick = () => { try { onTick && onTick(left, false); } catch {} };

  // 1) 앱의 마이크로 정해진 시간 동안 듣기
  if (n && n.startVoiceTimed) {
    window.onMatbapVoice = t => end(true, t);
    window.onMatbapVoiceEnd = () => end(true, "");
    window.onMatbapVoiceError = m => end(false, m);
    window.onMatbapVoicePartial = t => { try { onPartial && onPartial(String(t || "")); } catch {} };
    cur = { finish() { try { n.stopVoiceTimed(); } catch {} } };
    try { n.startVoiceTimed(seconds); } catch { end(false, "마이크를 켜지 못했어요. 다시 눌러 주세요."); return; }
    tick();
    timer = setInterval(() => { left--; if (left >= 0) tick(); if (left < -5) end(true, ""); }, 1000);   // 앱이 5초 넘게 답이 없으면 스스로 끝내요
    return;
  }
  // 2) 예전 앱: 구글 음성 창 (남은 시간은 못 보여 줘요 → left = null)
  if (n && n.startVoice) {
    window.onMatbapVoice = t => end(true, t);
    window.onMatbapVoiceEnd = () => end(true, "");
    window.onMatbapVoiceError = m => end(false, m);
    cur = { finish() { end(true, ""); } };
    try { n.startVoice(); } catch { end(false, "마이크를 켜지 못했어요. 다시 눌러 주세요."); return; }
    try { onTick && onTick(null, false); } catch {}
    return;
  }
  // 3) 인터넷 화면: 브라우저 음성 인식
  if (!SR) { onError && onError(IN_APP ? "앱을 새 버전으로 바꾸면 말로 넣을 수 있어요." : "이 기기에서는 말로 넣기를 쓸 수 없어요."); return; }
  const r = new SR(); r.lang = "ko-KR"; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
  let finals = "", interim = "", again = true;
  const all = () => (finals + " " + interim).replace(/\s+/g, " ").trim();
  r.onresult = e => {
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finals += " " + t; else interim += t; }
    try { onPartial && onPartial(all()); } catch {}
  };
  r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { again = false; end(false, "마이크 사용을 허용해 주세요."); } };
  r.onend = () => { if (ended) return; if (again && left > 1) { try { r.start(); return; } catch {} } end(true, all()); };   // 말이 끊겨 멈췄어도 시간이 남았으면 이어서 들어요
  cur = { finish() { again = false; left = 0; try { r.stop(); } catch {} setTimeout(() => end(true, all()), 900); } };
  try { r.start(); } catch { end(false, "마이크를 켜지 못했어요. 다시 눌러 주세요."); return; }
  tick();
  timer = setInterval(() => { left--; if (left > 0) tick(); else if (cur) cur.finish(); }, 1000);
}

// 한집 배달: 배달기사 위치를 손님에게 보내기 (가게 배달기사 화면 · 외부 기사 화면이 같이 써요)
// - 앱(밥집 배달·밥집 외부기사)에서는 앱 자체가 보내요 → 폰 화면을 꺼도, 내비를 켜도 계속 가요.
// - 앱이 아니거나 옛 버전 앱이면 이 화면이 직접 보내요 → 화면이 켜져 있는 동안만 가요.
// - 위치는 한집 배달을 '출발'한 뒤부터 '배달 완료'까지만 보내요. 가게 배달 때는 보내지 않아요.
(function () {
  var API = "https://plain-sunset-1525.wahiru45.workers.dev/loc";
  var active = {};                    // 주문번호 → 열쇠
  var watchId = null, lastSent = 0, lastPos = null, state = {}, listeners = [];
  var native = function () { try { return window.MatbapNative && typeof window.MatbapNative.startLoc === "function" && typeof window.MatbapNative.canLoc === "function" && window.MatbapNative.canLoc() ? window.MatbapNative : null; } catch (e) { return null; } };
  var inApp = function () { try { return !!(window.MatbapNative && window.MatbapNative.isApp && window.MatbapNative.isApp()); } catch (e) { return false; } };
  var canAskApp = function () { return /deliverider/.test(location.pathname); };   // 밥집 배달 앱은 위치 권한이 있고, 외부기사 앱은 아직 없어요
  var tell = function () { listeners.forEach(function (f) { try { f(); } catch (e) {} }); };
  var setState = function (id, s) { if (state[id] !== s) { state[id] = s; tell(); } };

  function post(id, k, lat, lng) {
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, k: k, lat: lat, lng: lng }), keepalive: true })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { if (d && d.stop) stop(id); else setState(id, d && d.ok ? "on" : "err"); })
      .catch(function () { setState(id, "err"); });
  }
  function sendAll(force) {
    if (!lastPos) return;
    var now = Date.now(); if (!force && now - lastSent < 8000) return; lastSent = now;
    Object.keys(active).forEach(function (id) { post(id, active[id], lastPos.lat, lastPos.lng); });
  }
  function webStart() {
    if (watchId != null || !navigator.geolocation) { if (!navigator.geolocation) Object.keys(active).forEach(function (id) { setState(id, "noperm"); }); return; }
    watchId = navigator.geolocation.watchPosition(function (p) {
      lastPos = { lat: p.coords.latitude, lng: p.coords.longitude }; sendAll(false);
    }, function (e) {
      Object.keys(active).forEach(function (id) { setState(id, e && e.code === 1 ? "noperm" : "err"); });
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  function webStop() { if (watchId != null && !Object.keys(active).length) { try { navigator.geolocation.clearWatch(watchId); } catch (e) {} watchId = null; lastPos = null; } }
  setInterval(function () { if (watchId != null) sendAll(false); }, 10000);   // 멈춰 서 있어도 '방금 위치'로 보이게

  function begin(id, k) {
    active[id] = k; setState(id, "wait");
    var n = native();
    if (n) { try { n.startLoc(id, k); setState(id, "on"); return; } catch (e) {} }
    webStart(); if (lastPos) sendAll(true);
  }
  function start(id, k) {
    if (!id || !k) return;
    if (active[id] === k && state[id] && state[id] !== "off") { var n = native(); if (n) { try { n.startLoc(id, k); } catch (e) {} } return; }   // 이미 보내는 중 (앱에는 한 번 더 알려 둬요)
    begin(id, k);   // 한집 배달은 묻지 않고 바로 보내요 (출발부터 완료까지만)
  }
  function stop(id) {
    if (!(id in active) && !state[id]) return;
    delete active[id]; delete state[id];
    var n = native(); if (n && typeof n.stopLoc === "function") { try { n.stopLoc(id); } catch (e) {} }
    webStop(); tell();
  }
  // 화면에 보여 줄 한 줄 (없으면 빈 글자)
  function label(id) {
    var s = state[id];
    return s === "on" ? { ok: true, text: "손님에게 위치 보내는 중" + (native() ? "" : " · 화면 켜 두기") }
      : s === "wait" ? { ok: true, text: "위치를 찾는 중이에요…" }
      : s === "noperm" ? { ok: false, text: inApp() && !native() && !canAskApp() ? "이 앱에서는 아직 위치를 보내지 못해요 (배달은 그대로 하시면 돼요)" : "위치 권한을 허용해 주세요 (손님에게 위치가 안 보여요)" }
      : s === "err" ? { ok: false, text: "위치를 보내지 못하고 있어요. 인터넷을 확인해 주세요" }
      : null;
  }
  window.LocShare = { start: start, stop: stop, label: label, onChange: function (f) { listeners.push(f); }, key: function () { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); } };
})();

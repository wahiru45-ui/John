// 앱으로 설치하기 안내 띠 — 손님 화면 맨 위에 붙어요
(function () {
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) return; // 이미 앱으로 열었으면 안 보여요
  if (/MatbapApp/.test(navigator.userAgent || "")) return; // 플레이스토어 앱 안에서는 안 보여요

  var KEY = "installBarClosed" + ((window.INSTALL_CFG && window.INSTALL_CFG.pkg) ? "-" + window.INSTALL_CFG.pkg : "");
  try {
    var t = Number(localStorage.getItem(KEY) || 0);
    if (t && Date.now() - t < 3 * 24 * 3600 * 1000) return; // 닫으면 3일 동안 안 보여요
  } catch (e) {}

  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var CFG = window.INSTALL_CFG || {};
  var PLAY = "https://play.google.com/store/apps/details?id=" + (CFG.pkg || "kr.matbap.order");
  var deferred = null;

  var bar = document.createElement("div");
  bar.id = "installBar";
  bar.style.cssText = "display:none;align-items:center;gap:10px;padding:10px 12px;background:#1a7f4b;color:#fff;font-family:inherit;font-size:14px;line-height:1.4;word-break:keep-all";
  bar.innerHTML =
    '<img src="' + (CFG.icon || 'app-192.png') + '" alt="" style="width:40px;height:40px;border-radius:10px;flex:none;background:#fff">' +
    '<div style="flex:1;min-width:0"><b style="font-size:15px">앱으로 설치하기</b><br><span style="opacity:.8">다음부터 사진 찍지 않고 바로 주문해요</span></div>' +
    '<button type="button" id="installGo" style="flex:none;border:0;border-radius:10px;background:#fff;color:#1a7f4b;font-weight:700;font-size:15px;padding:11px 16px;font-family:inherit">설치</button>' +
    '<button type="button" id="installX" aria-label="닫기" style="flex:none;border:0;background:transparent;color:#fff;opacity:.9;font-size:22px;width:36px;height:44px;font-family:inherit">×</button>';

  var tip = document.createElement("div");
  tip.style.cssText = "display:none;padding:12px 14px;background:#fff7ec;color:#2a2421;font-size:14px;line-height:1.6;border-bottom:1px solid #eadfd1;word-break:keep-all";
  tip.innerHTML = "<b>아이폰은 이렇게 설치해요</b><br>1. 화면 아래 <b>공유 버튼</b>(네모에서 위로 화살표)을 눌러요<br>2. <b>홈 화면에 추가</b>를 눌러요<br>3. 오른쪽 위 <b>추가</b>를 누르면 끝!";

  function show() {
    if (!document.body) return;
    document.body.insertBefore(tip, document.body.firstChild);
    document.body.insertBefore(bar, document.body.firstChild);
    bar.style.display = "flex";
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    if (isAndroid) return; // 안드로이드는 플레이스토어 앱으로 안내해요
    e.preventDefault();
    deferred = e;
    if (bar.style.display !== "flex") show();
  });
  window.addEventListener("appinstalled", function () { bar.remove(); tip.remove(); });

  document.addEventListener("click", function (e) {
    if (e.target.id === "installX") {
      bar.remove(); tip.remove();
      try { localStorage.setItem(KEY, String(Date.now())); } catch (er) {}
    }
    if (e.target.id === "installGo") {
      if (isAndroid) {
        location.href = PLAY;
      } else if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (c) { if (c.outcome === "accepted") { bar.remove(); tip.remove(); } deferred = null; });
      } else if (isIOS) {
        tip.style.display = tip.style.display === "block" ? "none" : "block";
      } else {
        alert("오른쪽 위 점 세 개(⋮) 메뉴에서 '설치' 또는 '홈 화면에 추가'를 눌러 주세요.");
      }
    }
  });

  // 안드로이드는 플레이스토어 앱으로 안내해요
  if (isAndroid) {
    bar.querySelector("b").textContent = CFG.title || "맛있는밥집 앱으로 더 편하게 주문하세요";
    bar.querySelector("span").textContent = CFG.sub || "플레이스토어에서 앱 받기 · 주소·전화번호 자동 입력";
  }
  // 아이폰·안드로이드는 바로 띠를 보여줘요
  if (isIOS || isAndroid) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show); else show();
  }
})();

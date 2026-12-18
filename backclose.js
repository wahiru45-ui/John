// 휴대폰 뒤로가기: 열려 있는 창(주문 수정·설정·손님 정보 등)이 있으면 화면을 나가지 않고 그 창만 닫아요
// 쓰는 법: <script src="backclose.js" data-w="창id:닫기버튼id, 창id:닫기버튼선택자"></script>
(() => {
  const list = (document.currentScript.dataset.w || "").split(",").map(s => s.trim().split(":")).filter(x => x.length === 2);
  const isOpen = el => el.classList.contains("modal") ? el.classList.contains("on") : !el.classList.contains("hide");
  let open = [], skip = 0;   // open: 지금 열린 창 순서, skip: 우리가 직접 부른 뒤로가기라 무시할 횟수
  const push = () => { try { history.pushState({ bc: 1 }, ""); return true; } catch { return false; } };
  const start = () => list.forEach(([id, closeSel]) => {
    const el = document.getElementById(id); if (!el) return;
    const w = { el, shut: () => { const b = document.getElementById(closeSel) || el.querySelector(closeSel); if (b) b.click(); } };
    const check = () => {
      const o = isOpen(el), had = open.includes(w);
      if (o && !had) { open.push(w); w.st = push(); }
      else if (!o && had) { open = open.filter(x => x !== w); if (w.st && !w.popped) { skip++; history.back(); } w.popped = false; }   // 닫기 버튼으로 닫음 → 넣어 둔 한 칸 빼기
    };
    new MutationObserver(check).observe(el, { attributes: true, attributeFilter: ["class"] });
    check();
  });
  addEventListener("popstate", () => {
    if (skip > 0) { skip--; return; }
    const w = open[open.length - 1]; if (!w) return;
    w.popped = true; w.shut();
    if (isOpen(w.el)) { w.popped = false; w.st = push(); }   // 안 닫혔으면 다시 막아 두기
  });
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();

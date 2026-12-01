import asyncio, sys
from playwright.async_api import async_playwright
SRC="/home/claude/john/relay.html"
JS=r"""
() => {
document.getElementById('login').style.display='none';
document.getElementById('app').style.display='block';
document.getElementById('logout').style.display='block';
const $=id=>document.getElementById(id);
$('state').className='state on'; $('state').textContent='● 3번 포스 · 작동 중';
const pill=(lab,st,ps)=>`<span class="pill"><span class="pl"><span class="dot ${ps?'y':'g'}"></span>${lab}</span><button class="pz ${ps?'on':'run'}">${ps?'⏸ 일시중지':'▶ 출력 중'}</button></span>`;
$('peers').innerHTML=`<div><div class="ph">1번 포스 <span class="pst">켜짐</span></div>${pill('1번 포스')}</div><div><div class="ph">2번 포스 <span class="pst">켜짐</span></div>${pill('2번 포스')}</div><div><div class="ph">3번 포스 (여기) <span class="pst">켜짐</span></div>${pill('주방1')}${pill('주방2')}</div>`;
document.querySelectorAll('.posbtns button').forEach(b=>b.classList.toggle('on',b.dataset.pos==='3'));
$('inList').innerHTML='<div class="note">없음 (3번 포스처럼 배달앱이 없으면 비워 두세요)</div>';
$('prtList').innerHTML=['주방1 (COM1)','주방2 (USB)'].map(n=>`<div class="prt"><b>✔ ${n}</b><span>속도</span><select><option>9600</option></select><button class="btn ok">▶ 출력 중 (누르면 일시중지)</button><button class="btn">시험 출력</button></div>`).join('');
$('startBtn').textContent='⏸ 멈추기'; $('startBtn').classList.add('ok');
$('log').textContent='12:05:41 [예시] 1번 포스 배민 주문지 → 주방1·주방2 출력 완료\n12:03:10 [예시] 2번 포스 쿠팡 주문지(고객용만) → 주방1·주방2 출력 완료\n11:58:02 시작 · 3번 포스';
$('tpg').innerHTML=[['1번 포스',0],['2번 포스',1],['3번 주방1',0],['3번 주방2',0]].map(([n,on])=>`<span class="tpp"><span class="tpn">${n}</span><button class="${on?'on':'off'}">${on?'▶ 출력 중':'⏸ 일시중지'}</button></span>`).join('');
$('jobList').textContent='오늘 보낸 출력 없음';
$('rcCount').textContent='(최근 2장)';
const rc=(src,app,pos,t,txt,m)=>`<div class="rc"><div class="h"><span><span class="tag">${src}</span>${app} · ${pos}번 포스 · 12/1 ${t}</span><span class="pp">${m}</span><button>다시 출력</button></div><pre>${txt}</pre></div>`;
$('rcList').innerHTML=rc('배달앱','배달의민족',1,'12:05','[예시 주문지]\n  소고기불백 2\n  육개장 1\n요청: 수저 빼주세요','1번○ 2번○ 3번○')+rc('배달앱','쿠팡이츠',2,'12:03','[예시 주문지 · 고객용]\n  고등어구이 백반 1','1번○ 2번○ 3번○');
}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        for name,w,h in [("relay_pc",900,1700),("relay_m",430,2600)]:
            pg=await b.new_page(viewport={"width":w,"height":h},device_scale_factor=2)
            await pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())
            await pg.goto("file://"+SRC); await pg.wait_for_timeout(500)
            await pg.evaluate(JS); await pg.wait_for_timeout(300)
            await pg.screenshot(path=name+".png",full_page=True)
        await b.close()
asyncio.run(main())

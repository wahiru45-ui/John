import base64
from playwright.sync_api import sync_playwright
qr=base64.b64encode(open('/tmp/v3/qr_ios.png','rb').read()).decode()
B='/tmp/p/node_modules/@fontsource/'
css=''.join(f'<link rel=stylesheet href="file://{B}noto-{f}-kr/{w}.css">' for f,w in(('serif',400),('serif',600),('serif',700),('sans',400),('sans',500),('sans',700)))
G='#ecca88';K='#fbf4e6'
def sh(a,b,c='',d=''):return f'<div class=t><div class=a>{a}</div><i></i><div class=b>{b}</div>{c}</div>'
P={'rice':sh('매일 새로 짓는','갓 지은 밥'),'fish':sh('노릇하게 구운','생선구이'),'soup':sh('속까지 뜨끈하게','얼큰한 육개장'),'table':sh('집밥이 그리운 날엔','맛있는밥집','<div class=c>광주 쌍촌동 백반집</div>'),
'app':sh('가게 앱으로 주문하면','<span style="font-size:104px">최대 12,500원 혜택</span>','<div class=d>금액 할인 · 도장 · 앱 주문 할인 · 리뷰 적립금을 모두 더한 금액<br>7,000원 할인은 5만원 이상 주문, 앱 주문 할인은 1월 31일까지</div>'),
'end':f'''<div class=t style="top:210px"><div class=b style="font-size:132px">맛있는밥집</div><i></i><div class=a style="font-size:46px">광주 쌍촌동 &nbsp;·&nbsp; 010-6572-5152</div><div class=c style="font-size:38px;margin-top:14px">배달·포장 아침 8시 ~ 새벽 5시</div></div>
<div class=k style="top:660px;height:190px"><div class=l>안드로이드</div><div class=m>플레이스토어에서 <b>맛있는밥집쌍촌본점</b> 검색</div></div>
<div class=k style="top:884px;height:326px"><div class=l>아이폰</div><div class=m style="line-height:1.62">① 카메라로 큐알 찍기<br>② 공유 버튼 누르기<br>③ 홈 화면에 추가</div><img src="data:image/png;base64,{qr}"></div>
<div class=t style="top:1286px"><div class=a style="font-size:44px">좋아요 · 구독 부탁드려요</div></div>'''}
st=f'''<style>*{{box-sizing:border-box}}body{{margin:0;width:1080px;height:1920px;position:relative;word-break:keep-all;color:{K}}}.t{{position:absolute;top:215px;width:1080px;text-align:center;text-shadow:0 2px 22px rgba(0,0,0,.75),0 0 60px rgba(0,0,0,.5)}}.a{{font:400 50px "Noto Serif KR";color:{G};letter-spacing:.06em}}.b{{font:700 124px/1.25 "Noto Serif KR";letter-spacing:-.01em}}i{{display:block;width:64px;height:2px;background:{G};margin:22px auto 14px}}.c{{font:400 42px "Noto Serif KR";color:{G};letter-spacing:.05em;margin-top:8px}}.d{{font:400 31px/1.6 "Noto Sans KR";color:#efe3cd;margin-top:14px}}
.k{{position:absolute;left:90px;width:900px;border:1.5px solid rgba(236,202,136,.65);border-radius:26px;background:rgba(18,12,8,.62);padding:32px 40px}}.l{{font:700 40px "Noto Serif KR";color:{G};margin-bottom:14px}}.m{{font:400 38px "Noto Sans KR"}}.m b{{font-weight:700}}.k img{{position:absolute;right:30px;top:42px;width:240px;border-radius:14px}}</style>'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--allow-file-access-from-files']);g=b.new_page(viewport={'width':1080,'height':1920})
    for k,v in P.items():
        open('/tmp/p/x.html','w').write('<!doctype html><meta charset=utf8>'+css+st+v);g.goto('file:///tmp/p/x.html');g.evaluate('document.fonts.ready');g.wait_for_timeout(300);g.screenshot(path=f'/tmp/p/tx_{k}.png',omit_background=True)

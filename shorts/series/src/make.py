import sys
sys.path.insert(0,'/home/claude/john/shorts')
from PIL import Image, ImageDraw, ImageOps
from make_cards import BLACK, BOLD, RED, W, H, font
from make_cards_safe import centered, text_card, end_card
CREAM=(250,246,238); DARK=(60,40,30); YEL=(255,222,90); GRN=(30,107,63)
# --- relay screenshot crop (top part) ---
pc=Image.open('relay_pc.png'); shot=pc.crop((0,0,1800,2080)); shot.save('blog_relay.png')
# --- thumbnail 1280x720 ---
t=Image.new('RGB',(1280,720),CREAM); d=ImageDraw.Draw(t)
s=ImageOps.fit(shot,(560,640),centering=(0.5,0)); t.paste(s,(690,40))
d.rectangle((690,40,1250,680),outline=DARK,width=4)
d.rounded_rectangle((40,48,380,108),30,fill=RED); d.text((62,54),"AI 가게 자동화 3편",font=font(BOLD,36),fill='white')
y=150
for txt,f,sz,c in [("배민 주문지를",BLACK,74,DARK),("주방 프린터 3대로",BLACK,74,RED),("나눠 찍었는데…",BLACK,74,DARK),("점심 직전 주문지가 멈췄다",BOLD,40,GRN),("코딩 0 백반집 사장 × Claude",BOLD,34,(110,100,90))]:
    d.text((44,y),txt,font=font(f,sz),fill=c); y+=sz+(30 if sz>60 else 26)
lg=Image.open('home0.jpg').resize((100,100)); t.paste(lg,(560,590))
t.save('thumb.jpg',quality=92)
# --- incident card (blog) ---
c=Image.new('RGB',(1200,800),(253,236,234)); d=ImageDraw.Draw(c)
def ct(y,txt,f,sz,col):
    fn=font(f,sz); w=d.textlength(txt,font=fn); d.text(((1200-w)/2,y),txt,font=fn,fill=col)
ct(70,"11월 28일, 점심 장사 직전",BOLD,48,(110,100,90))

ct(170,"배민 주문지가 안 나와요!",BLACK,80,(179,38,30))
rows=[("오전 10:10","잘 되던 버전 (고객용만 출력)"),("오전 11:06","프린터 붙잡힘 문제 고침"),("낮 12:02","'상태 신호 거르기' 추가 → QR·그림 깨짐"),("낮 12:22","오전 10시 버전으로 되돌림 ✔")]
y=330
for a,b in rows:
    d.text((150,y),a,font=font(BLACK,44),fill=DARK); d.text((430,y),b.replace(' ✔',''),font=font(BOLD,44),fill=DARK); y+=95
ct(720,"깃허브에 버전이 남아 있어서 20분 만에 복구",BOLD,40,GRN)
c.save('blog_incident.png')
# --- shorts cards ---
L=[]
text_card([("AI 가게 자동화 3편",BOLD,52,RED,40),("주방이 너무 넓어서",BLACK,84,DARK,20),("배민 주문을",BLACK,84,DARK,20),("말로 못 전해요",BLACK,84,DARK,60),("배달앱 사업자 2개 → 포스 2대",BOLD,50,(110,100,90),20),("주문지는 각자 포스에서만 나옴",BOLD,50,(110,100,90),0)],'s1.png')
text_card([("그래서 Claude한테",BOLD,60,(110,100,90),30),("\"1번 포스 주문을",BLACK,78,DARK,20),("2번·3번 프린터에서도",BLACK,78,DARK,20),("똑같이 뽑아 줘\"",BLACK,78,RED,60),("코딩은 1도 몰라요",BOLD,50,GRN,0)],'s2.png')
# screenshot card
bg=Image.new('RGB',(W,H),CREAM); d=ImageDraw.Draw(bg)
centered(d,330,"크롬 화면 하나로 완성",font(BLACK,76),DARK)
centered(d,440,"주방 주문지 공유 (예시 화면)",font(BOLD,46),RED)
sc=ImageOps.contain(shot.crop((0,0,1800,1600)),(940,800)); bg.paste(sc,((W-sc.width)//2,540)); bg.save('s3.png')
text_card([("그런데 점심 직전…",BOLD,60,(110,100,90),40),("배민 주문지가",BLACK,90,(179,38,30),20),("안 나와요!",BLACK,90,(179,38,30),60),("고친다고 넣은 기능이",BOLD,52,DARK,16),("QR·그림을 망가뜨림",BOLD,52,DARK,0)],'s4.png')
text_card([("20분 만에 복구",BLACK,90,GRN,40),("깃허브에 남은",BOLD,58,DARK,16),("오전 10시 버전으로",BOLD,58,DARK,16),("되돌렸어요",BOLD,58,DARK,60),("교훈: 장사 시간엔 안 고친다",BLACK,56,RED,0)],'s5.png')
text_card([("여러분 가게도",BOLD,64,DARK,20),("주문지 때문에",BOLD,64,DARK,20),("고생하시나요?",BLACK,80,RED,60),("좋아요·댓글 부탁드려요",BOLD,52,GRN,0)],'s6.png')
end_card("AI 가게 자동화 시리즈","매일 한 편씩 올려요",'s7.png')

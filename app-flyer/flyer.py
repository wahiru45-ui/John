import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import font, BLACK, BOLD, RED
W,H=2480,3508; CR=(250,246,238); BR=(110,60,30)
im=Image.new('RGB',(W,H),CR); d=ImageDraw.Draw(im)
def c(y,t,f,fill):
    w=d.textlength(t,font=f); d.text(((W-w)/2,y),t,font=f,fill=fill)
d.rectangle((0,0,W,620),fill=RED)
logo=Image.open('/home/claude/shorts/logo.png').convert('RGBA'); logo.thumbnail((300,300)); 
d.rounded_rectangle((W/2-170,50,W/2+170,390),40,fill='white'); im.paste(logo,(int(W/2-logo.width/2),int(220-logo.height/2)),logo)
c(420,'맛있는밥집 앱 나왔어요!',font(BLACK,140),'white')
c(680,'구글 플레이스토어에서 "맛있는밥집" 검색',font(BOLD,72),BR)
def box(x0,title,lines,qrf,cap):
    d.rounded_rectangle((x0,850,x0+1100,3000),60,fill='white',outline=(230,220,205),width=6)
    w=d.textlength(title,font=font(BLACK,96)); d.text((x0+550-w/2,920),title,font=font(BLACK,96),fill=RED)
    y=1080
    for t,sz,col in lines:
        w=d.textlength(t,font=font(BOLD,sz)); d.text((x0+550-w/2,y),t,font=font(BOLD,sz),fill=col); y+=sz+34
    q=Image.open(qrf).resize((880,880),Image.NEAREST); im.paste(q,(x0+110,1860))
    w=d.textlength(cap,font=font(BOLD,62)); d.text((x0+550-w/2,2770),cap,font=font(BOLD,62),fill=BR)
box(100,'배달·포장 주문 앱',[('밥·반찬 한 번에 담고',66,(40,40,40)),('많이 담을수록 더 할인',66,(40,40,40)),('앱으로 주문하면',66,(40,40,40)),('2,000원 추가 할인!',84,RED)],'qr_order.png','QR 찍고 앱 받기')
box(1280,'정기 보온도시락 앱',[('회사·현장·학원 단골 도시락',60,(40,40,40)),('평일 아침·점심·저녁 배달',60,(40,40,40)),('달력에서 날짜만 고르세요',60,(40,40,40)),('보온 6,600원 · 발열 7,500원',72,RED)],'qr_dosirak.png','QR 찍고 앱 받기')
d.rectangle((0,3100,W,H),fill=BR)
c(3160,'맛있는밥집 쌍촌본점',font(BLACK,100),'white')
c(3300,'광주 서구 쌍촌동 1325 · 배민 · 쿠팡이츠 · 요기요',font(BOLD,64),(255,222,90))
im.save('앱QR_전단.png'); im.save('앱QR_전단.pdf',resolution=300); im.resize((620,877)).save('fpv.jpg')

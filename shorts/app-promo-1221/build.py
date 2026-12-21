import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
Y=(255,222,90); W='white'
text_card([('맛있는밥집',BOLD,64,Y,30),('앱 나왔어요!',BLACK,110,W,80),('구글 플레이스토어에서',BOLD,56,W,20),('"맛있는밥집" 검색',BLACK,72,Y,0)],'c1.png',bg_src='bg.jpg')
photo_card('o2.png','배달·포장 주문 앱','앱으로 주문하면','2,000원 추가 할인!','c2.png',crop=(0,0,1080,1350))
photo_card('d1.png','정기 보온도시락 앱','날짜만 고르면 끝','평일 아침·점심·저녁 배달','c3.png',crop=(0,0,1080,1350))
# QR card
bg=Image.open('c1.png').convert('RGB'); im=Image.new('RGB',(1080,1920),(250,246,238)); d=ImageDraw.Draw(im)
centered(d,300,'QR 찍고 바로 설치!',font(BLACK,80),RED)
for i,(q,t) in enumerate([('qr_order.png','배달·포장 주문'),('qr_dosirak.png','정기도시락')]):
    x=60+i*500; d.rounded_rectangle((x,430,x+460,1060),30,fill='white',outline=(230,220,205),width=4)
    qq=Image.open(q).resize((420,420),Image.NEAREST); im.paste(qq,(x+20,450))
    w=d.textlength(t,font=font(BLACK,52)); d.text((x+230-w/2,900),t,font=font(BLACK,52),fill=(60,40,20))
    w=d.textlength('앱 받기',font=font(BOLD,44)); d.text((x+230-w/2,975),'앱 받기',font=font(BOLD,44),fill=RED)
centered(d,1110,'화면 멈추고 카메라로 찍어 보세요',font(BOLD,46),(90,70,50))
im.save('c4.png')
end_card('앱으로 더 편하게!','배민 · 쿠팡이츠 · 요기요도 OK','c5.png')
for c in [f'c{i}.png' for i in range(1,6)]:
    im=Image.open(c).convert('RGB'); d=ImageDraw.Draw(im)
    if c=='c5.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 구독 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

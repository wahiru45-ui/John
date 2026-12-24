import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('t1.jpg','크리스마스 이브 새벽','장성으로 단체도시락 배달','터널 지나며 흥얼흥얼~','c1.png',crop=(0,300,1659,1500))
photo_card('t2b.jpg','새벽 4시 48분','도착까지 3.7km!','따뜻한 도시락 거의 다 왔어요','c2.png',crop=(0,900,1659,1700))
text_card([('단체도시락 메뉴',BOLD,62,'white',20),('뭐가 좋아요?',BLACK,86,'white',70),('제육 vs 돈까스',BLACK,80,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c3.png',bg_src='t1.jpg')
end_card('메리 크리스마스!','단체도시락 문의 환영해요','c4.png')
for c in ['c1.png','c2.png','c3.png','c4.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c4.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

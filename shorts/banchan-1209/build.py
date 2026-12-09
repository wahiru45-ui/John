import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('b1.jpg','오늘의 반찬','반찬 8가지 출동!','어묵볶음 · 계란전 · 김치 · 오이소박이','c1.png',crop=(0,250,1659,1500))
text_card([('최애 반찬은?',BLACK,90,'white',70),('어묵볶음 vs 계란전',BOLD,60,(255,222,90),30),('vs 멸치꽈리고추',BOLD,60,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c2.png',bg_src='b1.jpg')
end_card('반찬은 매일 새로','따뜻한 밥 한 끼 드시러 오세요','c3.png')
for c in ['c1.png','c2.png','c3.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c3.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

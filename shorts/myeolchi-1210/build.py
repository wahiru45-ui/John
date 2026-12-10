import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('m1.jpg','반찬 준비 중','멸치 한 마리씩 손질','머리 떼고 똥 빼고, 손으로 직접!','c1.png',crop=(0,500,1659,1800))
photo_card('h1b.jpg','저녁 영업','깨끗한 홀에서 기다려요','따뜻한 밥 한 끼 드시러 오세요','c2.png',crop=(0,500,1659,1800))
text_card([('멸치 최애 메뉴는?',BLACK,86,'white',70),('멸치볶음 vs 멸치육수',BOLD,62,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c3.png',bg_src='m1.jpg')
end_card('손이 많이 가야 맛있어요','오늘도 정성껏 준비했습니다','c4.png')
for c in ['c1.png','c2.png','c3.png','c4.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c4.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

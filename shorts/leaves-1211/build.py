import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('r1b.jpg','금요일 저녁 8시','상무지구 가로수가 휑~','하루 만에 잎이 다 사라졌어요','c1.png',crop=(0,500,1659,1700))
photo_card('r2b.jpg','가지치기 현장','나뭇잎이 산더미!','이제 진짜 겨울인가 봐요','c2.png',crop=(0,100,1659,1300))
text_card([('추운 날 저녁은?',BLACK,88,'white',70),('뜨끈한 국밥 vs 김치찌개',BOLD,60,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c3.png',bg_src='r1b.jpg')
end_card('추운 날엔 따뜻한 밥','배달도 따뜻하게 갑니다','c4.png')
for c in ['c1.png','c2.png','c3.png','c4.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c4.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

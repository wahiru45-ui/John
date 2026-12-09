import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('w1.jpg','수요일 아침 9:39','비 오는 출근길','쌍촌동 → 상무지구, 와이퍼 풀가동',  'c1.png')
text_card([('비 오는 날 점심은?',BLACK,84,'white',70),('뜨끈한 국물 vs 제육볶음',BOLD,56,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c2.png',bg_src='w1.jpg')
end_card('오늘도 따뜻한 밥 지어요','비 와도 배달 갑니다','c3.png')
for c in ['c1.png','c2.png','c3.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c3.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

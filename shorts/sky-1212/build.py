import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('p1b.jpg','토요일 아침','오랜만에 파란 하늘!','상무지구 출근길, 날씨 최고','c1.png',crop=(0,700,1659,1900))
photo_card('p2.jpg','저기 봐요','비행기는 어디론가 슝~','사장님은 오늘도 배달 갑니다','c2.png',crop=(0,200,1659,1400))
text_card([('주말 점심은?',BLACK,90,'white',70),('집밥 백반 vs 든든한 국밥',BOLD,58,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c3.png',bg_src='p2.jpg')
end_card('좋은 주말 보내세요','토요일도 따뜻한 밥 지어요','c4.png')
for c in ['c1.png','c2.png','c3.png','c4.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c4.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

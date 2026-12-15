import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('t1.jpg','배달 가다가 쾅!','타이어에 못이 박혔어요','오늘 수리비 3만원 날아감...','c1.png',crop=(200,700,1659,1800))
text_card([('사장님들 꿀팁!',BLACK,88,'white',60),('타이어 수시로 확인하세요',BOLD,58,(255,222,90),70),('이런 날 힘내는 메뉴는?',BOLD,56,'white',40),('고기 vs 국물',BLACK,72,(255,222,90),40),('댓글로 투표해 주세요!',BOLD,48,'white',0)],'c2.png',bg_src='t1.jpg')
end_card('그래도 배달은 갑니다','오늘도 따뜻한 밥 지어요','c3.png')
for c in ['c1.png','c2.png','c3.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c3.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

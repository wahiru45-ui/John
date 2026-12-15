import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('o1.jpg','12시 반 긴급 출동','타이어집 도착!','배달 가다 못 박혀서 왔어요','c1.png',crop=(0,0,2212,1659))
photo_card('t1.jpg','범인 발견','나사못이 콕!','타이어 옆구리에 박혔어요','c2.png',crop=(200,700,1659,1800))
photo_card('o2.jpg','수리 시작','타이어 분리 중','사장님 손이 빨라요','c3.png',crop=(0,300,1659,1900))
photo_card('o3.jpg','안쪽 작업','구멍 주변 갈아내기','패치 붙일 자리를 다듬어요','c4.png',crop=(0,0,2212,1659))
photo_card('o4.jpg','마무리','안쪽에서 패치 꾹!','수리비 3만원, 다시 달립니다','c5.png',crop=(0,500,1659,1900))
text_card([('사장님들 꿀팁!',BLACK,88,'white',60),('타이어 수시로 확인하세요',BOLD,58,(255,222,90),70),('이런 날 힘내는 메뉴는?',BOLD,56,'white',40),('고기 vs 국물',BLACK,72,(255,222,90),40),('댓글로 투표해 주세요!',BOLD,48,'white',0)],'c6.png',bg_src='o3.jpg')
end_card('수리 끝! 다시 배달 갑니다','오늘도 따뜻한 밥 지어요','c7.png')
for c in [f'c{i}.png' for i in range(1,8)]:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c7.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

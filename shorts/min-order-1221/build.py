import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import text_card, end_card, centered, font, BLACK, BOLD, RED
Y=(255,222,90); W='white'
text_card([('맛있는밥집 공지',BOLD,56,Y,50),('배달 최소주문금액',BLACK,80,W,40),('15,000원',BLACK,90,W,20),('↓',BLACK,70,Y,20),('20,000원',BLACK,110,Y,60),('으로 바꿉니다',BOLD,56,W,0)],'c1.png',bg_src='bg.jpg')
text_card([('왜 올렸냐면요...',BLACK,80,W,70),('15,000원 배달 1건',BOLD,62,Y,30),('직접 계산해 볼게요',BOLD,62,Y,0)],'c2.png',bg_src='bg.jpg')
text_card([('15,000원 주문에서 빠지는 돈',BOLD,52,Y,40),
 ('중개 수수료 7.8%   -1,170원',BOLD,48,W,22),('배달비   -3,400원',BOLD,48,W,22),('결제정산 수수료 3%   -450원',BOLD,48,W,22),
 ('우리가게클릭   -500원',BOLD,48,W,22),('부가세 10%   -1,364원',BOLD,48,W,22),('포장용기   -500원',BOLD,48,W,40),
 ('합계  -7,384원',BLACK,64,Y,0)],'c3.png',bg_src='bg.jpg')
text_card([('남는 돈',BOLD,60,W,30),('7,616원',BLACK,120,Y,60),('여기서 또 빼야 해요',BOLD,52,W,30),('재료비 · 월세',BLACK,66,W,20),('인건비 · 도시가스',BLACK,66,W,40),('= ?',BLACK,110,Y,0)],'c4.png',bg_src='bg.jpg')
text_card([('20,000원이면?',BLACK,80,W,50),('빠지는 돈  -8,378원',BOLD,54,W,30),('남는 돈',BOLD,56,W,20),('11,622원',BLACK,110,Y,50),('그래야 버틸 수 있어요',BOLD,54,W,0)],'c5.png',bg_src='bg.jpg')
text_card([('손님들께 죄송하고',BOLD,62,W,20),('늘 감사합니다',BOLD,62,W,60),('사장님들은 최소주문',BOLD,56,Y,20),('얼마로 하세요?',BOLD,56,Y,40),('댓글로 알려주세요!',BOLD,52,W,0)],'c6.png',bg_src='bg.jpg')
end_card('더 맛있게 보답할게요','배민 · 쿠팡이츠 · 요기요','c7.png')
for c in [f'c{i}.png' for i in range(1,8)]:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c7.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 부탁드려요!',font(BLACK,50),'white')
    im.save(c)

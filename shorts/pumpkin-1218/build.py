import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('p1b.jpg','금요일 밤 8시','나는 배달 가고','호박나이트는 손님 구하러','c1.png',crop=(0,500,1659,1700))
text_card([('금요일 밤 메뉴는?',BLACK,88,'white',70),('국밥 vs 치킨',BLACK,80,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c3.png',bg_src='p2b.jpg')
end_card('다들 바쁘다 바빠!','오늘도 따뜻한 밥 배달 갑니다','c4.png')
for c in ['c1.png','c3.png','c4.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c4.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
        centered(d,1150,'구독자 50명 되면 주방 라이브!',font(BOLD,42),RED)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)
# overlay for video
ov=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(ov)
d.rounded_rectangle((90,250,990,470),40,fill=(0,0,0,150))
centered(d,270,'저기 호박 지나간다!',font(BLACK,78),'white')
centered(d,380,'호박나이트 홍보차 출동 중',font(BOLD,50),(255,222,90))
d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
ov.save('ov.png')

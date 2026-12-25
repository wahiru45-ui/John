import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import photo_card, text_card, end_card, centered, font, BLACK, BOLD, RED
photo_card('n1b.jpg','크리스마스 새벽 5시 39분','오늘도 장성 배달!','도착까지 15.5km','c1.png',crop=(0,800,1659,1650))
photo_card('n2.jpg','새벽 배달길','텅 빈 새벽 도로','따뜻한 도시락 싣고 달려요','c2.png',crop=(0,400,1659,1600))
text_card([('크리스마스 저녁은?',BLACK,84,'white',70),('치킨 vs 집밥',BLACK,86,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c5.png',bg_src='n2.jpg')
end_card('메리 크리스마스!','눈 와도 배달은 계속됩니다','c6.png')
for c in ['c1.png','c2.png','c5.png','c6.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c6.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)
for name,t1,t2 in [('ov3.png','낮엔 비가 주룩주룩','라이더들도 쉬지 않고 달려요'),('ov4.png','오후엔 눈까지!','화이트 크리스마스 배달 중')]:
    ov=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.rounded_rectangle((90,250,990,470),40,fill=(0,0,0,150))
    centered(d,270,t1,font(BLACK,78),'white'); centered(d,380,t2,font(BOLD,50),(255,222,90))
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    ov.save(name)

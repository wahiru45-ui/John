import sys; sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import text_card, end_card, centered, font, BLACK, BOLD, RED
text_card([('이렇게 추운 날 점심은?',BLACK,76,'white',70),('뜨끈한 국밥 vs 김치찌개',BLACK,64,(255,222,90),60),('댓글로 투표해 주세요!',BOLD,52,'white',0)],'c2.png',bg_src='still.jpg')
end_card('눈 와도 배달 갑니다!','따뜻한 밥 지어 놓을게요','c3.png')
for c in ['c2.png','c3.png']:
    im=Image.open(c); d=ImageDraw.Draw(im)
    if c=='c3.png':
        bg=im.getpixel((40,1180)); d.rectangle((60,1140,1020,1222),fill=bg)
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
    im.save(c)
ov=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(ov)
d.rounded_rectangle((90,250,990,470),40,fill=(0,0,0,150))
centered(d,270,'장성에 폭설이 왔어요!',font(BLACK,76),'white'); centered(d,380,'그래도 배달은 갑니다',font(BOLD,52),(255,222,90))
d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 댓글 투표 부탁드려요!',font(BLACK,50),'white')
ov.save('ov.png')

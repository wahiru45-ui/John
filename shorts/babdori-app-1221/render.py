import sys, math, subprocess
sys.path.insert(0,'/home/claude/shorts')
from PIL import Image, ImageDraw
from make_cards_safe import font, BLACK, BOLD, RED, centered
from sprite import char
FPS=30; W,H=1080,1920
CR=(252,245,232); BR=(110,60,30); Y=(255,200,40)
cache={}
def C(m,a,b,w,size):
    k=(round(m,1),round(a,1),b,round(w,1),size)
    if k not in cache: cache[k]=char(k[0],k[1],k[2],k[3],size=size)
    return cache[k]
base=Image.new('RGB',(W,H),CR); bd=ImageDraw.Draw(base)
for i in range(0,W+H,90): bd.line((i,0,i-H,H),fill=(248,238,222),width=30)
def cta(d):
    d.rounded_rectangle((170,1225,910,1310),42,fill=RED); centered(d,1238,'좋아요 · 구독 부탁드려요!',font(BLACK,50),'white')
def bubble(d,lines,y0=250):
    hs=sum(s+18 for _,s,_ in lines)+50
    d.rounded_rectangle((70,y0,1010,y0+hs),48,fill='white',outline=(230,215,195),width=5)
    d.polygon([(500,y0+hs-3),(580,y0+hs-3),(540,y0+hs+45)],fill='white')
    y=y0+28
    for t,s,col in lines: centered(d,y,t,font(BLACK if s>=64 else BOLD,s),col); y+=s+18
def place(im,sp,cx,cy):
    im.paste(sp,(int(cx-sp.width/2),int(cy-sp.height/2)),sp)
qr=Image.open('qr_order.png').resize((500,500),Image.NEAREST)
SC=[  # (start,end,kind)
 (0,4,'hi'),(4,9,'eat'),(9,11.5,'q'),(11.5,15,'a'),(15,22,'list'),(22,26,'review'),(26,33,'qr')]
T=33.0
def frame(t):
    im=base.copy(); d=ImageDraw.Draw(im)
    kind=[k for s,e,k in SC if s<=t<e][0]
    bob=12*math.sin(t*2*math.pi*1.2); blink=(t%3.2)<0.12
    if kind=='hi':
        bubble(d,[('안녕하세요!',72,BR),('맛있는밥집 밥돌이예요',58,RED)])
        w=0.5+0.5*math.sin(t*2*math.pi*1.5)
        place(im,C(0,0,blink,w,620),540,860+bob)
    elif kind in('eat','review'):
        ph=(t*1.4)%1; arm=max(0,math.sin(ph*math.pi)); mouth=1 if 0.35<ph<0.6 else 0
        if kind=='eat': bubble(d,[('냠냠~ 맛있다!',72,BR),('매일 다른 반찬, 집밥 같은 한 끼',46,(90,70,50))])
        else: bubble(d,[('리뷰 쓰면',60,BR),('적립금 500원 팍팍!',76,RED),('맛있게 먹고 리뷰도 넉넉하게~',44,(90,70,50))])
        place(im,C(mouth,arm,blink and mouth==0,0,620),540,880+bob*0.5)
    elif kind=='q':
        bubble(d,[('배민 · 쿠팡이츠 · 요기요',56,BR),('2만원 미만 주문은?',76,RED)])
        place(im,C(0,0.2,False,0.2,620),540,880+bob)
        if int(t*2)%2==0: d.text((800,600),'?',font=font(BLACK,150),fill=RED)
    elif kind=='a':
        bubble(d,[('맛있는밥집 앱으로 시키면',56,BR),('손님이 이득!',86,RED),('2만원 미만도 OK · 13,000원부터',46,(90,70,50))])
        w=0.5+0.5*math.sin(t*2*math.pi*2)
        place(im,C(1 if (t*3)%1<0.5 else 0,0,False,w,600),540,900+bob)
    elif kind=='list':
        d.rounded_rectangle((60,200,1020,800),44,fill='white',outline=(230,215,195),width=5)
        centered(d,225,'배달앱보다 더 싸요!',font(BLACK,76),RED)
        items=[('앱 주문','2,000원 추가 할인'),('많이 담으면','최대 7,000원 할인'),('서비스 메뉴','1개 무료'),('도장 모으면','3,000원 할인')]
        for i,(a,b) in enumerate(items):
            if t-15 < 0.6+i*0.9: continue
            y=350+i*105; d.ellipse((110,y+12,150,y+52),fill=RED); d.text((122,y+8),'✓',font=font(BLACK,36),fill='white')
            d.text((175,y),a,font=font(BOLD,52),fill=(80,60,40)); w_=d.textlength(b,font=font(BLACK,54)); d.text((970-w_,y),b,font=font(BLACK,54),fill=RED)
        ph=(t*1.4)%1; arm=max(0,math.sin(ph*math.pi)); mouth=1 if 0.35<ph<0.6 else 0
        place(im,C(mouth,arm,False,0,440),540,1010+bob*0.4)
    elif kind=='qr':
        centered(d,230,'QR 찍고 앱 받기!',font(BLACK,84),RED)
        d.rounded_rectangle((260,360,820,920),30,fill='white',outline=(230,215,195),width=5); im.paste(qr,(290,390))
        centered(d,940,'배달·포장 주문 앱 (안드로이드)',font(BOLD,46),BR)
        centered(d,1010,'앱으로 시키면 손님이 이득!',font(BLACK,56),RED)
        sp=C(0,0,blink,0.5+0.5*math.sin(t*6),230); place(im,sp,960,1060+bob*0.4)
    cta(d)
    return im
p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','anim.mp4'],stdin=subprocess.PIPE)
N=int(T*FPS)
for i in range(N):
    t=i/FPS; f=frame(t); p.stdin.write(f.tobytes())
    if i in (60,200,300,400,600,700,900): f.resize((270,480)).save(f'pv{i}.jpg')
p.stdin.close(); p.wait(); print(N, len(cache))

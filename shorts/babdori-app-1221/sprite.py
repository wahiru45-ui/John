import math
from PIL import Image, ImageDraw
S=2; BW=600
RED=(200,52,40); BROWN=(150,85,40); CREAM=(255,250,240)
def char(mouth=0, arm=0.0, blink=False, wave=0.0, spoon=True, size=600):
    W=BW*S; im=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(im)
    s=lambda v:int(v*S)
    # shadow
    d.ellipse((s(140),s(540),s(460),s(585)),fill=(0,0,0,40))
    # bowl body
    d.chord((s(110),s(250),s(490),s(560)),0,180,fill=BROWN,outline=(90,50,20),width=s(6))
    d.rectangle((s(120),s(400),s(480),s(430)),fill=RED)
    d.rounded_rectangle((s(220),s(540),s(380),s(570)),s(10),fill=(110,60,25))
    # rice head (bumpy)
    for cx,cy,r in [(300,250,150),(190,320,85),(410,320,85),(240,180,80),(360,180,80),(300,140,70),(170,380,60),(430,380,60)]:
        d.ellipse((s(cx-r),s(cy-r),s(cx+r),s(cy+r)),fill=(255,255,255),outline=(225,215,200),width=s(4))
    d.rectangle((s(150),s(330),s(450),s(405)),fill=(255,255,255))
    # grains
    for gx,gy in [(220,170),(330,120),(390,210),(260,240),(170,300),(420,290)]:
        d.ellipse((s(gx),s(gy),s(gx+22),s(gy+12)),outline=(230,222,205),width=s(3))
    # eyes
    if blink:
        for ex in (240,360): d.arc((s(ex-24),s(255),s(ex+24),s(290)),200,340,fill=(40,30,30),width=s(7))
    else:
        for ex in (240,360):
            d.ellipse((s(ex-20),s(248),s(ex+20),s(292)),fill=(40,30,30)); d.ellipse((s(ex-8),s(256),s(ex+4),s(268)),fill='white')
    # cheeks
    for cx in (195,405): d.ellipse((s(cx-28),s(300),s(cx+28),s(328)),fill=(255,160,160))
    # mouth
    if mouth>0:
        h=10+30*mouth; d.ellipse((s(270),s(305),s(330),s(305+h)),fill=(170,40,40)); d.ellipse((s(285),s(305+h*0.55),s(315),s(305+h)),fill=(240,110,110))
    else:
        d.arc((s(272),s(290),s(328),s(330)),20,160,fill=(120,40,40),width=s(7))
    # left arm (waving or resting)
    la=-0.6-wave*math.sin(0)  # base
    ang=math.radians(-170 + 60*wave)
    x0,y0=150,430; x1=x0+90*math.cos(ang); y1=y0+90*math.sin(ang)
    d.line((s(x0),s(y0),s(x1),s(y1)),fill=(255,255,255),width=s(34)); d.ellipse((s(x1-24),s(y1-24),s(x1+24),s(y1+24)),fill='white',outline=(225,215,200),width=s(3))
    # right arm with spoon: arm=0 down at bowl, arm=1 at mouth
    a=math.radians(-20 - 120*arm)
    x0,y0=450,430; x1=x0+95*math.cos(a); y1=y0+95*math.sin(a)
    d.line((s(x0),s(y0),s(x1),s(y1)),fill=(255,255,255),width=s(34))
    if spoon:
        # spoon from hand toward mouth direction
        tx,ty=(300,320) if arm>0.6 else (x1+60,y1-90)
        if arm>0.6: tx,ty = 300+ (1-arm)*200, 330
        d.line((s(x1),s(y1),s(tx),s(ty)),fill=(170,170,175),width=s(10))
        d.ellipse((s(tx-26),s(ty-16),s(tx+26),s(ty+16)),fill=(200,200,205),outline=(150,150,155),width=s(3))
        d.ellipse((s(tx-16),s(ty-12),s(tx+16),s(ty+6)),fill=(255,255,255))
    d.ellipse((s(x1-24),s(y1-24),s(x1+24),s(y1+24)),fill='white',outline=(225,215,200),width=s(3))
    return im.resize((size,size),Image.LANCZOS)
if __name__=='__main__':
    row=Image.new('RGBA',(1800,600),(250,240,225,255))
    for i,(m,a,b,w) in enumerate([(0,0,False,0),(1,1,False,0),(0,0.3,True,1)]): c=char(m,a,b,w); row.alpha_composite(c,(i*600,0))
    row.convert('RGB').save('sp.jpg')

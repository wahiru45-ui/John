import cv2,json,sys,subprocess,os,math,numpy as np,OpenEXR
cv2.setNumThreads(1)
W,H=1080,1920;kw,kh=810,1440;hw,hh=405,720;M=json.load(open('/tmp/p/meta.json'));AX=60
SH={'rice':((-2.5,-5.0,2.5),(-1.12,-1.05,1.15),(-1.5,-5.2,2.9),(-1.10,-1.05,1.12)),'fish':((-1.9,-4.6,3.7),(-.30,.40,.62),(.5,-4.8,3.7),(.25,.40,.62)),'soup':((2.6,-4.6,3.2),(1.10,-.95,1.05),(1.7,-4.9,3.5),(1.12,-.95,1.02)),'table':((-.8,-6.6,9.6),(.12,.45,.55),(.3,-7.4,10.8),(.12,.55,.75)),'app':((AX-.75,-9.9,3.7),(AX+.12,.2,3.02),(AX+.45,-9.6,3.6),(AX+.12,.2,2.98))}
ORD=['rice','fish','soup','table','app','end'];ST=[0,3.7,7.3,10.9,15.5,20.9];DUR=27.6;XF=.45
def camat(n,u):
    a,b,c,d=[np.array(q,float) for q in SH[n]];u=u*.7+.3*(u*u*(3-2*u));p=a+(c-a)*u;t=b+(d-b)*u;f=t-p;f/=np.linalg.norm(f);r=np.cross(f,(0,0,1));r/=np.linalg.norm(r);up=np.cross(r,f);return p,np.stack([r,up,-f],1)
K={}
def key(n,k):
    if (n,k) not in K:
        if len(K)>5:K.pop(next(iter(K)))
        im=cv2.imread(f'/tmp/p/k_{n}_{k}.png')
        with OpenEXR.File(f'/tmp/p/k_{n}_{k}.exr') as e:
            z=np.array(e.parts[1].channels['ViewLayer.Depth.Z'].pixels,'f4')
        z=np.clip(z,.1,40);z=cv2.resize(cv2.erode(z,np.ones((2,2))),(hw,hh),interpolation=cv2.INTER_NEAREST);z=cv2.erode(z,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)));R=np.array(M[f'{n}_{k}'],float);K[n,k]=(im,z,R[:3,3],R[:3,:3])
    return K[n,k]
gx,gy=np.meshgrid(np.arange(hw)+.5,np.arange(hh)+.5)
def unproj(z,p,R,f):return p+np.stack([(gx-hw/2)/f*z,-(gy-hh/2)/f*z,-z],-1).reshape(-1,3)@R.T
def proj(X,p,R,f):
    c=(X-p)@R;z=-c[:,2];return hw/2+c[:,0]/z*f,hh/2-c[:,1]/z*f,z
def view(n,u):
    u=min(max(u,0),1);s=u*4;k=min(int(s),3);t=s-k;f=M[n+'_lens']/36*hh;p,R=camat(n,u);A=[key(n,k),key(n,k+1)]
    if t<1e-3:return cv2.resize(A[0][0],(W,H),interpolation=cv2.INTER_CUBIC)
    D=np.full(hw*hh,1e9)
    for a in A:
        x,y,z=proj(unproj(a[1],a[2],a[3],f),p,R,f);xi,yi=np.floor(x).astype(int),np.floor(y).astype(int);ok=(xi>=0)&(xi<hw)&(yi>=0)&(yi<hh);np.minimum.at(D,yi[ok]*hw+xi[ok],z[ok])
    D=D.reshape(hh,hw).astype('f4');bad=(D>1e8)
    for _ in range(12):
        if not bad.any():break
        E=np.where(bad,0,D).astype('f4');E=cv2.dilate(E,np.ones((3,3)));D=np.where(bad&(E>0),E,D);bad=D>1e8
    D=np.where(bad,20,D).astype('f4');D=cv2.medianBlur(D,5);D=cv2.bilateralFilter(D,7,.15,3);X=unproj(D,p,R,f);o=0;ws=0
    for a,w in zip(A,(1-t,t)):
        x,y,z=proj(X,a[2],a[3],f);x=x.reshape(hh,hw).astype('f4');y=y.reshape(hh,hw).astype('f4');zk=cv2.remap(a[1],x-.5,y-.5,cv2.INTER_NEAREST,borderMode=cv2.BORDER_REPLICATE)
        c=np.clip(1.6-np.abs(zk-z.reshape(hh,hw))/(.05*D),.004,1)*np.clip(np.minimum(np.minimum(x,hw-x),np.minimum(y,hh-y)+20)/45,.02,1);c=cv2.erode(c.astype('f4'),np.ones((5,5)));far=np.where(zk<.8*D,1e-6,1e-3);c=cv2.GaussianBlur(((c**2+far)*(w+.02)).astype('f4'),(0,0),1.6)
        mx=cv2.resize(x*2-.5,(W,H));my=cv2.resize(y*2-.5,(W,H));c=cv2.resize(c,(W,H))[...,None];o=o+cv2.remap(a[0],mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype('f4')*c;ws=ws+c
    return np.clip(o/ws,0,255).astype('u1')
# 김
rn=np.random.default_rng(1);NZ=0
for i,s in enumerate((5,10,20,40)):
    q=rn.random((s*2,s)).astype('f4');q=np.pad(q,((2,2),(2,2)),'wrap');q=cv2.resize(q,(int(512*(s+4)/s),int(1024*(s*2+4)/(s*2))),interpolation=cv2.INTER_CUBIC);o=int(2*512/s);NZ=NZ+q[o:o+1024,o:o+512]/1.7**i
NZ=(NZ-NZ.min())/(NZ.max()-NZ.min())
def steam(im,cx,cy,w,h,t,a):
    x0=int(cx-w);sw,shh=int(2*w)//3,int(h)//3;yy,xx=np.mgrid[0:shh,0:sw].astype('f4');v=1-yy/shh;u=xx/sw*2-1
    mx=(xx*.55+26*np.sin(v*5-t*1.1)*v+12*t)%511;my=(yy*.62+t*75)%1023
    n=cv2.remap(NZ,mx.astype('f4'),my.astype('f4'),cv2.INTER_LINEAR);m2=cv2.remap(NZ,((mx*1.7+90)%511).astype('f4'),((my*1.3+t*40)%1023).astype('f4'),cv2.INTER_LINEAR)
    wd=.52+.42*v;s=np.exp(-((u-.18*np.sin(v*3.2+t*.8)*v)/wd)**2*1.6)*np.clip(v*3.2,0,1)*np.clip((1-v)*1.5,0,1)**1.2*np.clip((n*.62+m2*.5-.36)*2.4,0,1)*a*.62
    s=cv2.GaussianBlur(cv2.resize(s.astype('f4'),(int(2*w),int(h))),(0,0),4);y1=int(cy);y0=y1-int(h);X0,X1=max(0,x0),min(W,x0+int(2*w));Y0=max(0,y0);
    s=s[Y0-y0:y1-y0,X0-x0:X1-x0][...,None];r=im[Y0:y1,X0:X1].astype('f4');s=s[:r.shape[0],:r.shape[1]];im[Y0:y1,X0:X1]=np.clip(r+(np.array([215,228,240],'f4')-r)*s,0,255).astype('u1')
def pt(n,u,X):
    p,R=camat(n,u);f=M[n+'_lens']/36*H;c=(np.array(X)-p)@R;return W/2-c[0]/c[2]*f,H/2+c[1]/c[2]*f
TX={n:cv2.imread(f'/tmp/p/tx_{n}.png',-1) for n in ORD}
def text(im,n,a,dy=0,wipe=None):
    if a<=.003:return
    t=TX[n];ys=np.where(t[...,3].max(1)>0)[0];y0,y1=ys[0],ys[-1]+1;q=t[y0:y1].astype('f4');al=q[...,3:]/255*a
    if wipe is not None:al=al*np.clip((wipe*1500-np.arange(W,dtype='f4'))/260,0,1)[None,:,None]
    d=int(round(dy));r=im[y0+d:y1+d].astype('f4');im[y0+d:y1+d]=(r*(1-al)+q[...,:3]*al).astype('u1')
VG=1-.42*np.clip((np.hypot((np.mgrid[0:H,0:W][1]-W/2)/W*1.15,(np.mgrid[0:H,0:W][0]-H*.55)/H*1.1))**2*1.9,0,1)
TOP=1-.42*np.clip(1-(np.arange(H)-120)/640,0,1)**1.0;VG=(VG*TOP[:,None])[...,None].astype('f4')
GR=[rn.normal(0,2.0,(H,W,1)).astype('f4') for _ in range(4)]
ss=lambda x:(lambda q:q*q*(3-2*q))(min(max(x,0),1))
EB=[None]
def shot(i,t):
    n=ORD[i];d=(ST+[DUR])[i+1]-ST[i]+XF;l=t-ST[i];u=l/d
    if n=='end':
        if EB[0] is None:EB[0]=cv2.resize(cv2.GaussianBlur(cv2.resize(cv2.imread('/tmp/p/k_table_4.png'),(270,480),interpolation=cv2.INTER_AREA),(0,0),7),(W,H),interpolation=cv2.INTER_CUBIC)
        z=1.12-.05*u;im=cv2.warpAffine(EB[0],np.float32([[z,0,W/2*(1-z)],[0,z,H/2*(1-z)]]),(W,H),borderMode=cv2.BORDER_REFLECT);im=(im*VG*.62).astype('u1');text(im,n,ss((l-.35)/.8),18*(1-ss((l-.35)/.9)));return im
    im=view(n,u).copy()
    f=im.astype('f4');s=cv2.resize(im,(270,480),interpolation=cv2.INTER_AREA).astype('f4');s=cv2.GaussianBlur(np.clip(s-165,0,90)*1.3,(0,0),9);f=(f+cv2.resize(s,(W,H))*.55)*(VG if n!='app' else VG*.6+.4);im=np.clip(f,0,255).astype('u1')
    if n=='rice':steam(im,*pt(n,u,(-1.12,-1.0,.95)),330,820,t,.95)
    if n=='fish':steam(im,*pt(n,u,(-.1,.42,.35)),400,560,t,.6)
    if n=='soup':steam(im,*pt(n,u,(1.12,-1.0,.72)),400,900,t,1)
    if n=='table':
        steam(im,*pt(n,u,(1.12,-1.0,.72)),150,360,t,.9);steam(im,*pt(n,u,(-1.12,-1.0,.95)),125,300,t+3,.75)
    text(im,n,ss((l-.45)/.7),0,ss((l-.45)/1.1)*1.18);return im
def frame(t):
    i=max(j for j in range(6) if ST[j]<=t);im=shot(i,t)
    if i and t<ST[i]+XF:a=ss((t-ST[i])/XF);im=cv2.addWeighted(im,a,shot(i-1,t),1-a,0)
    f=im.astype('f4')+GR[int(t*30)%4]
    f*=ss((t+.35)/.6)*(1 if t<DUR-.5 else ss((DUR-t)/.5*1.0+.0));return np.clip(f,0,255).astype('u1')
if __name__=='__main__':
    if sys.argv[1]=='s':
        for a in sys.argv[2:]:cv2.imwrite(f'/tmp/p/s_{a}.jpg',frame(float(a)))
    else:
        a,b,o=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];q=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r 30 -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -crf 17 -preset veryfast {o}.tmp.mp4',shell=True,stdin=subprocess.PIPE)
        for i in range(a,b):q.stdin.write(frame(i/30).tobytes())
        q.stdin.close()
        if q.wait()==0:os.rename(o+'.tmp.mp4',o+'.mp4')

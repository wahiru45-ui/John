import cv2, subprocess
def interp(K,i):
    ks=sorted(K)
    if i<ks[0] or i>ks[-1]: return None
    for a,b in zip(ks,ks[1:]):
        if a<=i<=b:
            t=(i-a)/(b-a) if b>a else 0; return tuple(int(K[a][j]+(K[b][j]-K[a][j])*t) for j in range(4))
P={0:(0,1290,110,1420),15:(0,1290,110,1400),30:(15,1290,110,1350),60:(80,1190,175,1255),90:(165,1118,255,1178),120:(395,1078,485,1140),150:(645,1068,735,1128),174:(690,1072,780,1134)}
suv1={45:(300,1075,440,1110),75:(450,1070,560,1105)}
suv2={80:(830,1000,960,1045),100:(900,1000,1000,1045)}
cap=cv2.VideoCapture('mid.mp4')
p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','blurred.mp4'],stdin=subprocess.PIPE)
i=0
while True:
    ok,f=cap.read()
    if not ok: break
    for K in (P,suv1,suv2):
        b=interp(K,i)
        if b:
            x0,y0,x1,y1=max(0,b[0]),max(0,b[1]),min(1080,b[2]),min(1920,b[3])
            f[y0:y1,x0:x1]=cv2.GaussianBlur(f[y0:y1,x0:x1],(0,0),14)
    p.stdin.write(f.tobytes()); i+=1
p.stdin.close(); p.wait()

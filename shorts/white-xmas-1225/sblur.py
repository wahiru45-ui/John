import cv2, subprocess
def interp(K,i):
    ks=sorted(K)
    if i<ks[0] or i>ks[-1]: return None
    for a,b in zip(ks,ks[1:]):
        if a<=i<=b:
            t=(i-a)/(b-a) if b>a else 0; return tuple(int(K[a][j]+(K[b][j]-K[a][j])*t) for j in range(4))
P={26:(1000,1130,1080,1205),33:(1005,1130,1080,1205),49:(885,1130,1075,1200),66:(755,1130,930,1200),83:(635,1125,810,1200),99:(515,1110,695,1200),116:(395,1100,590,1200),124:(330,1095,560,1190),133:(250,1090,530,1180)}
suv1={}
suv2={}
cap=cv2.VideoCapture('smid.mp4')
p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','sblurred.mp4'],stdin=subprocess.PIPE)
i=0
while True:
    ok,f=cap.read()
    if not ok: break
    for K in (P,):
        b=interp(K,i)
        if b:
            x0,y0,x1,y1=max(0,b[0]),max(0,b[1]),min(1080,b[2]),min(1920,b[3])
            f[y0:y1,x0:x1]=cv2.GaussianBlur(f[y0:y1,x0:x1],(0,0),14)
    p.stdin.write(f.tobytes()); i+=1
p.stdin.close(); p.wait()

import cv2, subprocess
from collections import defaultdict
T={'lead':{0:(555,850,90,22),66:(560,875,110,25),132:(562,915,160,30),264:(545,905,195,45),397:(545,900,185,48),463:(545,885,155,40),529:(545,845,103,25),595:(548,835,82,25),661:(555,845,90,25),728:(545,880,145,35)}}
boxes=defaultdict(list)
for k in T.values():
    ks=sorted(k)
    for a,b in zip(ks,ks[1:]):
        for n in range(a,b+1):
            t=(n-a)/(b-a); boxes[n].append(tuple(int(k[a][i]*(1-t)+k[b][i]*t) for i in range(4)))
cap=cv2.VideoCapture('mid.mp4')
enc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','blurred.mp4'],stdin=subprocess.PIPE)
n=0
while True:
    ok,f=cap.read()
    if not ok: break
    for (x,y,w,h) in boxes[n]:
        px,py=int(w*.4)+16,int(h*.7)+14
        x0,y0,x1,y1=max(0,x-px),max(0,y-py),min(1080,x+w+px),min(1920,y+h+py)
        if x1>x0: f[y0:y1,x0:x1]=cv2.GaussianBlur(f[y0:y1,x0:x1],(0,0),14)
    enc.stdin.write(f.tobytes()); n+=1
enc.stdin.close(); enc.wait(); print(n)

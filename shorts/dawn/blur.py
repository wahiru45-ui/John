import cv2, subprocess
from collections import defaultdict
T={
 'kia':{0:(525,1022,190,48),60:(530,1003,150,38),120:(540,966,118,32),180:(545,916,68,20),240:(550,874,48,16),300:(548,852,40,14),400:(560,838,36,12),450:(640,832,36,12),500:(660,828,32,11)},
 'truck':{0:(1020,950,60,20),60:(1022,903,60,20),120:(998,886,50,18),180:(962,875,48,16),240:(958,868,50,16),300:(975,862,50,16),400:(1030,895,50,18),430:(1060,900,30,18)},
 'left':{0:(270,890,70,20),60:(135,876,50,16),120:(90,860,40,14),180:(20,850,40,14),240:(258,862,40,14),270:(90,880,60,18),300:(0,885,50,18)},
}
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

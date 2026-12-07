import cv2, subprocess
from collections import defaultdict
cap=cv2.VideoCapture('mid.mp4'); F=[]
while True:
    ok,f=cap.read()
    if not ok: break
    F.append(f)
boxes=defaultdict(list)
K={0:(676,1043,48,12),45:(590,1048,50,16),90:(560,1086,60,16),135:(516,1116,104,24),180:(490,1156,140,30),225:(470,1194,170,36),270:(450,1226,190,44),315:(430,1253,218,47),354:(430,1253,218,47),405:(430,1268,210,48),450:(430,1272,210,46),487:(430,1272,210,46)}
ks=sorted(K)
for a,b in zip(ks,ks[1:]):
    for n in range(a,b+1):
        t=(n-a)/(b-a); boxes[n].append(tuple(int(K[a][i]*(1-t)+K[b][i]*t) for i in range(4)))
for start,box in []:
    for step in (1,-1):
        t=cv2.TrackerCSRT_create(); t.init(F[start],box); boxes[start].append(box)
        i=start+step
        while 0<=i<len(F):
            ok,b=t.update(F[i])
            if not ok: break
            boxes[i].append(tuple(int(v) for v in b)); i+=step
enc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','blurred.mp4'],stdin=subprocess.PIPE)
for n,f in enumerate(F):
    f[895:1060]=cv2.GaussianBlur(f[895:1060],(0,0),16)
    for (x,y,w,h) in boxes[n]:
        px,py=int(w*.25)+12,int(h*.5)+10
        x0,y0,x1,y1=max(0,x-px),max(0,y-py),min(1080,x+w+px),min(1920,y+h+py)
        if x1>x0 and y1>y0: f[y0:y1,x0:x1]=cv2.GaussianBlur(f[y0:y1,x0:x1],(0,0),16)
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait(); print(len(F))

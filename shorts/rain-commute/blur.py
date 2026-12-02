import cv2, subprocess
from collections import defaultdict
T={
 'red':{220:(340,872,40,12),240:(345,875,40,12),270:(355,885,35,12),300:(368,880,35,12),330:(385,888,38,13),360:(385,882,45,15),390:(355,890,42,15),420:(272,905,55,17),440:(100,935,100,22),455:(10,950,110,26),470:(0,955,70,26)},
 'white':{455:(60,895,90,24),470:(30,898,100,25),480:(10,898,100,25),500:(15,930,100,28),510:(25,945,95,30),540:(110,895,70,25),560:(60,880,70,25),575:(0,870,60,25)},
 'silver':{440:(320,880,50,15),455:(260,888,60,17),465:(190,892,68,18),480:(220,885,75,22),495:(190,915,75,22),505:(120,930,90,26)},
 'truck':{555:(140,893,50,15),570:(100,898,60,17),585:(72,898,70,20),595:(30,900,70,20)},
 'scoot':{525:(390,930,28,14),540:(370,935,30,15),570:(300,928,35,16),600:(258,935,45,20),631:(260,935,45,22)},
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

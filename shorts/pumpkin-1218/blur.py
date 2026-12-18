import cv2, json, subprocess, numpy as np
P=json.load(open('pan.json')); dx=P['dx']; dy=P['dy']; R=120
pan=[(300,745,435,800),(235,812,425,858),(0,830,95,890),(405,955,465,990),(-330,840,-120,1110)]
def interp(K,i):
    ks=sorted(K)
    if i<ks[0] or i>ks[-1]: return None
    for a,b in zip(ks,ks[1:]):
        if a<=i<=b:
            t=(i-a)/(b-a) if b>a else 0; return tuple(int(K[a][j]+(K[b][j]-K[a][j])*t) for j in range(4))
car={96:(995,995,1080,1050),110:(860,1010,965,1060),120:(670,1018,790,1065),130:(420,1035,580,1085),138:(280,1035,460,1095)}
suv={158:(1010,985,1080,1045),175:(940,990,1080,1050),185:(860,1000,1015,1060),195:(750,1005,905,1070),206:(600,1010,790,1080)}
cap=cv2.VideoCapture('mid.mp4')
p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','blurred.mp4'],stdin=subprocess.PIPE)
i=0
while True:
    ok,f=cap.read()
    if not ok: break
    bs=[]
    ox=dx[i]-dx[R]; oy=dy[i]-dy[R]
    for b in pan: bs.append((b[0]+ox,b[1]+oy,b[2]+ox,b[3]+oy))
    if i<=100: bs.append((0,830,150,1115))
    if i>=90: bs+= [(0,870,270,1065),(735,880,840,1065)]
    for K in (car,suv):
        b=interp(K,i)
        if b: bs.append(b)
    for x0,y0,x1,y1 in bs:
        x0=int(max(0,x0)); y0=int(max(0,y0)); x1=int(min(1080,x1)); y1=int(min(1920,y1))
        if x1-x0>4 and y1-y0>4: f[y0:y1,x0:x1]=cv2.GaussianBlur(f[y0:y1,x0:x1],(0,0),14)
    p.stdin.write(f.tobytes()); i+=1
p.stdin.close(); p.wait(); print(i)

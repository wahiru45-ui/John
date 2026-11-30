import cv2, subprocess, numpy as np
from collections import defaultdict
from detect2 import find_plates
TRACKS = {
 'tucson': {195:(250,882,120,30),210:(378,880,112,28),225:(500,874,100,25),240:(602,869,86,22),270:(668,869,76,20),300:(644,870,72,20),330:(592,868,78,20),360:(543,871,84,22),390:(528,871,92,24),420:(515,876,105,26),436:(512,878,110,28)},
 'darksuv': {150:(700,878,36,11),180:(705,880,40,12),210:(908,893,52,14),225:(1000,895,55,15),235:(1060,895,40,15)},
 'sorento': {255:(560,812,36,10),270:(545,815,40,11),300:(478,843,40,11),330:(380,845,42,12),360:(278,842,50,14),390:(195,843,60,16),420:(100,843,75,18),436:(55,843,80,20)},
 'lexus':   {290:(880,858,42,12),300:(900,862,45,12),330:(912,875,55,15),360:(987,887,75,20),375:(1060,890,60,20)},
 'darktuc': {370:(840,855,38,13),390:(873,857,40,14),420:(937,866,70,18),436:(965,868,75,19)},
}
boxes = defaultdict(list)
for keys in TRACKS.values():
    ks = sorted(keys)
    for a, b in zip(ks, ks[1:]):
        for n in range(a, b + 1):
            t = (n - a) / (b - a)
            boxes[n].append(tuple(int(keys[a][i] * (1 - t) + keys[b][i] * t) for i in range(4)))
cap = cv2.VideoCapture('mid.mp4'); N = int(cap.get(7))
frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
SEEDS=[(0,(333,803,44,16),0,90),(60,(355,855,44,16),40,70),(120,(335,866,44,16),40,70),(180,(448,838,48,16),40,40),
(60,(765,895,50,16),60,60),(120,(538,866,42,15),60,40),(120,(643,851,42,15),60,60),(255,(1025,873,55,15),40,30),(285,(893,860,48,14),40,20)]
for start,box,back,fwd in SEEDS:
    for step,lim in ((1,fwd),(-1,back)):
        t=cv2.TrackerCSRT_create(); t.init(frames[start],box); boxes[start].append(box)
        for k in range(1,lim+1):
            i=start+step*k
            if not 0<=i<len(frames): break
            ok,nb=t.update(frames[i])
            if not ok: break
            nb=tuple(int(v) for v in nb)
            if nb[0]+nb[2]>1075 or nb[0]<0: break
            boxes[i].append(nb)
enc = subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','blurred.mp4'], stdin=subprocess.PIPE)
H, W = 1920, 1080
for n, f in enumerate(frames):
    for (x, y, w, h) in boxes[n]:
        px, py = int(w * 0.5) + 14, int(h * 0.8) + 12
        x0, y0, x1, y1 = max(0, x - px), max(0, y - py), min(W, x + w + px), min(H, y + h + py)
        if x1 > x0 and y1 > y0: f[y0:y1, x0:x1] = cv2.GaussianBlur(f[y0:y1, x0:x1], (0, 0), 14)
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait(); print('ok', len(frames))

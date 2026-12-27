import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve,butter,sosfilt
SR=44100;D=27.6;N=int((D+4)*SR);L=np.zeros(N);R=L.copy();rg=np.random.default_rng(2);wetL=L.copy();wetR=L.copy()
f=lambda n:440*2**((n-69)/12);T=lambda d:np.arange(int(d*SR))/SR
def add(s,t,v,p=0,wet=.4):
    i=int(t*SR);s=s[:N-i]
    for d,w,g in((L,wetL,1-max(0,p)),(R,wetR,1+min(0,p))):d[i:i+len(s)]+=s*v*g;w[i:i+len(s)]+=s*v*g*wet
def piano(n,d=4,b=1):
    t=T(d);w=f(n);o=0
    for k in range(1,9):o=o+np.sin(2*np.pi*w*k*math_i(k)*t+k)*np.exp(-t*(1.0+.55*k)*(w/300)**.35)/k**(1.9/b)
    return o*(1-np.exp(-t*260))*np.minimum(1,(d-t)/.3)
def math_i(k):return (1+.00035*k*k)**.5
def pad(ns,d):
    t=T(d);o=0
    for n in ns:
        for det in(-.12,0,.12):o=o+np.sin(2*np.pi*f(n+det)*t+rg.uniform(0,6))+.28*np.sin(4*np.pi*f(n+det)*t)
    return o*np.minimum(1,t/1.2)*np.minimum(1,(d-t)/1.0)
def sub(n,d):t=T(d);return np.sin(2*np.pi*f(n)*t)*np.minimum(1,t/.03)*np.exp(-t*.9)*np.minimum(1,(d-t)/.1)
def kick():t=T(.45);return np.sin(2*np.pi*(44*t+3.2*(1-np.exp(-t*30))))*np.exp(-t*8)
def shk(d=.09):t=T(d);return sosfilt(butter(2,6000,'high',fs=SR,output='sos'),rg.normal(size=len(t)))*np.exp(-t*45)
B=60/70;bar=4*B
CH=[([53,57,60,64],29),([55,59,62,67],31),([52,55,59,62],28),([57,60,64,67],33),([53,57,60,64],29),([55,59,62,67],31),([48,55,60,64],36),([48,55,60,64],36)]
ME=[[(0,76),(1.5,79),(2.5,84)],[(0,83),(1.5,79),(3,74)],[(0,79),(1.5,83),(2.5,86)],[(0,84),(2,79),(3,76)],[(0,81),(1,84),(2,88),(3,86)],[(0,86),(1.5,83),(2.5,79)],[(0,84),(1,79),(2,76)],[(0,84)]]
for i in range(8):
    t0=i*bar;c,b=CH[i]
    add(pad(c,bar+.9),t0,.011*(1 if i else .8),0,.6);add(sub(b+12,bar),t0,.17,0,.1)
    for j,h in enumerate((0,.5,1,1.5,2,2.5,3,3.5) if i<7 else (0,)):
        if i<7:add(piano(c[[0,2,1,3,2,3,1,2][j]]+12,2.6,.9),t0+h*B,.050 if j%2 else .062,(-.25,.25)[j%2])
    for h,n in ME[i]:add(piano(n,3.6),t0+h*B+.012,.115,.1,.7)
    if 1<=i<7:
        for h in(0,2):add(kick(),t0+h*B,.30,0,.05)
        for q in range(8):add(shk(),t0+q*B/2,.014 if q%2 else .007,.35,.3)
# 지글지글, 장면 바뀜
t=T(3.6);s=sosfilt(butter(2,(2500,9000),'band',fs=SR,output='sos'),rg.normal(size=len(t)));cr=np.zeros(len(t));ix=rg.integers(0,len(t)-400,260)
for q in ix:cr[q:q+300]+=rg.normal(size=300)*np.exp(-np.arange(300)/45)*rg.random()
add((s*.10+cr*.32)*np.minimum(1,t/.5)*np.minimum(1,(3.6-t)/.7),3.75,.05,-.1,.15)
for q in(15.5,20.9):
    t=T(1.1);w=sosfilt(butter(2,(500,4000),'band',fs=SR,output='sos'),rg.normal(size=len(t)))*(t/1.1)**2.5;add(w,q-1.0,.035,0,.5);add(piano(96,3),q+.1,.05,0,1)
t=T(2.8);ir=lambda:rg.normal(size=len(t))*np.exp(-t*2.3)*(1-np.exp(-t*60));lp=butter(2,4200,'low',fs=SR,output='sos')
for d,w in((L,wetL),(R,wetR)):
    k=sosfilt(lp,ir());k/=np.sqrt((k*k).sum());d+=fftconvolve(w,k)[:N]*.55
x=np.stack([L,R],1)[:int(D*SR)];n=int(1.3*SR);x[-n:]*=(np.linspace(1,0,n)**1.4)[:,None];x=np.tanh(x/np.abs(x).max()*1.5);x*=.84/np.abs(x).max();wavfile.write('/tmp/p/m.wav',SR,(x*32767).astype('i2'))

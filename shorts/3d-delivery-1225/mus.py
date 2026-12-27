import numpy as np
from scipy.io import wavfile
SR=44100;D=31.5;N=int(D*SR);L=np.zeros(N+SR*3);R=L.copy();rg=np.random.default_rng(5)
B=60/126;f=lambda n:440*2**((n-69)/12)
def add(s,t,v=1,p=0):
    i=int(t*SR)
    if i>=N:return
    s=s[:len(L)-i];L[i:i+len(s)]+=s*v*(1-max(0,p));R[i:i+len(s)]+=s*v*(1+min(0,p))
T=lambda d:np.arange(int(d*SR))/SR
def uke(n,d=.7):
    t=T(d);w=f(n);return sum(np.sin(2*np.pi*w*k*t)*np.exp(-t*(5+2.2*k))/k**1.2 for k in range(1,8))*(1-np.exp(-t*900))
def bass(n,d=.4):
    t=T(d);return (np.sin(2*np.pi*f(n)*t)+.3*np.sin(4*np.pi*f(n)*t))*np.exp(-t*5)*(1-np.exp(-t*300))
def whis(n,d):
    t=T(d);w=f(n)*(1+.006*np.sin(2*np.pi*5.5*t)*np.minimum(1,t/.2));ph=2*np.pi*np.cumsum(w)/SR
    e=np.minimum(1,t/.03)*np.minimum(1,(d-t)/.05);return (np.sin(ph)+.12*np.sin(2*ph))*e
def shk(d=.06):t=T(d);x=np.diff(rg.normal(size=len(t)+1));return x*np.exp(-t*70)
def kick():t=T(.25);return np.sin(2*np.pi*(48*t+9*(1-np.exp(-t*28))/3))*np.exp(-t*14)
def clap():t=T(.14);x=np.diff(rg.normal(size=len(t)+1));return x*np.exp(-t*32)
C=[[60,64,67,72],[59,62,67,71],[57,60,64,69],[57,60,65,69]];BS=[36,43,45,41]
M=[[(0,76,.5),(.5,79,.5),(1,84,1),(2,79,.5),(2.5,76,.5),(3,79,1)],[(0,74,.5),(.5,79,.5),(1,83,1),(2,79,1.5)],[(0,76,.5),(.5,81,.5),(1,84,1),(2,83,.5),(2.5,81,.5),(3,79,1)],[(0,77,.5),(.5,81,.5),(1,84,.5),(1.5,81,.5),(2,79,2)]]
end=D-1.6;bar=0
while bar*4*B<end-.2:
    t0=bar*4*B;k=bar%4;full=t0>3.2
    for b,v in [(0,1),(1,.7),(1.5,.55),(2.5,.7),(3,.8),(3.5,.5)]:
        for j,n in enumerate(C[k] if b!=1.5 else C[k][::-1]): add(uke(n),t0+b*B+j*.011,.085*v,-.25)
    for b in (0,2): add(bass(BS[k]+(7 if b else 0)),t0+b*B,.26)
    for e in range(8): add(shk(),t0+e*B/2,.05 if e%2 else .025,.4)
    if full:
        for b in (0,2):add(kick(),t0+b*B,.42)
        for b in (1,3):add(clap(),t0+b*B,.09)
        for b,n,d in M[k]: add(whis(n,d*B*.92),t0+b*B,.075,.2)
    bar+=1
for j,n in enumerate([48,60,64,67,72,76,84]): add(uke(n,2),bar*4*B+j*.03,.16)
# 효과음
def bell(t,v=.13):
    x=T(.6);s=sum(np.sin(2*np.pi*w*x)*a for w,a in((2350,1),(3520,.5),(5210,.3)))*np.exp(-x*9)
    for i in range(4):add(s,t+i*.055,v)
def sw(a,b,d,v,t):x=T(d);ph=2*np.pi*np.cumsum(a*(b/a)**(x/d))/SR;add(np.sin(ph)*np.sin(np.pi*x/d)**.7,t,v)
sw(350,1300,.9,.10,1.2);sw(420,110,.28,.42,2.16);bell(3.0);bell(3.5);sw(260,620,.3,.16,7.0);sw(1500,1150,.75,.05,13.75);sw(300,900,.4,.16,14.75);sw(250,1100,.5,.12,15.6)
for i in range(6):sw(480+i*70,900+i*110,.1,.2,16.1+i*.24)
for i in range(4):sw(900,1500+i*150,.1,.16,21.4+i*.42)
bell(26.2,.08)
x=np.stack([L[:N],R[:N]],1);x[-int(.3*SR):]*=np.linspace(1,0,int(.3*SR))[:,None];x=np.tanh(x*1.25/np.percentile(abs(x),99.7)*.8)*.89
wavfile.write('m.wav',SR,(x*32767).astype(np.int16))

import bpy,math,sys,time,numpy as np
from mathutils import Vector
rg=np.random.default_rng(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;C=bpy.context.collection
def mat(n,col,r=.5,m=0,sss=0,coat=0,bump=None,em=None,spec=.5,tex=None,vcol=False):
    M=bpy.data.materials.new(n);M.use_nodes=True;nt=M.node_tree;b=nt.nodes['Principled BSDF'];i=b.inputs
    i['Base Color'].default_value=(*col,1);i['Roughness'].default_value=r;i['Metallic'].default_value=m;i['Specular IOR Level'].default_value=spec
    if sss:i['Subsurface Weight'].default_value=sss;i['Subsurface Radius'].default_value=(.06,.03,.015);i['Subsurface Scale'].default_value=1
    if coat:i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.08
    if em:i['Emission Color'].default_value=(*col,1);i['Emission Strength'].default_value=em
    if vcol:
        a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';nt.links.new(a.outputs[0],i['Base Color'])
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(tex);nt.links.new(t.outputs[0],i['Base Color'])
        if em:nt.links.new(t.outputs[0],i['Emission Color'])
    if bump:
        kind,sc,st=bump;t=nt.nodes.new('ShaderNodeTexVoronoi' if kind=='v' else 'ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc
        c=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(c.outputs['Object'],t.inputs['Vector']);bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=st;bp.inputs['Distance'].default_value=.02
        nt.links.new(t.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],i['Normal'])
        if coat and kind!='v':nt.links.new(bp.outputs[0],i['Coat Normal'])
    return M
def obj(n,v,f,M,loc=(0,0,0),rot=(0,0,0),sm=True,col=None,uv=None):
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(map(float,a)) for a in v],[],f);me.materials.append(M)
    if sm:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if col is not None:
        a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f4').ravel())
    if uv is not None:
        l=me.uv_layers.new();vi=np.zeros(len(me.loops),'i4');me.loops.foreach_get('vertex_index',vi);l.data.foreach_set('uv',np.asarray(uv,'f4')[vi].ravel())
    me.update();o=bpy.data.objects.new(n,me);o.location=loc;o.rotation_euler=rot;C.objects.link(o);return o
def inst(me,loc,rot,sc=(1,1,1)):
    o=bpy.data.objects.new('i',me);o.location=loc;o.rotation_euler=rot;o.scale=sc;C.objects.link(o);return o
def smooth(pts,n=6):
    p=[np.array(a,float) for a in pts];o=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for k in range(n):
            t=k/n;o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return o+[p[-1]]
def lathe(n,prof,M,loc=(0,0,0),seg=96,sm=6,ax=(1,1),wob=0):
    P=smooth(prof,sm);v=[];f=[];m=len(P)
    for j in range(seg):
        a=2*math.pi*j/seg;w=1+wob*(math.sin(3*a+1)+.6*math.sin(5*a))
        for r,z in P:r=max(r,0);v.append((r*w*math.cos(a)*ax[0],r*w*math.sin(a)*ax[1],z))
    for j in range(seg):
        k=(j+1)%seg
        for i in range(m-1):f.append((j*m+i,k*m+i,k*m+i+1,j*m+i+1))
    return obj(n,v,f,M,loc)
def grid(n,nu,nv,fn,M,loc=(0,0,0),rot=(0,0,0),col=None,uv=False,wrap=False):
    U,V=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij');X=fn(U,V);v=np.stack([a.ravel() for a in X],1)
    f=[(i*nv+j,(i+1)*nv+j,(i+1)*nv+j+1,i*nv+j+1) for i in range(nu-1) for j in range(nv-1)]
    return obj(n,v,f,M,loc,rot,col=None if col is None else col(U,V).reshape(-1,3),uv=np.c_[U.ravel(),V.ravel()] if uv else None)
def tube(n,pts,r,M,seg=14,loc=(0,0,0),rot=(0,0,0),flat=1):
    P=np.array(smooth(pts,8));N=len(P);r=np.interp(np.linspace(0,1,N),np.linspace(0,1,len(r)),r) if hasattr(r,'__len__') else np.full(N,r)
    T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];v=[];f=[]
    for i in range(N):
        a=np.cross(T[i],(0,0,1.));a/=np.linalg.norm(a)+1e-9;b=np.cross(a,T[i])
        for k in range(seg):t=2*math.pi*k/seg;v.append(P[i]+r[i]*(a*math.cos(t)+b*math.sin(t)*flat))
    for i in range(N-1):
        for k in range(seg):q=(k+1)%seg;f.append((i*seg+k,i*seg+q,(i+1)*seg+q,(i+1)*seg+k))
    f+= [tuple(range(seg))[::-1],tuple(range((N-1)*seg,N*seg))];return obj(n,v,f,M,loc,rot)
def ell(n,M,a,b,c,su=16,sv=10):
    v=[];f=[]
    for i in range(sv+1):
        th=math.pi*i/sv
        for j in range(su):ph=2*math.pi*j/su;v.append((a*math.sin(th)*math.cos(ph),b*math.sin(th)*math.sin(ph),c*math.cos(th)))
    for i in range(sv):
        for j in range(su):k=(j+1)%su;f.append((i*su+j,(i+1)*su+j,(i+1)*su+k,i*su+k))
    o=obj(n,v,f,M);me=o.data;bpy.data.objects.remove(o);return me
def ns(x,y,s=0):# 부드러운 잡음
    z=0
    for k in range(1,7):
        a=s*1.7+k*2.1;z=z+np.sin(x*k*math.cos(a)*1.9+y*k*math.sin(a)*1.9+a*3)/k
    return z/2
# ── 재질
brass=mat('brass',(.86,.60,.26),.2,1,bump=('v',9,.22));clay=mat('clay',(.018,.016,.015),.42,bump=('n',60,.35),coat=.25);black=mat('blk',(.02,.02,.022),.3,coat=.6,bump=('n',14,.12));celadon=mat('cel',(.36,.47,.40),.22,coat=.8);cream=mat('cre',(.72,.64,.52),.3,coat=.6)
rice=mat('rice',(.97,.90,.78),.36,coat=.3);sesame=mat('ses',(.80,.62,.36),.4);green=mat('gr',(.05,.17,.025),.3,coat=.5);scal=mat('sc',(.18,.42,.06),.35,coat=.5);scalw=mat('scw',(.72,.80,.48),.35,coat=.5);egg=mat('egg',(.95,.60,.10),.42,coat=.25,bump=('n',30,.15));beef=mat('bf',(.16,.055,.025),.4,coat=.6,bump=('n',45,.6));soup=mat('soup',(.30,.028,.006),.06,coat=1,bump=('n',5,.12));oil=mat('oil',(.75,.13,.01),.03,coat=1);lemon=mat('lem',(.95,.72,.08),.3,coat=.5)
# ── 식탁(호두나무)
wood=bpy.data.materials.new('wood');wood.use_nodes=True;nt=wood.node_tree;b=nt.nodes['Principled BSDF'];tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.35,4.2,1);n1=nt.nodes.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=2.2;n1.inputs['Detail'].default_value=9;n1.inputs['Distortion'].default_value=.9
cr=nt.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.3;cr.color_ramp.elements[0].color=(.010,.0055,.003,1);cr.color_ramp.elements[1].position=.72;cr.color_ramp.elements[1].color=(.085,.040,.018,1);L=nt.links.new
L(tc.outputs['Object'],mp.inputs[0]);L(mp.outputs[0],n1.inputs['Vector']);L(n1.outputs[0],cr.inputs[0]);L(cr.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.36;bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.18;bp.inputs['Distance'].default_value=.02;L(n1.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal']);b.inputs['Coat Weight'].default_value=.25;b.inputs['Coat Roughness'].default_value=.2
obj('table',[(-14,-9,0),(14,-9,0),(14,9,0),(-14,9,0)],[(0,1,2,3)],wood)
# ── 놋그릇 밥
RB=(-1.12,-1.0,0);lathe('bowl',[(0,.05),(.3,.05),(.33,0),(.37,.0),(.40,.07),(.60,.2),(.70,.42),(.735,.66),(.75,.68),(.725,.69),(.70,.66),(.66,.42),(.5,.2),(0,.13)],brass,RB)
gm=[ell('g%d'%i,rice,.066*s,.024*s,.022*s,12,8) for i,s in enumerate((1,.93,1.07))]
for ly,cnt in ((0,1500),(1,1500)):
    for i in range(cnt):
        r=.672*math.sqrt((i+.5)/cnt);a=i*2.39996+ly;h=.622+.27*math.cos(r/.70*math.pi/2)**.8+.02*float(ns(np.array(r*5*math.cos(a)),np.array(r*5*math.sin(a))))-ly*.026+rg.normal()*.008
        sl=-math.atan(.27*math.pi/2/.70*math.sin(r/.7*math.pi/2)*1.0);inst(gm[i%3],(RB[0]+r*math.cos(a),RB[1]+r*math.sin(a),h),(rg.normal()*.35,rg.normal()*.28-sl*math.cos(a)*.6,rg.uniform(0,6.3)))
lathe('mound',[(.70,.55),(.66,.60),(.45,.745),(.2,.845),(0,.868)],mat('md',(.80,.73,.62),.6),RB)
sm=ell('sm',sesame,.032,.019,.011,10,6);bk=mat('bks',(.02,.015,.012),.4);sb=ell('sb',bk,.032,.019,.011,10,6)
for i in range(16):
    r=.2*math.sqrt(rg.random());a=rg.uniform(0,6.3);inst(sb,(RB[0]+r*math.cos(a),RB[1]+r*math.sin(a),.915-.13*r),(rg.normal()*.4,rg.normal()*.4,rg.uniform(0,6)))
# ── 뚝배기 국
SB=(1.12,-1.0,0);lathe('ttuk',[(0,.03),(.46,.03),(.5,0),(.55,.03),(.74,.2),(.86,.42),(.87,.60),(.93,.66),(.93,.73),(.84,.75),(.80,.68),(.80,.42),(.62,.16),(0,.12)],clay,SB)
grid('soup',60,60,lambda U,V:((U*.81)*np.cos(V*2*np.pi),(U*.81)*np.sin(V*2*np.pi),.63+.006*ns(U*9*np.cos(V*2*np.pi),U*9*np.sin(V*2*np.pi))),soup,SB)
for i in range(60):
    r=.76*math.sqrt(rg.random());a=rg.uniform(0,6.3);s=rg.uniform(.008,.04);inst(ell('o',oil,s,s,.006,18,6),(SB[0]+r*math.cos(a),SB[1]+r*math.sin(a),.637),(0,0,0))
def mc(U,V):
    t=(.5+.5*np.sin(V*46+3*ns(U*4,V*6,2)))[...,None];return np.array([.20,.075,.035])*t+np.array([.085,.028,.014])*(1-t)
bfm=mat('bfm',(1,1,1),.42,coat=.45,bump=('n',40,.4),vcol=True)
for i in range(17):
    r=.50*math.sqrt((i+.5)/17);a=i*2.4;p=rg.uniform(0,9);l=rg.uniform(.30,.44);w=rg.uniform(.10,.16)
    o=grid('beef',30,16,lambda U,V:((U-.5)*l,(V-.5)*w*(1+.16*np.sin(U*9+p)+.08*np.sin(U*31+p))*np.clip(np.sin(np.clip(U*.92+.04,0,1)*np.pi)*3,0,1)**.4,.018*np.sin(U*4+p)+.012*np.sin(V*14+p)+.01*ns(U*8,V*9,p)),bfm,(SB[0]+r*math.cos(a)+.03,SB[1]+r*math.sin(a)-.02,.652+rg.uniform(0,.035)),(rg.normal()*.13,rg.normal()*.13,rg.uniform(0,6)),mc);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.03;q.offset=0
def ring(M,R,h,loc,rot):lathe('ring',[(R*.62,0),(R*.62,h),(R,h),(R,0),(R*.62,0)],M,loc,20,1).rotation_euler=rot
for i in range(34):
    r=.45*math.sqrt(rg.random());a=rg.uniform(0,6.3);ring(scal if i%3 else scalw,rg.uniform(.035,.06),.045,(SB[0]+r*math.cos(a)-.05,SB[1]+r*math.sin(a)-.05,.675+rg.uniform(0,.05)),(rg.normal()*.5,rg.normal()*.5,0))
egs=mat('egs',(.93,.60,.17),.3,coat=.6,bump=('n',22,.3))
for i in range(12):
    a=i*.93+.4;R=.40+.24*rg.random();p=rg.uniform(0,9)
    def eg(U,V,p=p):
        q=V*2*np.pi;k=U*(.11+.045*np.sin(q*3+p)+.03*np.sin(q*5+2*p));return k*np.cos(q)*1.35,k*np.sin(q),.014*np.sin(U*7+p)+.008*np.sin(q*4+p)+.012*(1-U)
    grid('egs',10,48,eg,egs,(SB[0]+R*math.cos(a),SB[1]+R*math.sin(a),.640),(0,0,a))
# ── 고등어구이
lathe('plate',[(0,.05),(.7,.05),(.75,0),(.8,.0),(.86,.05),(1.05,.12),(1.2,.2),(1.22,.215),(1.19,.225),(1.0,.155),(.8,.105),(0,.10)],black,(0,.42,0),128,6,(1.52,.66),.006)
def fish(U,V):
    x=(U-.5)*3.0;w=np.interp(U,[0,.05,.16,.35,.55,.75,.88,.955,1],[.16,.30,.385,.42,.385,.29,.17,.095,.08]);v=(V-.5)*2
    th=np.interp(U,[0,.06,.3,.6,.85,1],[.05,.15,.21,.18,.09,.045])
    y=v*w+.05*np.sin(U*5)+.012*ns(U*22,V*4,2);z=.12+th*np.sqrt(np.clip(1-np.abs(v)**2.6,0,1))+.010*ns(U*36,V*11,1)+.006*ns(U*95,V*30,4)
    for c in (.30,.46,.62):
        d=(U-c-(V-.5)*.09)/.010;z=z-.055*np.exp(-d*d)*(np.abs(v)<.78)
    return x,y,z
def fcol(U,V):
    v=(V-.5)*2;gold=np.array([.50,.235,.06]);silver=np.array([.62,.44,.24]);back=np.array([.045,.036,.028]);char=np.array([.012,.007,.004]);flesh=np.array([.72,.50,.30])
    t=np.clip((v+.15+.10*ns(U*14,V*3,7))*2.4,0,1)[...,None];c=gold*(1-t)+back*t
    lo=np.clip((-v-.25)*1.4,0,1)[...,None];c=c*(1-lo)+silver*lo
    st=np.clip(np.sin(U*88+3.5*ns(U*9,V*7,3)+v*4)*1.6-.35,0,1)*np.clip((v+.25)*2.2,0,1);c=c*(1-.78*st[...,None])+char*.78*st[...,None]
    br=np.clip(ns(U*24,V*8,5)*1.3-.25,0,1)*np.clip(.9-v,0,1);c=c*(1-.55*br[...,None])+np.array([.26,.085,.018])*.55*br[...,None]
    ch=np.clip(ns(U*40,V*15,9)*1.9-1.05,0,1)+np.clip((np.abs(v)-.86)*5,0,.8);ch=np.clip(ch,0,.9)[...,None];c=c*(1-ch)+char*ch
    for q in (.30,.46,.62):
        d=(U-q-(V-.5)*.09)/.0075;k=(np.exp(-d*d)*(np.abs(v)<.78))[...,None];c=c*(1-k)+flesh*k
        d2=(np.abs(U-q-(V-.5)*.09)-.013)/.006;k=(.75*np.exp(-d2*d2)*(np.abs(v)<.76))[...,None];c=c*(1-k)+char*k
    return np.clip(c,0,1)
fm=mat('fish',(1,1,1),.30,coat=.75,bump=('n',55,.35),vcol=True);grid('fish',520,150,fish,fm,(-.06,.42,0),(0,0,.05),fcol)
for s in(-1,1):grid('tail',30,14,lambda U,V:(1.42+U*.36,s*(.02+U*.27)+(V-.5)*.16*(1-U*.55),.15+U*.045+.008*np.sin(V*22)),mat('tail',(.06,.035,.018),.45,coat=.4,bump=('n',50,.5)),(-.06,.44,0),(0,0,.05))
for k,(x,y,r0) in enumerate(((1.02,.02,.3),(1.27,.06,-.2))):
    lathe('lem',[(0,-.03),(.21,-.03),(.235,-.02),(.235,.02),(.21,.03),(0,.03)],lemon,(x,y+.0,.20+k*.05),48,2).rotation_euler=(.35,.1,r0)
    for q in range(8):
        a=q*math.pi/4;inst(ell('seg',mat('pulp%d%d'%(k,q),(.98,.80,.18),.15,coat=1),.075,.052,.012,14,6),(x+.115*math.cos(a),y+.115*math.sin(a)*.95,.235+k*.05+.115*math.sin(a)*.34),(.35,.1,a))
for i in range(5):tube('chive',[(-.4,0,0),(0,.03,.06),(.4,-.02,.02)],.012,scal,8,(-1.05+i*.06,.02+i*.03,.17),(0,0,.25+i*.12))
# ── 반찬
def small(M,x,y,r=.52):lathe('sd',[(0,.04),(r*.55,.04),(r*.58,0),(r*.63,0),(r*.68,.05),(r*.92,.16),(r,.26),(r*.985,.275),(r*.95,.26),(r*.84,.16),(r*.6,.09),(0,.08)],M,(x,y,0),80,5,wob=.008)
small(cream,-1.45,1.75);small(celadon,0,2.05,.5);small(cream,1.45,1.75)
def kc(U,V):
    t=np.clip(U*1.25-.12+.25*ns(U*6,V*5,2),0,1)[...,None];return np.clip(np.array([.62,.25,.09])*(1-t)+np.array([.50,.035,.008])*t-.12*np.clip(ns(U*18,V*14,5),0,1)[...,None],.004,1)
km=mat('kim',(1,1,1),.22,coat=1,bump=('n',28,.4),vcol=True)
for i in range(15):
    a=rg.uniform(0,6.3);r=.24*math.sqrt(rg.random());p=rg.uniform(0,9)
    grid('kc',34,22,lambda U,V:((U-.5)*.42,(V-.5)*.27*(1+.2*np.sin(U*7+p)),.05*np.sin(U*8+p)+.045*np.sin(V*9+p*2)+.028*ns(U*9,V*8,p)-.28*(U-.5)**2),km,(-1.45+r*math.cos(a),1.75+r*math.sin(a),.17+i*.017),(rg.normal()*.3,rg.normal()*.3,a),kc)
for i in range(26):
    a=rg.uniform(0,6.3);r=.3*math.sqrt(rg.random());inst(sm,(-1.45+r*math.cos(a),1.75+r*math.sin(a),.47-r*.4),(rg.normal(),rg.normal(),a))
for i in range(4):
    x=-.27+i*.175
    def sp(U,V,x=x):
        a=U*2*np.pi*2.6;r=.03+.052*a/(2*np.pi)*1.45;return .085*(V-.5)*1.55,r*np.cos(a)*1.25,r*np.sin(a)*.92
    o=grid('roll',150,5,sp,egg,(x,2.05,.31),(0,.32,.12));q=o.modifiers.new('s','SOLIDIFY');q.thickness=.052;q=o.modifiers.new('b','BEVEL');q.width=.008;q.segments=2
    for k in range(14):
        a=rg.uniform(0,6.3);r=.17*math.sqrt(rg.random());inst(ell('d',scal if k%3 else mat('car',(.85,.22,.03),.4),.014,.02,.02,8,6),(x+.062,2.05+r*1.2*math.cos(a),.31+r*.85*math.sin(a)+-.02),(0,.32,.12))
for i in range(150):
    a=rg.uniform(0,6.3);r=.30*math.sqrt(rg.random());l=rg.uniform(.1,.19);z=.13+.22*(1-(r/.32)**2)*rg.random()**.6;tube('nam',[(-l,0,0),(-l*.3,.03,.035),(l*.4,-.025,.03),(l,.02,-.01)],[.010,.016,.015,.008],green if i%6 else scal,7,(1.45+r*math.cos(a),1.75+r*math.sin(a),z),(rg.normal()*.35,rg.normal()*.35,rg.uniform(0,6.3)),.6)
for i in range(36):
    a=rg.uniform(0,6.3);r=.3*math.sqrt(rg.random());inst(sm,(1.45+r*math.cos(a),1.75+r*math.sin(a),.395-r*r*2.0),(rg.normal()*.5,rg.normal()*.5,a))
# ── 수저
tube('st',[(2.20,-1.95,.05),(2.20,-1.2,.055),(2.20,-.55,.09)],[.035,.027,.05],brass,12,flat=.6);sp=ell('sp',brass,.185,.27,.045,36,14);inst(sp,(2.20,-.33,.085),(.12,0,0))
for x in(2.43,2.52):tube('ch',[(x,-1.95,.04),(x,-1,.045),(x,-.12,.05)],[.032,.026,.017],brass,10)
# ── 보케와 조명
bm=mat('bok',(1,.48,.16),em=9);bs=ell('bs',bm,.13,.13,.13,14,8)
for i in range(26):inst(bs,(rg.uniform(-9,9),rg.uniform(9,16),rg.uniform(.6,8)),(0,0,0),(1,1,1))
def area(n,loc,tgt,sx,sy,p,col):
    l=bpy.data.lights.new(n,'AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=col;o=bpy.data.objects.new(n,l);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();C.objects.link(o);o.visible_camera=False;return o
key=area('key',(-3.6,5.2,5.0),(0,.2,.2),3.4,2.2,800,(1,.82,.62));rim=area('rim',(5.0,2.6,2.6),(0,0,.3),1.2,2.6,190,(1,.62,.34));fill=area('fill',(1.5,-6,5.5),(0,0,.2),5,3,190,(1,.93,.85))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.009,.008,1)
# ── 앱 장면: 휴대폰과 도시락 (오른쪽 멀리)
AX=60
def app_scene():
    obj('t2',[(AX-14,-9,0),(AX+14,-9,0),(AX+14,9,0),(AX-14,9,0)],[(0,1,2,3)],wood)
    def rbox(n,sx,sy,sz,r,M,loc,rot=(0,0,0),seg=8):
        bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=(sx,sy,sz);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);q=o.modifiers.new('b','BEVEL');q.width=r;q.segments=seg;q.limit_method='NONE';o.data.materials.append(M);o.data.polygons.foreach_set('use_smooth',[True]*6);return o
    tm=mat('ti',(.05,.045,.042),.25,1);rot=(math.radians(-14),0,math.radians(-13));R=__import__('mathutils').Euler(rot).to_matrix();c=Vector((AX-.55,.1,1.925))
    # 몸체는 평면 라운드 사각을 두께로
    def rr(w,h,r,n=14):
        p=[]
        for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
            for k in range(n+1):a=math.radians(a0+90*k/n);p.append((cx+r*math.cos(a),cy+r*math.sin(a)))
        return p
    p=rr(1.86,3.92,.27);n=len(p);o=obj('ph',[(x,-.09,z) for x,z in p]+[(x,.09,z) for x,z in p],[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],tm,c,rot,False);q=o.modifiers.new('b','BEVEL');q.width=.03;q.segments=4
    p=rr(1.75,3.76,.21);uv=[(x/1.75+.5,z/3.7625+.5) for x,z in p];M=mat('scr',(1,1,1),.3,tex='/tmp/p/app.png',em=.72,spec=0);[M.node_tree.links.remove(l) for l in list(M.node_tree.links) if l.to_socket.name=='Base Color'];M.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.01,.01,.01,1);obj('scr',[(x,-.0935,z) for x,z in p],[tuple(range(n))],M,c,rot,False,uv=uv)
    # 도시락 (옻칠 상자)
    lac=mat('lac',(.20,.006,.006),.18,coat=1);lb=mat('lb',(.012,.010,.010),.16,coat=1);B=(AX+1.22,1.3);e=(0,0,math.radians(20))
    rbox('b1',2.0,1.5,.62,.09,lb,(*B,.31),e);rbox('b2',2.0,1.5,.62,.09,lb,(*B,.95),e);rbox('lid',2.08,1.58,.2,.07,lac,(*B,1.36),e);rbox('band',.16,1.62,1.5,.02,brass,(*B,.735),e)
    lathe('kn',[(0,.0),(.12,0),(.13,.05),(.16,.1),(.1,.15),(0,.16)],brass,(*B,1.46),40)
    for i in range(3):pass
    area('k2',(AX-4,4.6,5.2),(AX,.4,1.2),3.4,2.4,640,(1,.8,.58));area('r2',(AX+5,2,3),(AX,.4,1.2),1.2,3,260,(1,.6,.32));area('f2',(AX-1,-7,5),(AX,0,1.6),4,3,170,(1,.94,.88))
    for i in range(26):inst(bs,(AX+rg.uniform(-9,9),rg.uniform(9,16),rg.uniform(.4,4.6)),(0,0,0),(1,1,1))
app_scene()
# ── 카메라
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);C.objects.link(cam);S.camera=cam;cd.sensor_fit='VERTICAL';cd.sensor_height=36;cd.dof.use_dof=True
def look(p,t,fl,fst,fd=None):
    cam.location=p;d=Vector(t)-Vector(p);cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler();cd.lens=fl;cd.dof.aperture_fstop=fst;cd.dof.focus_distance=fd or d.length
# 장면: (처음 위치, 처음 보는곳, 끝 위치, 끝 보는곳, 렌즈, 조리개)
SH={'rice':((-2.5,-5.0,2.5),(-1.12,-1.05,1.15),(-1.5,-5.2,2.9),(-1.10,-1.05,1.12),62,.32),
 'fish':((-1.9,-4.6,3.7),(-.30,.40,.62),(.5,-4.8,3.7),(.25,.40,.62),50,.32),
 'soup':((2.6,-4.6,3.2),(1.10,-.95,1.05),(1.7,-4.9,3.5),(1.12,-.95,1.02),60,.32),
 'table':((-.8,-6.6,9.6),(.12,.45,.55),(.3,-7.4,10.8),(.12,.55,.75),48,1.3),
 'app':((AX-.75,-9.9,3.7),(AX+.12,.2,3.02),(AX+.45,-9.6,3.6),(AX+.12,.2,2.98),50,.5)}
def setcam(n,u):
    a,b,c,d,fl,fs=SH[n];u=u*.7+.3*(u*u*(3-2*u));m=lambda p,q:tuple(p[i]+(q[i]-p[i])*u for i in range(3));look(m(a,c),m(b,d),fl,fs)
r=S.render;r.engine='CYCLES';cy=S.cycles;cy.device='CPU';cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.use_adaptive_sampling=True;cy.adaptive_threshold=.1;cy.max_bounces=4;cy.diffuse_bounces=2;cy.glossy_bounces=2;cy.sample_clamp_indirect=3;cy.caustics_reflective=cy.caustics_refractive=False;r.use_persistent_data=True
r.image_settings.file_format='PNG';r.image_settings.compression=5;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.55
fg=[o for o in C.objects if o.name.startswith('bowl') or o.name.startswith('ttuk')]
fg=[o for o in C.objects if o.location.y<-.2 and o.location.x<30 and o.type=='MESH' and not o.name.startswith(('table','st','sp','ch'))]
front=[o for o in fg if (o.location.x-RB[0])**2+(o.location.y-RB[1])**2<.85 or (o.location.x-SB[0])**2+(o.location.y-SB[1])**2<.95]
S.view_layers[0].use_pass_z=True;state=[False]
def shoot(n,u,path,W,H,spp):
    hide=n=='fish'
    if state[0]!=hide:
        for o in front:o.hide_render=hide
        state[0]=hide
    r.resolution_x=W;r.resolution_y=H;r.resolution_percentage=100;cy.samples=spp;S.view_settings.exposure={'table':.95,'app':.6}.get(n,.55);setcam(n,u);r.filepath=path;t=time.time();bpy.ops.render.render(write_still=False);im=bpy.data.images['Render Result'];im.save_render(path+'.png');fs=r.image_settings;fs.media_type='MULTI_LAYER_IMAGE';fs.file_format='OPEN_EXR_MULTILAYER';fs.color_depth='16';im.save_render(path+'.exr');fs.media_type='IMAGE';fs.file_format='PNG';fs.compression=5;print('TIME',n,round(u,2),round(time.time()-t,1),flush=True)

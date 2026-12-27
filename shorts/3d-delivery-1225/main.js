import * as T from 'three';import {RoundedBoxGeometry as RB} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const V=(x,y,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const M=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.62,...o});
const mt={};const m=(c,r=.62)=>mt[c+r]||(mt[c+r]=M(c,{roughness:r}));
const sg=new T.SphereGeometry(1,28,20);
const add=(p,g,mat,x=0,y=0,z=0)=>{const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
const ball=(p,c,x,y,z,a,b=a,d=a)=>{const o=add(p,sg,typeof c=='string'?m(c):c,x,y,z);o.scale.set(a,b,d);return o};
const box=(p,c,x,y,z,w,h,d,r=.06)=>add(p,new RB(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)),typeof c=='string'?m(c):c,x,y,z);
const cyl=(p,c,x,y,z,r1,r2,h,n=28)=>add(p,new T.CylinderGeometry(r1,r2,h,n),typeof c=='string'?m(c):c,x,y,z);
const grp=(p,x=0,y=0,z=0)=>{const g=new T.Group;g.position.set(x,y,z);p.add(g);return g};
function limb(p,c,r1,r2=r1,caps=true){const cg=new T.CylinderGeometry(r2,r1,1,18,1,!0),o=add(p,cg,m(c));const a=caps&&ball(p,c,0,0,0,r1),b=caps&&ball(p,c,0,0,0,r2);
 return{set(A,B){const d=B.clone().sub(A),l=d.length();o.position.copy(A).addScaledVector(d,.5);o.scale.set(1,l,1);o.quaternion.setFromUnitVectors(UP,d.normalize());if(a){a.position.copy(A);b.position.copy(B)}return this}}}
const tube=(p,c,r,A,B)=>limb(p,c,r).set(A,B);
function ik(a,c,l1,l2,pole){const d=c.clone().sub(a),L=Math.min(d.length(),l1+l2-.001);d.normalize();const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));const q=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();return a.clone().addScaledVector(d,x).addScaledVector(q,h)}
function decal(txt,w,h,px,col,bg,o={}){const c=document.createElement('canvas');c.width=px;c.height=Math.round(px*h/w);const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,c.width,c.height)}x.textAlign='center';x.textBaseline='middle';txt.forEach(([s,sz,cy,cc])=>{x.font=`${sz}px Jua`;x.fillStyle=cc||col;x.fillText(s,c.width/2,c.height*cy)});const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return new T.Mesh(o.geo||new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,roughness:.6,transparent:!bg}))}
/* 사람 */
function person(p,o){const g=grp(p),SK=mt.skin||(mt.skin=M('#f9cfa8',{emissive:'#f0a878',emissiveIntensity:.22}));
 const L=[1,-1].map(s=>({s,th:limb(g,o.pants,.25,.19),sh:limb(g,o.pants,.19,.14),so:limb(g,'#ffffff',.13,.13),shoe:grp(g),ua:limb(g,o.top,.21,.17),fa:limb(g,o.top,.17,.14),cuff:limb(g,o.trim,.155,.155),hand:grp(g)}));
 L.forEach(l=>{ball(l.shoe,o.shoe,.1,.02,0,.33,.15,.17);box(l.shoe,'#fffaf0',.09,-.1,0,.66,.09,.33,.04);ball(l.hand,o.glove||SK,0,0,0,.17,.18,.16);ball(l.hand,o.glove||SK,.08,.12,0,.06,.11,.06)});
 const tor=grp(g);const pr=[[0,-.12],[.42,-.1],[.53,.08],[.55,.4],[.52,.8],[.47,1.12],[.34,1.32],[.18,1.4],[0,1.42]].map(a=>new T.Vector2(...a));
 const tb=add(tor,new T.LatheGeometry(pr,32),m(o.top));tb.scale.set(.88,1,1.08);
 const hem=add(tor,new T.TorusGeometry(.5,.07,12,32),m(o.trim),0,.02,0);hem.rotation.x=Math.PI/2;hem.scale.set(.92,1.12,1);
 if(o.band){const b=add(tor,new T.CylinderGeometry(.535,.55,.14,32,1,!0),m('#fff3c4',.35),0,.62,0);b.scale.set(.89,1,1.09)}
 else for(let i=0;i<3;i++)ball(tor,'#fff3d6',.49-i*.012,.3+i*.28,0,.045);
 ball(g,o.pants,0,0,0,.01);const hipB=ball(g,o.pants,0,0,0,.45,.36,.52);
 const col=add(tor,new T.TorusGeometry(.27,.11,14,28),m(o.scarf||o.trim),0,1.4,0);col.rotation.x=Math.PI/2;
 const H=grp(g),f=grp(H);f.rotation.y=Math.PI/2;f.position.y=.72; // 얼굴 앞 = f의 +z
 cyl(H,SK,0,-.1,0,.18,.2,.4);ball(f,SK,0,0,0,.8,.8,.78);[1,-1].forEach(s=>{ball(f,SK,s*.79,-.05,-.03,.12,.17,.1);ball(f,'#ff9f93',s*.46,-.2,.6,.13,.085,.06)});
 const eyes=[1,-1].map(s=>{const e=grp(f,s*.27,.03,.735);e.rotation.y=s*.33;ball(e,m('#2b1810',.25),0,0,0,.092,.135,.055);ball(e,'#ffffff',.03,.055,.042,.032);ball(e,'#ffffff',-.03,-.045,.045,.016);return e});
 [1,-1].forEach(s=>{const b=add(f,new T.CapsuleGeometry(.03,.17,6,10),m(o.hair),s*.29,.3,.71);b.rotation.set(-.2,s*.35,Math.PI/2+s*-.14)});
 ball(f,'#f7bd92',0,-.12,.8,.075,.06,.06);
 const smile=add(f,new T.TorusGeometry(.17,.024,8,24,Math.PI*.7),m('#8c3323'),0,-.2,.735);smile.rotation.z=Math.PI*1.15;smile.rotation.x=.18;
 const mouth=grp(f,0,-.27,.735);mouth.rotation.x=.33;const mg=new T.CircleGeometry(.2,24,Math.PI,Math.PI);const mm=add(mouth,mg,m('#9c2a26'));const tg=ball(mouth,'#ff8f86',0,-.12,.004,.1,.055,.012);const te=box(mouth,'#fff',0,-.025,.008,.32,.05,.015,.006);
 ball(f,o.hair,0,.07,-.1,.86,.84,.8);
 if(o.helmet){const h=grp(f,0,.12,-.03);h.rotation.x=-.16;const hs=add(h,new T.SphereGeometry(.95,36,20,0,Math.PI*2,0,1.5),M('#d3202a',{roughness:.28,side:T.DoubleSide}));
  const st=add(h,new T.TorusGeometry(.945,.05,10,40,Math.PI*.98),m('#ffffff',.3));st.rotation.y=Math.PI/2;st.scale.set(1,1,2.6);
  const br=add(h,sg,m('#b01620',.3),0,.1,.82);br.scale.set(.62,.05,.38);br.rotation.x=.14;const rim=add(h,new T.TorusGeometry(.95,.05,10,40),m('#5b1016'),0,.07,0);rim.rotation.x=Math.PI/2;
  [[.55,.52,.62],[-.55,.52,.62]].forEach(a=>{const n=V(...a).normalize();const d=decal([['밥',150,.53]],.46,.46,256,'#d3202a','#fffdf6',{geo:new T.CircleGeometry(.24,32)});d.position.copy(n).multiplyScalar(.975);h.add(d);d.lookAt(d.getWorldPosition(V(0,0,0)).add(n.clone().applyQuaternion(h.getWorldQuaternion(new T.Quaternion))))});
  [1,-1].forEach(s=>tube(f,'#4a2a1a',.025,V(s*.82,.1,.1),V(s*.3,-.76,.3)))}
 else{ball(f,o.hair,0,.98,-.28,.36,.33,.34);const b=add(f,new T.TorusGeometry(.24,.05,10,24),m('#d3202a'),0,.8,-.22);b.rotation.x=1.3;[[-.42,.52,.46],[-.12,.62,.5],[.2,.61,.5],[.47,.48,.45]].forEach(a=>ball(f,o.hair,...a,.24,.2,.2))}
 f.traverse(q=>{if(o.helmet)q.castShadow=false});const scarf=o.scarf?Array.from({length:6},()=>limb(g,o.scarf,.13,.13)):[];
 return{g,H,L,pose(q){ // hip,chest 방향, hands[], feet[], yaw, pitch, talk
  const hip=q.hip,ch=q.chest,dir=ch.clone().sub(hip).normalize();tor.position.copy(hip);tor.quaternion.setFromUnitVectors(UP,dir);hipB.position.copy(hip);
  const neck=hip.clone().addScaledVector(dir,1.42);H.position.copy(neck);H.rotation.set(0,-(q.yaw||0),q.pitch||0,'YXZ');
  L.forEach((l,i)=>{const sh=hip.clone().addScaledVector(dir,1.1);sh.z+=l.s*.5;const hd=q.hands[i],el=ik(sh,hd,.8,.78,q.elbow?q.elbow[i]:V(-.3,-1,l.s*.7));l.ua.set(sh,el);const w=hd.clone().add(el.clone().sub(hd).setLength(.13));l.fa.set(el,w);l.cuff.set(w,w.clone().add(el.clone().sub(w).setLength(.05)));l.hand.position.copy(hd);l.hand.rotation.z=q.hr?q.hr[i]:0;
   const hp=hip.clone();hp.z+=l.s*.25;hp.y-=.05;const ft=q.feet[i],an=ft.clone().add(V(-.12,.2,0)),kn=ik(hp,an,1.12,1.12,q.knee||V(1,.3,0));l.th.set(hp,kn);l.sh.set(kn,an);l.so.set(an,an.clone().add(V(0,-.06,0)));l.shoe.position.copy(ft);l.shoe.rotation.z=q.fr?q.fr[i]:0});
  const bl=((q.t+(o.ph||0))%2.9)<.12?.12:1;eyes.forEach(e=>e.scale.y=q.happy?.28:bl);const op=q.open||0;mouth.visible=op>.08;smile.visible=!mouth.visible;mouth.scale.set(1,Math.max(.2,op),1);
  if(scarf.length){let a=neck.clone().add(V(-.18,-.02,-.12));scarf.forEach((s,i)=>{const w=q.wind||0,b=a.clone().add(V(-.27*(.25+.75*w),-.2*(1-w)+Math.sin(q.t*12-i*1.1)*.1*w,Math.cos(q.t*9-i)*.06*w));s.set(a,b);a=b})}}}}
function babdori3(p,s=1){const g=grp(p);g.scale.setScalar(s);const w='#fffdf8';[[0,.62,0,.62,.5],[-.36,.55,.1,.34],[.36,.55,.1,.34],[0,.98,0,.44],[-.26,.8,.18,.3],[.26,.8,.18,.3],[0,1.36,0,.25],[0,.7,-.25,.42]].forEach(b=>ball(g,w,b[0],b[1],b[2],b[3],b[4]||b[3]));
 const pr=[[0,-.5],[.34,-.5],[.36,-.36],[.56,-.22],[.78,.1],[.86,.45],[.78,.45],[.7,.3],[0,.3]].map(a=>new T.Vector2(...a));add(g,new T.LatheGeometry(pr,36),M('#8a4b23',{roughness:.35,side:T.DoubleSide}));const r=add(g,new T.TorusGeometry(.835,.045,10,40),m('#d3202a',.4),0,.33,0);r.rotation.x=Math.PI/2;
 const e=[1,-1].map(s=>{ball(g,'#ff9e95',s*.36,.62,.5,.1,.065,.05);const q=grp(g,s*.21,.77,.545);ball(q,m('#2b1810',.25),0,0,0,.06,.085,.04);ball(q,'#ffffff',.018,.035,.032,.02);return q});
 const mo=add(g,new T.CircleGeometry(.11,20,Math.PI,Math.PI),m('#b0282a'),0,.68,.64);[[-.2,1.18,.38],[.17,1.28,.3],[.36,1,.36]].forEach((a,i)=>{const o=ball(g,'#efe4cc',...a,.03,.055,.02);o.rotation.z=i});
 g.userData.tick=t=>{const b=(t%2.7)<.12?.12:1;e.forEach(q=>q.scale.y=b)};return g}
function lunchbox(p){const g=grp(p);box(g,'#d3202a',0,0,0,.72,.44,.6,.09);box(g,'#8a4b23',0,.25,0,.78,.14,.66,.06);ball(g,'#f39a26',-.12,.36,0,.15,.09,.08);ball(g,'#f39a26',.12,.36,0,.15,.09,.08);const d=decal([['밥',120,.54]],.34,.34,160,'#ffffff');d.position.set(0,0,.305);g.add(d);return g}
let R,Sc,Ta,cam,rider,bike,world,cust,custT,riderT,babB,box3,lid,env={},sun,hemi,rim,dishes=[],babT,cone,flyB,lamps;
const BB=V(-.15,.85);
function mkBike(p){const g=grp(p),G='#2f9168';const wh=[-1.6,1.6].map(x=>{const w=grp(g,x,1,0);add(w,new T.TorusGeometry(.9,.1,14,48),m('#33261f',.8));add(w,new T.TorusGeometry(.8,.035,8,48),m('#f3e7cf',.3));for(let i=0;i<12;i++){const a=i*Math.PI/6;const s=add(w,new T.CylinderGeometry(.01,.01,.78,5),m('#cbbfae',.3),Math.cos(a)*.4,Math.sin(a)*.4,i%2?.03:-.03);s.rotation.z=a+Math.PI/2}const h=cyl(w,'#f39a26',0,0,0,.1,.1,.26);h.rotation.x=Math.PI/2;ball(w,'#ffd34d',.55,.1,.04,.09,.05,.03);return w});
 const st=V(-.72,2.25),hd=V(1.12,2.35),hb=V(1.2,1.95);
 [[V(-1.6,1),BB],[st,BB],[BB,hb],[st,hd]].forEach(a=>tube(g,G,.075,...a));[.14,-.14].forEach(z=>{tube(g,G,.045,V(-1.6,1,z),V(-.74,2.2,z*.3));tube(g,G,.055,V(1.2,1.9,z),V(1.6,1,z))});tube(g,G,.09,hb,V(1.08,2.55));tube(g,'#d8d3c8',.05,st,V(-.78,2.5));
 const sd=ball(g,'#5b3218',-.8,2.55,0,.42,.1,.24);ball(g,'#5b3218',-.95,2.55,0,.26,.13,.3);
 tube(g,'#d8d3c8',.05,V(1.08,2.5),V(1.04,2.98));tube(g,'#d8d3c8',.045,V(1.04,2.98,-.5),V(1.04,2.98,.5));[1,-1].forEach(s=>{tube(g,'#d8d3c8',.045,V(1.04,2.98,s*.5),V(.72,3.02,s*.62));tube(g,'#5b3218',.07,V(.8,3.01,s*.6),V(.6,3.03,s*.64))});ball(g,m('#ffd34d',.2),1.02,3.08,.3,.1,.08,.1);
 // 흙받기
 [-1.6,1.6].forEach(x=>{const f=add(g,new T.TorusGeometry(1.06,.05,8,30,1.9),m('#d3202a',.35),x,1,0);f.scale.z=2.6;f.rotation.z=x<0?1.1:.75});
 // 뒤 상자
 [.25,-.25].forEach(z=>tube(g,'#8d8577',.035,V(-1.6,1,z),V(-1.85,2.12,z)));box(g,'#55493f',-1.75,2.17,0,1.3,.07,.8,.03);
 const bx=grp(g,-1.86,2.22,0);box(bx,'#d3202a',0,.55,0,1.22,1.1,1.24,.12);[1,-1].forEach(s=>{const d=decal([['맛있는',118,.3],['밥집',138,.7,'#ffe08a']],1.05,.9,420,'#ffffff');d.position.set(0,.52,s*.628);d.rotation.y=s>0?0:Math.PI;bx.add(d)});
 const ld=grp(bx,-.62,1.1,0);box(ld,'#a5141e',.62,.08,0,1.3,.18,1.32,.08);ball(ld,'#ffd34d',1.27,.05,0,.05,.09,.13);
 // 앞바구니
 const bk=grp(g,1.95,2.3,0);const bm=m('#c98b4b',.8);for(let i=0;i<5;i++){const w=.86+i*.05,y=-.32+i*.15;[1,-1].forEach(s=>{box(bk,bm,0,y,s*w*.5,w,.1,.05,.02);box(bk,bm,s*w*.5,y,0,.05,.1,w,.02)})}box(bk,bm,0,-.36,0,.84,.06,.84,.02);for(let i=0;i<4;i++)[1,-1].forEach(s=>{box(bk,'#a86d33',-.36+i*.24,0,s*.49,.06,.72,.06,.02);box(bk,'#a86d33',s*.49,0,-.36+i*.24,.06,.72,.06,.02)});tube(g,'#d8d3c8',.04,V(1.12,2.2),V(1.55,2.15));
 const lh=ball(g,new T.MeshStandardMaterial({color:'#fff1b8',emissive:'#ffcf5a',emissiveIntensity:.2}),2.5,2.2,0,.12,.16,.16);
 const cr=grp(g,BB.x,BB.y,0);const ch=cyl(cr,'#f39a26',0,0,.13,.26,.26,.05);ch.rotation.x=Math.PI/2;const ca=[1,-1].map(s=>[limb(cr,'#cfc8ba',.045),box(cr,'#33261f',0,0,0,.34,.07,.3,.02)]);
 return{g,bk,ld,lh,tick(r){wh.forEach(w=>w.rotation.z=-r);const a=-r*.62;ch.rotation.y=a;const f=[1,-1].map((s,i)=>{const p=V(Math.cos(a+i*Math.PI)*.4,Math.sin(a+i*Math.PI)*.4,s*.24);ca[i][0].set(V(0,0,s*.18),p.clone().setZ(s*.18));ca[i][1].position.copy(p).setZ(s*.36);return p.setZ(s*.36).add(BB)});return f}}}
function lights(s,shadow=true){const h=new T.HemisphereLight('#fff6e4','#e6cdb6',1.75),d=new T.DirectionalLight('#fff0d2',1.9);d.position.set(7,14,10);d.castShadow=shadow;d.shadow.mapSize.set(1536,1536);Object.assign(d.shadow.camera,{left:-10,right:10,top:10,bottom:-8,near:1,far:40});d.shadow.radius=4;d.shadow.normalBias=.03;const r=new T.DirectionalLight('#bfe0ff',.8);r.position.set(-8,6,-6);const f=new T.DirectionalLight('#fff4e6',1.0);f.position.set(6,5,14);s.add(h,d,d.target,r,f);return[h,d,r,f]}
function hanok(p){const g=grp(p,0,0,-4.6),W='#8a5a33';box(g,'#f6e3bd',0,1.9,-1.5,10.4,3.8,2.6,.05);[-5.1,-1.8,1.8,5.1].forEach(x=>box(g,W,x,1.95,-.1,.34,3.9,.34,.05));box(g,W,0,3.75,-.1,10.8,.32,.36,.05);box(g,'#b9a184',0,.1,.1,11.2,.22,1.5,.05);
 const lit=env.win;[-3.45,3.45].forEach(x=>{box(g,W,x,1.75,-.18,2.7,2.7,.14,.03);box(g,lit,x,1.75,-.12,2.45,2.45,.12,.02);for(let i=-2;i<=2;i++){box(g,W,x+i*.45,1.75,-.03,.05,2.45,.05,.01);box(g,W,x,1.75+i*.45,-.03,2.45,.05,.05,.01)}});
 box(g,'#6b3c1a',0,1.6,-.18,3.1,3.2,.12,.03);box(g,'#3a2416',0,1.55,-.1,2.5,3,.1,.02);for(let i=0;i<5;i++){const c=box(g,i%2?'#fff6e4':'#d3202a',-1+i*.5,2.75,.02,.48,.9,.05,.02)}
 // 기와지붕
 const N=30;const roof=(sg2)=>{for(let i=0;i<N;i++){const x=-6.1+i*(12.2/(N-1)),u=Math.abs(x)/6.1,lift=u*u*u*.55;const c=new T.CatmullRomCurve3([V(x*.86,6.0+lift*.5,-1.5),V(x*.92,5.0+lift*.6,-1.5+sg2*1.1),V(x,4.12+lift,-1.5+sg2*2.6)]);add(g,new T.TubeGeometry(c,10,.17,8),m(i%2?'#4a5762':'#3d4852',.7));if(sg2>0){const e=cyl(g,'#66747f',x,4.12+lift,-1.5+sg2*2.62,.18,.18,.08,16);e.rotation.x=Math.PI/2}}};roof(1);
 const rg=new T.CatmullRomCurve3([V(-5.5,6.45,-1.5),V(-3,6.15,-1.5),V(3,6.15,-1.5),V(5.5,6.45,-1.5)]);add(g,new T.TubeGeometry(rg,24,.27,10),m('#2f3841'));
 const s=grp(g,-.35,6.72,-1.1);box(s,'#6b3817',0,0,0,4.9,1.35,.18,.1);const d=decal([['맛있는밥집',176,.54]],4.6,1.1,1024,'#43230f','#fff8e6');d.position.z=.1;s.add(d);[-1.8,1.8].forEach(x=>tube(g,'#4a2a1a',.05,V(-.35+x,5.6,-1.2),V(-.35+x,6.3,-1.15)));
 env.lan=[-4.6,4.3].map(x=>{const l=grp(g,x,3.7,.75);tube(l,'#4a2a1a',.02,V(0,0),V(0,-.35));ball(l,env.lam,0,-.8,0,.42,.46,.42);cyl(l,'#f39a26',0,-.36,0,.2,.2,.08);cyl(l,'#f39a26',0,-1.24,0,.2,.2,.08);const d=decal([['밥',150,.54]],.5,.5,200,'#fff6dd');d.position.set(0,-.8,.44);l.add(d);return l});return g}
function bldg(p,x,i){const c=['#f4cf93','#ea9f7e','#bcd8c2','#f3dfbd','#a9cbe0','#f2b96b','#dcb7cf'][i%7],w=4+rnd(i)*1.1,h=5.2+rnd(i+31)*4.2,g=grp(p,x,0,-6.8);box(g,c,0,h/2,-1.5,w,h,3,.12);const ty=i%3;
 if(ty==0){const r=add(g,new T.ConeGeometry(w*.79,1.7,4),m('#c8573b'),0,h+.8,-1.5);r.rotation.y=Math.PI/4;r.scale.z=.85}else{box(g,ty==1?'#7d8fa0':'#5f7f72',0,h+.1,-1.5,w+.3,.35,3.3,.08);if(ty==1){cyl(g,'#e8b23a',w*.25,h+.95,-1.6,.55,.55,1.1);}}
 for(let y=3.4;y<h-.8;y+=1.55)for(let q=-1;q<2;q++){box(g,'#fff8ea',q*w*.29,y,.0,w*.235,1.05,.12,.04);box(g,rnd(i*7+y*3+q)>.35?env.win:env.win2,q*w*.29,y,.06,w*.19,.88,.08,.03)}
 box(g,env.win,0,1.15,.0,w-.7,1.9,.12,.04);const a=['#d3202a','#2f9168','#2a6fb0','#f39a26'][(i*3+1)%4],n=6;for(let q=0;q<n;q++){const o=box(g,q%2?'#fff8ea':a,(q-(n-1)/2)*(w-.2)/n,2.25,.5,(w-.2)/n,.09,1.2,.03);o.rotation.x=.5;}return g}
function tree3(p,x,z,s=1){const g=grp(p,x,0,z);g.scale.setScalar(s);cyl(g,'#7a4b27',0,.9,0,.13,.2,1.8,10);[[0,2.6,0,.95,'#5fa56b'],[-.6,2.1,.1,.65,'#4f955c'],[.62,2.15,.1,.68,'#6fb679'],[0,3.3,0,.6,'#83c184']].forEach(b=>ball(g,b[4],b[0],b[1],b[2],b[3]))}
function home3(p,x){const g=grp(p,x,0,-4.4);box(g,'#f8dfb0',0,2.1,-1.5,6,4.2,2.8,.12);const r=add(g,new T.CylinderGeometry(3.9,3.9,3.7,3),m('#c8573b'),0,5.1,-1.45);r.rotation.set(Math.PI/2,0,0,'XYZ');r.rotation.x=-Math.PI/2;r.scale.set(1,1,.5);
 box(g,'#fff8ea',0,1.55,-.08,2,3.1,.14,.05);box(g,'#2f7d8c',0,1.5,0,1.7,2.9,.14,.06);box(g,env.win,0,2.2,.06,1,.8,.08,.04);ball(g,'#ffd34d',.62,1.4,.12,.09);[-2.15,2.15].forEach(q=>{box(g,'#fff8ea',q,2.2,-.05,1.4,1.4,.14,.04);box(g,env.win,q,2.2,.02,1.15,1.15,.1,.03)});const d=decal([['우리집',120,.55]],1.7,.62,420,'#43230f','#fff8e6');d.position.set(0,3.55,-.02);g.add(d);box(g,'#c9b08c',0,.08,.5,2.6,.16,1.2,.04);[-1.6,1.6].forEach(q=>{cyl(g,'#c8573b',q,.3,.5,.32,.24,.6);ball(g,'#5fa56b',q,.85,.5,.42);[0,1,2].forEach(k=>ball(g,'#ffcf3e',q-.2+k*.2,.95+k%2*.2,.86,.08))})}
window.build3d=()=>{R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.setSize(1080,1920,false);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.setClearColor(0,0);cam=new T.PerspectiveCamera(30,1080/1920,1,120);
 env.win=new T.MeshStandardMaterial({color:'#a9d3df',roughness:.25,emissive:'#ffc65a',emissiveIntensity:0});env.win2=new T.MeshStandardMaterial({color:'#8fb6c8',roughness:.25});env.lam=new T.MeshStandardMaterial({color:'#d3202a',roughness:.4,emissive:'#ff3a20',emissiveIntensity:.1});
 Sc=new T.Scene;[hemi,sun,rim,env.fill]=lights(Sc);world=grp(Sc);const E=scroll(99)/120;env.E=E;
 const gx=E/2,gl=E+60;const pl=(c,z,w,y,h=.2)=>{const o=add(world,new T.BoxGeometry(gl,h,w),m(c,.9),gx,y-h/2,z);o.castShadow=false;return o};pl('#e3cfa4',-2.3,6.6,0);pl('#b89d74',1.1,.24,.02);pl('#857d7c',7.4,12.4,-.12);pl('#8bbf9c',-20,29,-.05);
 for(let x=-14;x<E+14;x+=1.5){const o=add(world,new T.BoxGeometry(.05,.012,3.7),m('#c7b084',.9),x,.004,-.8);o.castShadow=false}for(let x=-14;x<E+14;x+=3.4){const o=add(world,new T.BoxGeometry(1.7,.012,.2),m('#fff3d2',.8),x,-.11,4.2);o.castShadow=false}
 hanok(world);let i=0;for(let x=-13;x<E+16;x+=5.3){if(Math.abs(x)<8||Math.abs(x-(E+2.9))<5.4){i++;continue}bldg(world,x,i++)}
 for(let x=8.2,k=0;x<E-3;x+=5.3,k++)tree3(world,x,-3.1,.92+rnd(k)*.25);
 env.poles=[];for(let x=10.8;x<E-2;x+=10.6){const g=grp(world,x,0,-2.4);cyl(g,'#4b5560',0,2.4,0,.06,.09,4.8,10);tube(g,'#4b5560',.05,V(0,4.75),V(.6,4.9));ball(g,env.lampM||(env.lampM=new T.MeshStandardMaterial({color:'#fff3cf',emissive:'#ffd877',emissiveIntensity:0})),.7,4.8,0,.24,.18,.24)}
 const clm=env.cl=new T.MeshStandardMaterial({color:'#ffffff',roughness:1,transparent:true});for(let k=0;k<9;k++){const g=grp(world,-10+k*9,12+rnd(k)*3.5,-22);[[-1.5,0,1],[0,.5,1.4],[1.5,0,1.05],[.5,-.2,1.2]].forEach(b=>{ball(g,clm,b[0],b[1],0,b[2],b[2]*.8,b[2]).castShadow=false})}
 for(let k=0;k<8;k++){const o=ball(world,k%2?'#8bbf9c':'#9fcab0',-14+k*13,-1,-32,11,8+rnd(k)*4,6);o.castShadow=false}
 home3(world,E+2.5);env.bump=box(world,'#ffcf3e',scroll(7)/120+1.75,0,-.1,.6,.18,2.2,.08);
 // 주인공
 const rg=env.rg=grp(Sc);bike=mkBike(rg);rider=person(rg,{top:'#d3202a',trim:'#7d1018',pants:'#2f4468',shoe:'#f39a26',hair:'#2f1c14',helmet:1,band:1,scarf:'#2a6fb0',glove:'#fff3dc'});babB=babdori3(bike.bk,.56);babB.position.y=.12;babB.rotation.y=.75;
 cone=new T.Mesh(new T.ConeGeometry(1.5,5,28,1,true),new T.MeshBasicMaterial({color:'#ffe28a',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));cone.position.set(5,1.6,0);cone.rotation.z=Math.PI/2+.1;cone.scale.z=.7;rg.add(cone);
 cust=person(world,{top:'#2f9168',trim:'#1f6b4b',pants:'#7a5a86',shoe:'#d3202a',hair:'#5a3421',ph:1.3});cust.g.position.set(E+2.3,.16,-2.6);cust.g.rotation.y=-2.3;
 flyB=lunchbox(Sc);env.day={h:hemi.color.clone(),hg:hemi.groundColor.clone(),s:sun.color.clone()};
 // 상차림
 Ta=new T.Scene;lights(Ta);const tb=grp(Ta);const top=cyl(tb,M('#a9632f',{roughness:.45}),0,2.0,0,3.1,3.1,.26,72);const ed=add(tb,new T.TorusGeometry(3.08,.14,14,72),m('#7a4119',.4),0,2.03,0);ed.rotation.x=Math.PI/2;const inn=add(tb,new T.TorusGeometry(2.8,.02,8,72),m('#d29454'),0,2.135,0);inn.rotation.x=Math.PI/2;[[1.7,1.5],[-1.7,1.5],[1.7,-1.5],[-1.7,-1.5]].forEach(a=>cyl(tb,'#6b3817',a[0],.95,a[1],.17,.13,1.9));
 const fl=add(Ta,new T.CircleGeometry(30,40),new T.ShadowMaterial({opacity:.18}));fl.rotation.x=-Math.PI/2;fl.castShadow=false;
 const dish=(x,z,f)=>{const g=grp(Ta,x,2.15,z);f(g);dishes.push(g);return g};const plate=(g,r,c='#fffaf0',sx=1)=>{const o=add(g,new T.LatheGeometry([[0,0],[r*.6,0],[r*.72,.05],[r,.16],[r*.98,.2],[r*.7,.09],[0,.07]].map(a=>new T.Vector2(...a)),44),M(c,{roughness:.25,side:T.DoubleSide}));o.scale.x=sx};
 babT=dish(-1.5,1.65,g=>{const b=babdori3(g,.68);b.position.y=.34;g.userData.b=b});
 dish(1.55,1.55,g=>{add(g,new T.LatheGeometry([[0,0],[.45,0],[.7,.15],[.82,.55],[.74,.55],[.64,.3],[0,.3]].map(a=>new T.Vector2(...a)),40),M('#3b3533',{roughness:.5,side:T.DoubleSide}));cyl(g,m('#d1481f',.15),0,.42,0,.73,.73,.06,40);for(let k=0;k<12;k++){const o=add(g,new T.CapsuleGeometry(.04,.24,4,8),m(k%3?'#8b4a22':'#4f9a50'),(rnd(k)-.5)*.95,.47,(rnd(k+9)-.5)*.95);o.rotation.set(Math.PI/2,0,rnd(k+3)*6)}});
 dish(0,.35,g=>{plate(g,1.0,'#dcebf3',1.5);const f=grp(g,0,.24,0);const fm=M('#c07f3c',{roughness:.4});ball(f,fm,-.1,.04,0,1.02,.2,.37);const bl=ball(f,m('#f3d7a5',.4),-.1,-.01,.1,.95,.16,.33);[1,-1].forEach(s=>{const o=ball(f,fm,1.0,.04,s*.16,.3,.06,.12);o.rotation.y=-s*.65});[-.35,.0,.35].forEach(x=>{const o=add(f,new T.CapsuleGeometry(.03,.3,4,8),m('#6b3a17'),x,.215,.08);o.rotation.set(Math.PI/2,0,.4)});ball(f,'#ffffff',-.85,.16,.13,.075,.05,.075);ball(f,'#2b1810',-.85,.2,.14,.038);[0,1].forEach(k=>{const l=cyl(g,'#ffe14d',.95-k*.22,.22,.5+k*.06,.17,.17,.05);l.rotation.x=.3})});
 dish(-1.85,-.75,g=>{plate(g,.68);for(let k=0;k<16;k++){const o=box(g,k%3?'#d8402c':'#f6cfae',(rnd(k)-.5)*.62,.15+rnd(k+4)*.14,(rnd(k+8)-.5)*.55,.3,.05,.18,.02);o.rotation.set(rnd(k)*.7,rnd(k+2)*6,0)}});
 dish(0,-1.25,g=>{plate(g,.72);for(let k=0;k<5;k++){const o=grp(g,-.4+k*.2,.27,0);const c=cyl(o,'#ffd451',0,0,0,.2,.2,.15);c.rotation.z=Math.PI/2;c.scale.z=1.25;const s=add(o,new T.TorusGeometry(.09,.02,6,18,5),m('#e39d1c'),.08,0,0);s.rotation.y=Math.PI/2;ball(o,'#2f9168',.085,.08,.05,.02)}});
 dish(1.85,-.75,g=>{plate(g,.68);for(let k=0;k<26;k++){const o=add(g,new T.CapsuleGeometry(.028,.3,4,7),m(k%4?'#3f8f4c':'#7cc76d'),(rnd(k+40)-.5)*.6,.16+rnd(k+4)*.17,(rnd(k+80)-.5)*.5);o.rotation.set(1.3+rnd(k)*.5,rnd(k+1)*3,rnd(k+2)*6)}for(let k=0;k<9;k++)ball(g,'#fff0c0',(rnd(k+20)-.5)*.5,.35,(rnd(k+30)-.5)*.4,.025)});
 dish(.05,2.0,g=>{[.0,.1].forEach(z=>{const o=tube(g,'#d7dce1',.028,V(-.65,.04,z),V(.65,.04,z))});tube(g,'#d7dce1',.03,V(-.3,.04,.3),V(.65,.04,.3));ball(g,'#e4e8ec',-.45,.05,.3,.22,.04,.14)});
 const mk=(o,x)=>{const q=person(Ta,o);q.g.position.set(x,0,-3.15);q.g.rotation.y=-Math.PI/2;return q};
 custT=mk({top:'#2f9168',trim:'#1f6b4b',pants:'#7a5a86',shoe:'#d3202a',hair:'#5a3421',ph:1.3},1.25);riderT=mk({top:'#d3202a',trim:'#7d1018',pants:'#2f4468',shoe:'#f39a26',hair:'#2f1c14',helmet:1,band:1,scarf:'#2a6fb0',glove:'#fff3dc'},-1.25);env.sp=limb(Ta,'#d7dce1',.03);env.spb=ball(Ta,'#e4e8ec',0,0,0,.15,.05,.1)};
function shoot(sc,x,y,z,tx,ty,tz){cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);R.render(sc,cam)}
function setRider(t,s,v,k={}){const r=s/120;const f=bike.tick(r),bob=Math.sin(r*1.24)*.035*v,y=bob;const stop=1-v,w=ss(t,14.35,14.7)*(k.wave||0);
 const hand=V(.7,3.1,-.62).lerp(V(.78+Math.sin(t*14)*.14,4.6,-1.05),w);
 rider.pose({t,hip:V(-.72,2.86+y),chest:V(-.42,4.2+y),hands:[V(.7,3.1,.62),hand],feet:f.map(p=>p.add(V(.06,.17,0))),yaw:(k.yaw??.55)+Math.sin(t*1.3)*.08,pitch:-.03+Math.sin(r*1.24)*.015*v,wind:.12+.88*v,open:k.open??0,elbow:[V(-.3,-1,.7),V(-.3+w*.5,-1,-.7)]});babB.userData.tick(t);babB.position.y=.12+Math.abs(Math.sin(r*1.24))*.06*v+(k.hop||0)*.9}
ride=t=>{const s=scroll(t),v=cl((scroll(t+.02)-scroll(t-.02))/.04/560),n=ss(t,8,11.2);sky(n,t);world.visible=true;world.position.x=-s/120;
 const hd=t-7.0,hop=hd>0&&hd<.42?Math.sin(hd/.42*Math.PI)*.36:0;setRider(t,s,v,{wave:1,hop,open:Math.max(ss(t,2.2,2.4)*(1-ss(t,3.6,3.9)),ss(t,4.6,4.9)*(.65+.25*Math.sin(t*5))*(1-ss(t,8,8.3)),ss(t,13.9,14.3)*.9,hop*2.5),yaw:t>13.7?lerp(.55,.85,ss(t,13.7,14.3)):t<2.3?lerp(.55,.95,ss(t,.5,1)*(1-ss(t,2.1,2.4))):.55});
 const br=t>13.6&&t<14.8?Math.sin((t-13.6)/1.2*Math.PI)*-.05:0;env.rg.position.set(-.1,hop,0);env.rg.rotation.z=br+(hop?.07*Math.cos(hd/.42*Math.PI):0);
 bike.ld.rotation.z=(ss(t,.8,1.2)*(1-ss(t,2.1,2.28))+ss(t,14.75,15.1))*1.9;
 const q=cl((t-1.15)/1.0);flyB.visible=t>1.15&&t<2.2;flyB.position.set(lerp(-3.1,-1.95,q),lerp(1.5,2.9,q)+Math.sin(q*Math.PI)*2.7,lerp(-4.2,0,ss(q,0,1)));flyB.rotation.set(0,q*Math.PI*2,q*Math.PI*2);flyB.scale.setScalar(1.25*(q>.9?lerp(1,.8,(q-.9)*10):1));
 const wv=ss(t,13.2,13.6);cust.g.visible=t>11;cust.pose({t,hip:V(0,2.15+Math.abs(Math.sin(t*6))*.07*wv),chest:V(.02,3.6),hands:[V(.3,4.25,1.42+Math.sin(t*14)*.16),V(.25,2.5,-.72)],feet:[V(.05,.12,.27),V(.05,.12,-.27)],yaw:-.25,open:.85*wv,elbow:[V(0,-1,.8),V(-.4,-1,-.4)]});
 // 낮과 밤
 const C=(a,b)=>new T.Color(a).lerp(new T.Color(b),n),du=Math.sin(cl((t-8)/3.2)*Math.PI);hemi.color.copy(C('#fff6e4','#7d8ee0')).lerp(new T.Color('#ffb68a'),du*.5);hemi.groundColor.copy(C('#e6cdb6','#6a628f'));env.fill.intensity=lerp(1,1.15,n);env.fill.color.copy(C('#fff4e6','#ffe2bd'));hemi.intensity=lerp(1.7,1.35,n);sun.color.copy(C('#fff0d2','#a9b8ff')).lerp(new T.Color('#ff9a5c'),du*.6);sun.intensity=lerp(1.9,1.0,n);env.win.emissiveIntensity=1.25*cl((n-.35)/.4);env.lam.emissiveIntensity=.1+.7*n;if(env.lampM)env.lampM.emissiveIntensity=1.6*n;env.cl.opacity=lerp(.97,.28,n);bike.lh.material.emissiveIntensity=.2+1.6*n;cone.material.opacity=.17*ss(n,.7,1);
 const a=lerp(lerp(.30,.62,ss(t,4,7.5)),.34,ss(t,11.6,14))+Math.sin(t*.6)*.03,D=lerp(21.6,22.6,ss(t,13,14.4)),cy=lerp(4.4,5.2,ss(t,4,8));shoot(Sc,Math.sin(a)*D,cy,Math.cos(a)*D,lerp(.05,.62,ss(t,13,14.4)),3.68,0);g.drawImage(R.domElement,0,0);
 if(v>.8)for(let i=0;i<6;i++){const x=1300-wrap(t*1900+i*457,1900),y=620+rnd(i)*760;ln([[x,y],[x+150+rnd(i+4)*100,y]],6,'rgba(255,255,255,.5)')}
 if(t>2.16&&t<2.7){const z=(t-2.16)/.54;for(let i=0;i<9;i++){const b=i*TAU/9;ln([[250+Math.cos(b)*(130+z*90),1010+Math.sin(b)*(130+z*90)],[250+Math.cos(b)*(160+z*130),1010+Math.sin(b)*(160+z*130)]],11*(1-z)+.1,'#ffd34d')}}
 if(t>3.0&&t<4.3)at(850,820,pop(t,3.0,.3)*(1-ss(t,4.1,4.3)),.08+Math.sin(t*40)*.02,()=>tx('따르릉!',0,0,92,OR,{st:INK,sw:16}));
 cap(t,-1,2.3,'광주 쌍촌동 맛있는밥집','주문 들어왔어요!');cap(t,2.4,4.6,'쏙! 담았어요',null,130);cap(t,4.8,8.3,'매일 새로 짓는 밥','따끈하게 달려요!');cap(t,8.6,13.4,'배달·포장 주문은','아침 8시~새벽 5시',116);cap(t,13.7,15.7,'도착했어요!',null,140)};
table=(t,T0)=>{const u=t-T0;g.fillStyle='#f9e2b4';g.fillRect(0,0,W,H);for(let i=0;i<24;i++){g.fillStyle='rgba(243,154,38,.13)';g.beginPath();g.moveTo(540,900);const a=i*TAU/24+t*.12;g.lineTo(540+2000*Math.cos(a),900+2000*Math.sin(a));g.lineTo(540+2000*Math.cos(a+TAU/48),900+2000*Math.sin(a+TAU/48));g.fill()}
 dishes.forEach((d,i)=>{const p=pop(u,[.35,.6,.85,1.1,1.3,1.5,.85][i],.42);d.visible=p>0;d.scale.setScalar(Math.max(.001,p));d.position.y=2.15+(1-cl(p))*1.2});babT.userData.b.userData.tick(t);
 const e=u>2.2,bite=e?(Math.sin((u-2.2)*4.2-1.57)+1)/2:0;const hh=V(1.15,2.75,-.5).lerp(V(1.02,3.42,-.44),bite);
 const base={hip:V(0,1.75),feet:[V(.9,.12,.3),V(.9,.12,-.3)]};
 custT.pose({t,...base,chest:V(.1,3.1),hands:[V(1.15,2.45,.6),hh],yaw:.05*Math.sin(t*2),pitch:-.05+.05*Math.sin(t*4),open:e?.35+.6*bite:.8,happy:e&&bite<.35,elbow:[V(-.2,-1,.8),V(-.2,-1,-.9)]});
 const th=ss(u,1.9,2.3);riderT.pose({t,...base,chest:V(.1,3.1),hands:[V(1.15,2.45,.55).lerp(V(.95,3.5+Math.sin(t*7)*.05,1.0),0),V(1.1,2.45,-.6).lerp(V(.85,3.45+Math.sin(t*7)*.05,-1.2),th)],yaw:lerp(0,.3,th),open:.85*th,pitch:Math.sin(t*3.5)*.03,elbow:[V(-.2,-1,.8),V(-.2,-1,-1)]});
 const wq=custT.g.localToWorld(hh.clone());const tip=custT.g.localToWorld(hh.clone().add(V(-.12,.12,.42)));env.sp.set(wq,tip);env.spb.position.copy(tip);
 const a=Math.sin(u*.5-.9)*.13;shoot(Ta,Math.sin(a)*21,14,Math.cos(a)*21,0,2.7,0);g.drawImage(R.domElement,0,0);
 const pj=(x,y,z)=>{const p=V(x,y,z).project(cam);return[540+p.x*540,960-p.y*960]};if(u>1)steam(...pj(1.55,2.8,1.5),t,170);if(u>1.4)steam(...pj(0,2.6,.15),t,120)};
mini=(t,T0,y,sc)=>{const u=t-T0,x=lerp(-420,540,ss(u,0,1.3)),s=u*430;world.visible=flyB.visible=false;env.rg.position.set(0,0,0);env.rg.rotation.z=0;bike.ld.rotation.z=0;cone.material.opacity=0;hemi.color.set('#fff6e4');hemi.groundColor.set('#e6cdb6');hemi.intensity=1.8;sun.color.set('#fff0d2');sun.intensity=1.9;env.fill.intensity=1;env.fill.color.set('#fff4e6');bike.lh.material.emissiveIntensity=.2;setRider(t,s,1,{yaw:.75,open:.8});
 R.setViewport(0,0,720,1280);R.setScissor(0,0,720,1280);R.setScissorTest(true);const a=.45;shoot(Sc,Math.sin(a)*22,4.6,Math.cos(a)*22,0,3.0,0);R.setScissorTest(false);R.setViewport(0,0,1080,1920);
 const k=sc*1.52;el(x,y+4,230*sc/.5,16,'rgba(60,20,10,.25)');const gy=640+(3.0/11.79)*1280;g.drawImage(R.domElement,6,646,708,1268,x-354*k,y-(gy-6)*k,708*k,1268*k)};

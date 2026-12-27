const W=1080,H=1920,c=document.getElementById('c'),g=c.getContext('2d');
const INK='#43230f',RED='#d3202a',CREAM='#fdf6e6',GREEN='#2f9168',BLUE='#2a6fb0',OR='#f39a26';
const TAU=Math.PI*2,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ss=(t,a,b)=>{const x=cl((t-a)/(b-a));return x*x*(3-2*x)};
const pop=(t,a,d=.45)=>{const x=cl((t-a)/d);if(x<=0)return 0;const s=1.9;const y=x-1;return 1+(s+1)*y*y*y+s*y*y};
const rnd=n=>{const x=Math.sin(n*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const mix=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));const A=p(a),B=p(b);return'#'+A.map((v,i)=>Math.round(lerp(v,B[i],t)).toString(16).padStart(2,'0')).join('')};
const cache={};const P=d=>cache[d]||(cache[d]=new Path2D(d));
function sh(p,fill,lw=6,st=INK){if(typeof p==='string')p=P(p);if(fill){g.fillStyle=fill;g.fill(p)}if(lw){g.lineWidth=lw;g.strokeStyle=st;g.stroke(p)}}
function el(x,y,rx,ry,f,lw=0,rot=0,st=INK){g.beginPath();g.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),rot,0,TAU);if(f){g.fillStyle=f;g.fill()}if(lw){g.lineWidth=lw;g.strokeStyle=st;g.stroke()}}
function rr(x,y,w,h,r,f,lw=0,st=INK){g.beginPath();g.roundRect(x,y,w,h,r);if(f){g.fillStyle=f;g.fill()}if(lw){g.lineWidth=lw;g.strokeStyle=st;g.stroke()}}
function ln(pts,w,col){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.lineWidth=w;g.strokeStyle=col;g.stroke()}
function at(x,y,s,r,f){g.save();g.translate(x,y);g.rotate(r||0);if(Array.isArray(s))g.scale(...s);else g.scale(s,s);f();g.restore()}
function tx(s,x,y,size,col,o={}){g.font=`${size}px Jua`;g.textAlign=o.al||'center';g.textBaseline='middle';if(o.st){g.lineJoin='round';g.lineWidth=o.sw||16;g.strokeStyle=o.st;g.strokeText(s,x,y)}g.fillStyle=col;g.fillText(s,x,y)}
g.lineCap='round';g.lineJoin='round';

/* ---------- 펠리컨 ---------- */
function wheel(x,y,a){el(x,y,150,150,null,22);el(x,y,136,136,null,5,0,'#f3e7cf');
 for(let i=0;i<14;i++){const b=a+i*TAU/14;ln([[x+Math.cos(b+.35)*14,y+Math.sin(b+.35)*14],[x+Math.cos(b)*133,y+Math.sin(b)*133]],2.5,'#a08a72')}
 el(x,y,17,17,OR,5);const b=a+.2;el(x+Math.cos(b)*92,y+Math.sin(b)*92,13,8,'#ffd34d',3,b)}
function leg(hx,hy,px,py,far){const L1=178,L2=190,dx=px-hx,dy=py-hy,d=Math.min(Math.hypot(dx,dy),L1+L2-1);
 const a=Math.atan2(dy,dx)-Math.acos((L1*L1+d*d-L2*L2)/(2*L1*d));const kx=hx+Math.cos(a)*L1,ky=hy+Math.sin(a)*L1;
 const col=far?'#d2781a':OR;ln([[hx,hy],[kx,ky],[px-8,py-10]],32,INK);ln([[hx,hy],[kx,ky],[px-8,py-10]],20,col);
 at(px,py-6,1,.05,()=>{sh('M-34,-10 C-20,-22 0,-20 14,-10 L58,4 C62,12 54,16 46,14 L30,12 L16,16 L0,12 L-26,12 C-40,10 -42,-2 -34,-10Z',col,6)});
 if(!far)el(hx+Math.cos(a)*34,hy+Math.sin(a)*34,62,40,'#fffdf7',0,a);}
function babdori(t,s=1,mood=0){ // 밥돌이
 g.save();g.scale(s,s);
 const w=Math.sin(t*9)*3;
 const blobs=[[-58,-52,40],[58,-52,40],[-38,-98,42],[38,-98,42],[0,-72,56],[0,-136+w,38]];
 blobs.forEach(b=>el(b[0],b[1],b[2],b[2],null,10));blobs.forEach(b=>el(b[0],b[1],b[2],b[2],'#fffefa'));
 el(-30,-122,5,8,'#eee3cf',0,.5);el(44,-112,5,8,'#eee3cf',0,-.5);el(8,-152+w,5,8,'#eee3cf',0,.9);
 const bl=(t%2.7)<.12?.12:1;el(-26,-72,9,12*bl,INK);el(26,-72,9,12*bl,INK);if(bl>.5){el(-23,-76,3.5,3.5,'#fff');el(29,-76,3.5,3.5,'#fff')}
 el(-50,-54,13,8,'#ff9e95');el(50,-54,13,8,'#ff9e95');
 if(mood)sh('M-15,-56 L15,-56 C15,-32 -15,-32 -15,-56Z','#b8232a',4);else{g.beginPath();g.arc(0,-60,12,.2,Math.PI-.2);g.lineWidth=5;g.strokeStyle=INK;g.stroke()}
 sh('M-104,-38 L104,-38 C100,26 62,58 34,62 L34,74 L-34,74 L-34,62 C-62,58 -100,26 -104,-38Z','#8a4b23',7);
 g.fillStyle=RED;g.fillRect(-97,-26,194,16);g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.ellipse(-60,14,12,28,.3,0,TAU);g.fill();
 g.restore()}
function lunch(s=1){g.save();g.scale(s,s);rr(-62,-40,124,80,14,RED,7);rr(-68,-52,136,26,12,'#8a4b23',7);sh('M-14,-52 C-30,-84 -4,-84 0,-58 C4,-84 30,-84 14,-52Z',OR,5);tx('밥',0,12,48,'#fff');g.restore()}
function head(o,b,t,look){ // 머리 원점
 const bl=((t+2)%3.1)<.13;
 // 부리 아래(주머니)
 g.save();g.translate(38,8);g.rotate(o*.30);
 const B=b*62+Math.sin(t*11)*b*4,p=new Path2D(`M0,2 C100,12 200,20 292,30 C268,${58+B*.3} 210,${98+B} 130,${104+B} C60,${106+B} 6,${84+B*.5} -6,48 Z`);
 if(o>.25)sh('M0,4 C100,-26 200,-10 292,30 C200,40 90,40 0,4Z','#c4513d',6);
 sh(p,'#ffc053',7);g.save();g.clip(p);el(150,120+B,140,46,'rgba(232,130,30,.38)');
 if(b>.3){g.globalAlpha=.26*b;rr(80,42+B*.35,112,72,14,'#8a2b10');g.globalAlpha=1}
 for(let i=0;i<4;i++){g.beginPath();g.moveTo(30+i*52,30);g.quadraticCurveTo(24+i*52,70,50+i*46,100+B);g.lineWidth=4;g.strokeStyle='rgba(190,95,15,.35)';g.stroke()}g.restore();sh(p,null,7);g.restore();
 // 윗부리
 g.save();g.translate(38,4);g.rotate(-o*.62);sh('M-6,-26 C90,-26 210,-8 304,14 C326,20 326,52 306,48 C298,46 296,38 286,34 C190,24 90,18 -4,14Z',OR,7);
 ln([[20,-6],[150,4],[262,20]],5,'rgba(255,230,160,.9)');sh('M296,14 C326,20 326,52 306,48 C298,46 296,38 288,34Z',RED,5);g.restore();
 // 머리
 el(0,0,62,60,'#fffdf7');g.beginPath();g.arc(0,0,62,.75,Math.PI*1.95);g.lineWidth=7;g.strokeStyle=INK;g.stroke();
 sh('M8,-20 C30,-36 58,-26 60,-6 C60,14 40,24 22,18 C6,12 0,-8 8,-20Z','#ffd77a',0);
 if(bl)ln([[18,-4],[42,-4]],7,INK);else{el(31,-5,13,15,INK);el(35+look*2,-10,5,5,'#fff');el(27,1,2.5,2.5,'#fff')}
 el(-4,26,17,10,'#ffb3a3');
 // 안전모
 ln([[-34,-24],[-18,52]],6,INK);
 sh('M-70,-18 C-74,-86 -30,-108 10,-102 C48,-96 66,-68 66,-36 C30,-40 -20,-34 -70,-18Z',RED,7);sh('M-28,-99 C-34,-70 -34,-50 -30,-30 L-8,-34 C-14,-60 -10,-80 -4,-103Z','#fff',5);sh('M44,-42 C66,-44 90,-38 98,-28 C86,-26 60,-30 44,-34Z',RED,6);
 g.save();g.beginPath();g.ellipse(30,-68,17,20,0,0,TAU);g.fillStyle='#fff';g.fill();g.restore();tx('밥',30,-66,26,RED);
}
function pelican(t,k={}){ // 원점: 바퀴 축 가운데 높이, 땅은 y=150
 const roll=k.roll||0,o=k.open||0,b=k.bulge||0,v=k.v??1,ped=roll*.62;
 const bob=Math.sin(ped*2)*5*v,B=[-30,25],pr=58;
 const pf=[B[0]+Math.cos(ped)*pr,B[1]+Math.sin(ped)*pr],pb=[B[0]-Math.cos(ped)*pr,B[1]-Math.sin(ped)*pr];
 if(!k.noShadow)el(0,160,390,20,'rgba(50,25,10,.22)');
 leg(-62,-282+bob,...pb,true);ln([B,pb],14,INK);rr(pb[0]-26,pb[1]-2,52,13,5,INK);
 wheel(-230,0,roll);wheel(230,0,roll);
 // 뒤 짐상자
 ln([[-230,0],[-300,-165]],10,INK);ln([[-345,-168],[-120,-168]],14,INK);
 // 차체
 const fr=[[[-230,0],[B[0],B[1]]],[[-230,0],[-92,-178]],[[B[0],B[1]],[-100,-205]],[[B[0],B[1]],[178,-140]],[[-92,-178],[168,-190]]];
 fr.forEach(f=>ln(f,26,INK));fr.forEach(f=>ln(f,15,GREEN));
 g.beginPath();g.moveTo(160,-240);g.lineTo(184,-130);g.quadraticCurveTo(196,-60,230,0);g.lineWidth=26;g.strokeStyle=INK;g.stroke();g.lineWidth=15;g.strokeStyle=GREEN;g.stroke();
 ln([[-100,-200],[-108,-232]],14,INK);sh('M-170,-250 C-120,-262 -70,-254 -44,-240 C-62,-226 -110,-222 -160,-226Z','#5b3218',6);
 at(-240,-250,1,0,()=>{rr(-108,-78,170,156,14,RED,7);g.fillStyle='#b01620';g.fillRect(-104,48,162,26);rr(-114,-92,182,30,12,'#b01620',7);tx('맛있는',-46,-14,37,'#fff');tx('밥집',-46,27,44,'#ffe08a')});
 el(B[0],B[1],36,36,OR,7);el(B[0],B[1],13,13,CREAM,5);
 g.save();g.translate(0,bob);
 // 꼬리+몸+목
 const flap=Math.sin(t*10)*4*v;
 const body='M-262,-352 C-220,-420 -150,-505 -20,-505 C66,-505 98,-446 78,-384 C52,-292 -20,-238 -100,-238 C-180,-238 -214,-290 -262,-352Z';
 const tail=`M-196,-410 C-260,-420 -310,${-446+flap} -338,${-440+flap} C-330,-418 -322,-408 -312,-402 C-332,-398 -340,-390 -346,-380 C-326,-370 -310,-366 -296,-364 C-300,-356 -300,-350 -300,-344 C-260,-330 -220,-330 -190,-340Z`;
 const neck=()=>{g.beginPath();g.moveTo(6,-430);g.bezierCurveTo(140,-478,140,-560,82,-610);g.bezierCurveTo(30,-655,46,-712,100,-722)};
 sh(new Path2D(tail),'#fffdf7',7);
 g.lineWidth=14;g.strokeStyle=INK;g.stroke(P(body));neck();g.lineWidth=98;g.stroke();
 g.fillStyle='#fffdf7';g.fill(P(body));neck();g.lineWidth=84;g.strokeStyle='#fffdf7';g.stroke();
 g.save();g.clip(P(body));el(-90,-215,190,70,'rgba(222,190,150,.42)');g.restore();
 // 목도리
 const fl=i=>Math.sin(t*13-i*1.2)*12*v;
 const sc=new Path2D(`M52,-560 C0,${-560+fl(1)} -50,${-600+fl(2)} -128,${-576+fl(3)*1.4} L-120,${-530+fl(3)*1.4} C-60,${-556+fl(2)} 0,${-520+fl(1)} 60,-524Z`);sh(sc,'#2a6fb0',7);
 sh('M48,-572 C80,-546 120,-540 154,-552 C166,-536 164,-514 152,-506 C110,-496 70,-508 44,-530Z','#2a6fb0',7);
 // 머리
 at(100,-730,1,(k.tilt||0)+Math.sin(ped*2+.8)*.018*v,()=>head(o,b,t,k.look||0));
 g.restore();
 leg(-52,-276+bob,...pf,false);ln([B,pf],14,INK);rr(pf[0]-26,pf[1]-2,52,13,5,INK);
 // 앞바구니와 밥돌이
 if(!k.noBab)at(300,-256+Math.abs(Math.sin(ped*2))*-9*v-(k.babUp||0),1,Math.sin(ped)*.05*v,()=>babdori(t,.72,1));
 sh('M222,-250 L380,-250 L362,-140 L238,-140Z','#c98b4b',7);for(let i=1;i<4;i++)ln([[224+i*3,-250+i*28],[378-i*4,-250+i*28]],4,'#8a5523');for(let i=1;i<5;i++)ln([[222+i*32,-250],[238+i*25,-140]],4,'#8a5523');ln([[218,-250],[384,-250]],13,INK);ln([[180,-160],[238,-170]],11,INK);
 // 손잡이
 g.beginPath();g.moveTo(160,-240);g.quadraticCurveTo(156,-296,108,-296);g.lineWidth=16;g.strokeStyle=INK;g.stroke();el(172,-292,15,12,'#ffd34d',5);
 // 날개
 g.save();g.translate(0,bob);sh('M-150,-452 C-90,-492 -10,-470 34,-416 C66,-376 104,-338 142,-312 C150,-298 138,-284 122,-288 C126,-272 108,-264 94,-274 C92,-258 74,-254 60,-266 C-10,-300 -110,-330 -168,-400 C-180,-420 -170,-440 -150,-452Z','#fffdf7',7);
 g.beginPath();g.moveTo(-120,-410);g.quadraticCurveTo(-50,-380,10,-330);g.moveTo(-90,-440);g.quadraticCurveTo(-20,-410,36,-344);g.lineWidth=5;g.strokeStyle='#d9c3a3';g.stroke();
 sh('M60,-266 C74,-254 92,-258 94,-274 C108,-264 126,-272 122,-288 C138,-284 150,-298 142,-312 C128,-322 116,-332 104,-342 C92,-316 74,-294 44,-276Z','#5a4a42',6);g.restore();
 if(k.light){g.save();g.globalCompositeOperation='screen';const gr=g.createLinearGradient(380,0,800,0);gr.addColorStop(0,`rgba(255,226,140,${.75*k.light})`);gr.addColorStop(1,'rgba(255,226,140,0)');g.fillStyle=gr;g.beginPath();g.moveTo(388,-178);g.lineTo(820,-330);g.lineTo(820,150);g.closePath();g.fill();g.restore()}
 sh('M366,-196 L392,-206 L392,-154 L366,-164Z','#ffe28a',6);
}
/* ---------- 배경 ---------- */
const GY=1480;
function sky(n,t){ // n 0 아침 .5 노을 1 밤
 const k=[['#bfe3ea','#fdf1d3'],['#f3a06a','#ffe0a6'],['#5d4a8c','#f2a48c'],['#1c2a55','#4a4c86']];const i=n<.45?0:n<.72?1:2,f=n<.45?n/.45:n<.72?(n-.45)/.27:(n-.72)/.28;
 const gr=g.createLinearGradient(0,0,0,GY);gr.addColorStop(0,mix(k[i][0],k[i+1][0],f));gr.addColorStop(1,mix(k[i][1],k[i+1][1],f));g.fillStyle=gr;g.fillRect(0,0,W,H);
 const night=cl((n-.6)/.4);if(night>0){for(let i=0;i<70;i++){g.globalAlpha=night*(.45+.5*Math.sin(t*3+i));el(rnd(i)*W,rnd(i+99)*1000,2+rnd(i+7)*3,2+rnd(i+7)*3,'#fff3c9')}g.globalAlpha=1}
 const sy=lerp(640,1500,cl(n/.62));if(n<.7){el(170,sy,95,95,'rgba(255,236,170,.5)');el(170,sy,70,70,mix('#ffd75e','#ff7d3a',cl(n*2)))}
 if(n>.55){const my=lerp(1100,620,cl((n-.55)/.45));el(170,my,92,92,'rgba(255,245,200,.16)');el(170,my,66,66,'#fff0bd');el(150,my-14,11,11,'#ecd793');el(188,my+18,15,15,'#ecd793')}}
const nt=(a,b,n)=>mix(a,b,cl((n-.35)/.55));
function cloud(x,y,s,n){g.save();g.globalAlpha=lerp(.95,.22,cl(n*1.2));g.translate(x,y);g.scale(s,s);[[-70,0,46],[0,-26,62],[70,0,44],[20,10,52],[-30,12,48]].forEach((b,i)=>{if(!i)g.beginPath();g.moveTo(b[0]+b[2],b[1]);g.ellipse(b[0],b[1],b[2],b[2]*.8,0,0,TAU)});g.fillStyle='#fff';g.fill();g.restore()}
const wrap=(x,w)=>((x%w)+w)%w;
function hills(s,n){g.fillStyle=nt('#a9cfb8','#2c3a68',n);g.beginPath();g.moveTo(0,GY);for(let x=0;x<=W;x+=20){const u=(x+s*.06)/230;g.lineTo(x,1040-150*Math.exp(-(((x+s*.06-720)/330)**2))-40*Math.sin(u)-24*Math.sin(u*2.3+1))}g.lineTo(W,GY);g.fill();
 g.fillStyle=nt('#8bbf9c','#25315a',n);g.beginPath();g.moveTo(0,GY);for(let x=0;x<=W;x+=20){const u=(x+s*.12)/160;g.lineTo(x,1180-34*Math.sin(u)-18*Math.sin(u*1.9))}g.lineTo(W,GY);g.fill()}
const BC=['#f4d9a8','#e9b79a','#cfe0cf','#f2e3c8','#bcd3df','#eec98a'];
function building(i,x,n){const w=250+rnd(i)*90,h=330+rnd(i+31)*250,y=GY-40-h,lit=cl((n-.45)/.3);const f=nt(BC[wrap(i*5+2,6)],'#3a3f70',n);
 g.fillStyle=f;g.fillRect(x,y,w,h+40);
 const ty=wrap(i,3);const rf=nt(ty==0?'#c8573b':ty==1?'#6d7f8f':'#4f6f63','#23284f',n);
 if(ty==0){g.fillStyle=rf;g.beginPath();g.moveTo(x-24,y+6);g.quadraticCurveTo(x+20,y-10,x+44,y-74);g.lineTo(x+w-44,y-74);g.quadraticCurveTo(x+w-20,y-10,x+w+24,y+6);g.fill()}else{g.fillStyle=rf;g.fillRect(x-10,y-20,w+20,26);if(ty==1){g.fillRect(x+w-90,y-80,58,60);g.fillStyle=nt('#e8b23a','#6a5a3a',n);g.fillRect(x+w-84,y-72,46,36)}}
 for(let r=0;r<Math.floor((h-170)/110);r++)for(let q=0;q<3;q++){const on=rnd(i*17+r*3+q)>.4;g.fillStyle=on&&lit>0?mix('#8fb6c4','#ffd873',lit):nt('#8fb6c4','#2a3060',n);g.fillRect(x+30+q*(w-60)/3,y+38+r*110,(w-60)/3-22,62)}
 const aw=[RED,GREEN,BLUE,OR][wrap(i*3+1,4)],ay=GY-150;g.fillStyle=lit>0?mix('#dcebec','#ffcf6b',lit):'#dcebec';g.fillRect(x+24,ay+30,w-48,120);
 const m=6,sw=(w-20)/m;for(let q=0;q<m;q++){g.fillStyle=nt(q%2?'#fff8ea':aw,q%2?'#8d8fb5':mix(aw,'#20254c',.45),n);g.beginPath();g.roundRect(x+10+q*sw,ay-18,sw,58,[0,0,16,16]);g.fill()}}
function tree(x,s,n){g.fillStyle=nt('#7a4b27','#2c2342',n);g.fillRect(x-10*s,GY-190*s,20*s,190*s);[[0,-280,96],[-60,-220,70],[62,-215,72]].forEach(b=>el(x+b[0]*s,GY+b[1]*s,b[2]*s,b[2]*s,nt('#5fa56b','#27466a',n)));el(x-22*s,GY-306*s,40*s,34*s,nt('#83c184','#35587c',n))}
function shop(x,t){ // 가게 앞
 g.save();g.translate(x,0);
 g.fillStyle='#f7e6c4';g.fillRect(-20,800,1100,GY-800);g.fillStyle='#8a5a33';[-20,300,690,1040].forEach(a=>g.fillRect(a,800,34,GY-800));g.fillRect(-20,960,1100,20);
 // 기와지붕
 sh('M-120,812 C-40,800 30,700 60,600 L1000,600 C1030,700 1100,800 1180,812 C1160,850 1110,850 1080,838 L-20,838 C-60,850 -100,850 -120,812Z','#3f4a55',8);
 for(let i=0;i<17;i++){const a=70+i*58,b=-60+i*75;g.beginPath();g.moveTo(a,608);g.quadraticCurveTo(lerp(a,b,.4),740,b,826);g.lineWidth=7;g.strokeStyle='#5d6b78';g.stroke()}
 for(let i=0;i<16;i++)el(-24+i*74,836,24,20,'#56636f',6);
 rr(44,574,972,42,20,'#2f3841',7);
 // 창문
 rr(60,1000,230,250,8,'#fff3cf',8);ln([[175,1000],[175,1250]],8,INK);ln([[60,1125],[290,1125]],6,INK);
 rr(740,1000,280,480,8,'#fff3cf',8);ln([[880,1000],[880,1480]],10,INK);for(let i=1;i<5;i++)ln([[740,1000+i*70],[1020,1000+i*70]],4,'#a57a4c');
 rr(350,1010,320,470,8,'#d8a869',8);
 // 간판
 at(278,700,1,-.015,()=>{rr(-236,-72,472,144,20,'#fff9ec',10);tx('맛있는밥집',0,4,88,INK)});
 g.fillStyle=RED;[90,860].forEach((a,i)=>at(a+ (i?80:0),900,1,Math.sin(t*2+i)*.06,()=>{ln([[0,-60],[0,-34]],6,INK);el(0,6,40,44,RED,7);g.fillStyle=OR;g.fillRect(-18,-40,36,10);g.fillRect(-18,44,36,10);tx('밥',0,8,40,'#fff')}));
 g.restore()}
function house(x,n){g.save();g.translate(x,0);rr(-10,820,520,660,10,'#f3dcb2',8);sh('M-60,840 L250,620 L570,840Z','#c8573b',8);rr(150,1070,230,410,[16,16,0,0],'#2f7d8c',9);el(345,1290,13,13,'#ffd34d',5);rr(205,1120,120,110,12,'#ffe49a',7);rr(150,930,230,84,14,'#fff9ec',7);tx('우리집',265,974,54,INK);g.restore()}
function street(s,n,t){sky(n,t);for(let i=0;i<4;i++)cloud(wrap(i*420-s*.05+60,1700)-250,620+i%2*150+rnd(i)*60,1+rnd(i+3)*.4,n);hills(s,n);
 const S=s*.62;for(let i=Math.floor((S-500)/350);i*350<S+W+100;i++){building(i,i*350-S,n)}
 g.fillStyle=nt('#e6d3ae','#4d4a72',n);g.fillRect(0,GY-46,W,70);
 for(let i=Math.floor((s*.85-300)/640);i*640<s*.85+W+300;i++)tree(i*640-s*.85+120,1,n);
 if(s<1700)shop(-s*1,t)}
function road(s,n){g.fillStyle=nt('#d8c39b','#454268',n);g.fillRect(0,GY-22,W,60);g.fillStyle=nt('#a8906a','#34315a',n);g.fillRect(0,GY+30,W,12);
 g.fillStyle=nt('#8d8583','#2b2b4c',n);g.fillRect(0,GY+42,W,H);g.fillStyle=nt('#fff3d2','#c9b987',n);for(let i=0;i<5;i++){const x=wrap(i*340-s*1.15,1700)-280;g.beginPath();g.moveTo(x+20,GY+190);g.lineTo(x+200,GY+190);g.lineTo(x+186,GY+214);g.lineTo(x,GY+214);g.fill()}
 for(let i=Math.floor((s-40)/90);i*90<s+W;i++){g.fillStyle='rgba(60,35,15,.12)';g.fillRect(i*90-s,GY-22,4,52)}}
/* ---------- 자막 ---------- */
function cap(t,a,b,l1,l2,big=1){if(t<a||t>b)return;const s=pop(t,a,.4),o=1-ss(t,b-.22,b);g.save();g.globalAlpha=cl(s)*o;at(540,300,lerp(.7,1,s),0,()=>{
  if(l2){tx(l1,0,-66,68,INK,{st:'#fffaf0',sw:22});tx(l2,0,40,big>1?big:112,RED,{st:'#fffaf0',sw:28})}else tx(l1,0,0,big>1?big:124,RED,{st:'#fffaf0',sw:30})});g.restore()}
/* ---------- 상차림 ---------- */
function dish(x,y,s,f){if(s<=0)return;at(x,y,s,0,f)}
function steam(x,y,t,h=120){g.lineWidth=10;for(let i=-1;i<2;i++){g.beginPath();for(let q=0;q<=12;q++){const u=q/12;const X=x+i*34+Math.sin(u*5-t*4+i)*12*u,Y=y-u*h;q?g.lineTo(X,Y):g.moveTo(X,Y)}const gr=g.createLinearGradient(0,y,0,y-h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.4,'rgba(255,255,255,.75)');gr.addColorStop(1,'rgba(255,255,255,0)');g.strokeStyle=gr;g.stroke()}}
function plate(rx,ry,col='#fffaf0'){el(0,16,rx,ry,INK);el(0,12,rx-4,ry-3,'#d9c7a5');el(0,0,rx,ry,col,6);el(0,3,rx*.78,ry*.74,mix(col,'#c9b48d',.25))}
function bowl(rx,ry,d,in1,col){const p=new Path2D(`M${-rx},0 C${-rx},${d} ${-rx*.5},${d+ry*.5} 0,${d+ry*.5} C${rx*.5},${d+ry*.5} ${rx},${d} ${rx},0Z`);sh(p,col,6);el(0,0,rx,ry,col,6);el(0,3,rx*.86,ry*.8,in1,3)}
function table(t,T0){ // 상차림 장면
 g.fillStyle='#f9e2b4';g.fillRect(0,0,W,H);for(let i=0;i<24;i++){g.fillStyle='rgba(243,154,38,.13)';g.beginPath();g.moveTo(540,1040);const a=i*TAU/24+t*.12;g.lineTo(540+2000*Math.cos(a),1040+2000*Math.sin(a));g.lineTo(540+2000*Math.cos(a+TAU/48),1040+2000*Math.sin(a+TAU/48));g.fill()}
 const u=t-T0;
 // 상
 [[-330,0],[330,0]].forEach(a=>rr(540+a[0]-28,1240,56,210,14,'#6b3817',8));
 el(540,1150,500,270,'#5b2e12',9);el(540,1122,500,270,'#a5602c',9);el(540,1118,456,238,null,6,0,'#c98547');
 const p=i=>pop(u,.35+i*.24,.42);
 // 뒤쪽 반찬
 dish(300,985,p(3),()=>{plate(92,50);for(let i=0;i<9;i++)at(-44+i*11,-4+Math.sin(i*2)*12,1,rnd(i)*3,()=>rr(-24,-7,48,14,6,i%3?'#d8402c':'#f3c7a0',3))}); // 김치
 dish(540,955,p(4),()=>{plate(92,50);for(let i=0;i<4;i++)at(-48+i*32,-6,1,-.2,()=>{rr(-19,-26,38,50,12,'#ffd451',4);g.beginPath();g.arc(0,0,9,0,5);g.lineWidth=4;g.strokeStyle='#e8a51e';g.stroke();el(5,-8,3,3,GREEN)})}); // 계란말이
 dish(780,985,p(5),()=>{plate(92,50);for(let i=0;i<14;i++)at(-46+rnd(i)*92,-16+rnd(i+20)*26,1,rnd(i+5)*3,()=>ln([[-20,0],[-4,-7],[20,2]],7,i%4?'#3f8f4c':'#6dbb5f'));for(let i=0;i<8;i++)el(-40+rnd(i+50)*80,-14+rnd(i+60)*22,3,2,'#fff0c0')}); // 나물
 // 생선구이
 dish(540,1105,p(2),()=>{plate(245,74,'#dfeaf0');at(0,-16,1,-.04,()=>{sh('M-196,4 C-150,-50 -30,-60 90,-34 C120,-28 140,-18 158,-10 L214,-46 C206,-16 206,10 218,42 L156,14 C80,50 -60,56 -140,36 C-170,28 -188,18 -196,4Z','#b9783c',7);sh('M-190,8 C-120,24 40,26 150,8 C80,48 -60,54 -140,34 C-168,26 -184,16 -190,8Z','#f0cf96',0);
   [-70,-10,50].forEach(a=>ln([[a,-34],[a-22,10]],8,'#6b3a17'));el(-150,-6,10,10,'#fff',4);el(-150,-6,4,4,INK);g.beginPath();g.arc(-118,2,30,-1.1,1.1);g.lineWidth=5;g.strokeStyle='#6b3a17';g.stroke();el(160,40,30,14,'#ffe14d',4)})});
 // 국
 dish(775,1225,p(1),()=>{bowl(118,54,66,'#d1481f','#3b3533');for(let i=0;i<7;i++)at(-66+i*22,-4+Math.sin(i*3)*16,1,i,()=>rr(-20,-5,40,10,5,i%2?'#4f9a50':'#8b4a22',3));el(-20,10,12,6,'#ffb060');el(36,-14,9,5,'#ffb060')});
 // 밥돌이
 dish(310,1240,p(0),()=>babdori(t,1.12,u>2));
 at(545,1262,p(2),-.05,()=>{ln([[-60,-16],[70,-16]],10,'#b9bfc6');ln([[-60,-2],[70,-2]],10,'#b9bfc6');ln([[-40,24],[74,24]],10,'#b9bfc6');el(-58,24,26,17,'#d9dee3',4)});
 if(u>1)steam(775,1200,t,170);if(u>1.4)steam(540,1060,t,130);
 // 구경하는 펠리컨
 const px=lerp(-520,170,pop(u,2.0,.6));at(px,1660,1.12,-.42+Math.sin(t*5)*.03,()=>{g.beginPath();g.moveTo(-60,420);g.quadraticCurveTo(-90,180,0,20);g.lineWidth=112;g.strokeStyle=INK;g.stroke();g.lineWidth=98;g.strokeStyle='#fffdf7';g.stroke();head(.15+.15*Math.max(0,Math.sin(t*9)),0,t,1)});
}
/* ---------- 혜택 ---------- */
function paper(t,col){g.fillStyle=col;g.fillRect(0,0,W,H);g.fillStyle='rgba(255,255,255,.10)';for(let i=0;i<9;i++)for(let j=0;j<14;j++)el(i*150+(j%2)*75-40,j*150+wrap(t*20,150)-100,16,16,'rgba(255,255,255,.09)')}
function strip(t,s,sc,y){g.fillStyle='#b01620';g.fillRect(0,y,W,H);g.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<8;i++)g.fillRect(wrap(i*190-s,1520)-200,y+60,100,14)}
function mini(t,T0,y,sc){const u=t-T0,x=lerp(-420,540,ss(u,0,1.3)),s=u*380;at(x,y-150*sc,sc,0,()=>pelican(t,{roll:(x+s)/150/sc*.7,v:1,bulge:1}))}
function deal(t,T0){const u=t-T0;paper(t,RED);strip(t,u*380,0,1490);
 at(540,205,pop(u,.05),0,()=>tx('가게 앱으로 주문하면',0,0,72,'#fff'));
 at(540,325,pop(u,.3,.5),0,()=>tx('최대 12,500원 혜택',0,0,116,'#ffe08a',{st:'#7d0d14',sw:18}));
 const R=[['5만원 이상 담으면','7,000원 할인'],['도장 다 모으면','3,000원 할인'],['앱·인터넷 주문하면','2,000원 할인'],['리뷰 쓰면','500원 적립']];
 R.forEach((r,i)=>{const p=pop(u,.75+i*.42,.4);if(p<=0)return;const y=470+i*122;at(540,y,[lerp(.6,1,p),p],0,()=>{rr(-455,-52,910,104,26,'#fffaf0',0);el(-398,0,30,30,GREEN);ln([[-412,1],[-402,12],[-383,-12]],9,'#fff');tx(r[0],-348,3,50,INK,{al:'left'});tx(r[1],425,3,58,RED,{al:'right'})})});
 g.globalAlpha=ss(u,2.4,2.8);tx('앱·인터넷 주문 2,000원 할인은 1월 31일까지',540,943,38,'#ffe9d6');g.globalAlpha=1;
 mini(t,T0+.2,1490,.47)}
/* ---------- 마무리 ---------- */
let logo,qr;
function end(t,T0){const u=t-T0;paper(t,'#fbeccb');for(let i=0;i<9;i++)for(let j=0;j<14;j++)el(i*150+(j%2)*75-40,j*150+wrap(t*20,150)-100,14,14,'rgba(211,32,42,.06)');strip(t,u*380,0,1405);g.fillStyle='#b01620';g.fillRect(0,1412,W,120);at(540,1480,pop(u,1.8),0,()=>tx('좋아요 · 구독 부탁드려요!',0,0,60,'#ffe08a'));
 at(540,215,pop(u,.05),0,()=>{tx('배달은 맛있는밥집!',0,-6,108,RED);tx('광주 쌍촌동 · 010-6572-5152',0,84,52,INK)});
 const card=(y,h,p,col,name,f)=>{if(p<=0)return;at(540,y+h/2,[lerp(.7,1,p),p],0,()=>{rr(-465,-h/2,930,h,34,'#fffdf6',8,col);rr(-430,-h/2+30,250,70,35,col);tx(name,-305,-h/2+67,46,'#fff');f(h)})};
 card(370,220,pop(u,.45),GREEN,'안드로이드',h=>{tx('플레이스토어에서 검색',-150,-h/2+67,46,INK,{al:'left'});rr(-430,8,860,78,39,'#f0f3ec',5,'#c9d3c2');el(-386,45,14,14,null,7);ln([[-376,55],[-364,67]],8,INK);tx('맛있는밥집쌍촌본점',-330,49,54,INK,{al:'left'})});
 card(615,330,pop(u,1.0),BLUE,'아이폰',h=>{g.drawImage(qr,178,-h/2+34,262,262);tx('① 카메라로 큐알 찍기',-430,-22,48,INK,{al:'left'});tx('② 공유 버튼 누르기',-430,46,48,INK,{al:'left'});tx('③ 홈 화면에 추가',-430,114,48,INK,{al:'left'})});
 mini(t,T0+.5,1405,.405)}
/* ---------- 전체 흐름 ---------- */
const DUR=31.5,T1=15.6,T2=20.4,T3=25.6;
function scroll(t){ // 속도 적분
 const V=560,a=3.3,b=4.7,c1=13.6,d=14.7;if(t<a)return 0;if(t<b){const x=t-a;return V*x*x/(2*(b-a))}const s1=V*(b-a)/2;if(t<c1)return s1+V*(t-b);const s2=s1+V*(c1-b);const x=Math.min(t,d)-c1;return s2+V*x-V*x*x/(2*(d-c1))}
function iris(p,x,y,f){g.save();g.beginPath();g.arc(x,y,Math.max(1,p*2100),0,TAU);g.clip();f();g.restore();if(p<1){g.beginPath();g.arc(x,y,Math.max(1,p*2100),0,TAU);g.lineWidth=26;g.strokeStyle=RED;g.stroke()}}
function ride(t){const s=scroll(t),v=(scroll(t+.02)-scroll(t-.02))/.04/560,n=lerp(0,1,ss(t,8,11.2));
 street(s,n,t);const hx=scroll(99)+720-s;if(hx<1300)house(hx+ (0),n);road(s,n);
 // 방지턱
 const bw=scroll(7)+300+240,hopF=x=>{const d=(t-7.0-x);return d>0&&d<.42?Math.sin(d/.42*Math.PI)*46:0};
 const bump=scroll(7)+540+230-s;if(bump>-200&&bump<1300){g.save();g.beginPath();g.ellipse(bump,GY+16,90,24,0,Math.PI,0);g.fillStyle='#ffcf3e';g.fill();g.lineWidth=6;g.strokeStyle=INK;g.stroke();g.restore()}
 const hop=hopF(0);
 // 도시락 받아먹기
 const L=[1.15,2.15],q=cl((t-L[0])/(L[1]-L[0])),fly=t>L[0]&&t<2.2;
 let open=ss(t,.7,1.2)*(1-ss(t,2.12,2.3));const arrive=ss(t,14.75,15.05);open=Math.max(open,arrive*.95,.12*Math.max(0,Math.sin(t*3))*v);
 const gul=t>2.2?Math.exp(-(t-2.2)*5)*Math.sin((t-2.2)*22)*.5:0;const bulge=ss(t,2.1,2.25)*(1+gul);
 const brake=t>13.6&&t<14.8?Math.sin((t-13.6)/1.2*Math.PI)*.055:0;
 // 빠른 바람 줄
 if(v>.8)for(let i=0;i<6;i++){const x=1300-wrap(t*1900+i*457,1900),y=700+rnd(i)*640;ln([[x,y],[x+150+rnd(i+4)*100,y]],7,'rgba(255,255,255,.55)')}
 const X=500+Math.sin(t*1.7)*14*v;
 at(X+230,GY,1,brake+(hop?-.05*Math.cos((t-7)/.42*Math.PI):0),()=>at(-230,-150-hop,1,0,()=>pelican(t,{roll:s/150,v:cl(v),open,bulge,babUp:hop*1.1,light:ss(n,.7,1),tilt:-open*.12})));
 if(fly){const x=lerp(130,X+300,q),y=lerp(1120,630,q)-Math.sin(q*Math.PI)*330*(1-.35*q);at(x,y,lerp(.75,1,Math.sin(q*Math.PI))*(q>.9?lerp(1,.55,(q-.9)*10):1),q*TAU,()=>lunch())}
 if(t>2.18&&t<2.7){const z=(t-2.18)/.5;for(let i=0;i<9;i++){const a=i*TAU/9;ln([[X+290+Math.cos(a)*(120+z*110),650+Math.sin(a)*(120+z*110)],[X+290+Math.cos(a)*(150+z*150),650+Math.sin(a)*(150+z*150)]],10*(1-z)+.1,RED)}}
 if(t>3.0&&t<4.3){at(845,1000,pop(t,3.0,.3)*(1-ss(t,4.1,4.3)),.08+Math.sin(t*40)*.02,()=>tx('따르릉!',0,0,92,OR,{st:INK,sw:16}))}
 // 바퀴 먼지
 if(v>.3&&v<.97)for(let i=0;i<6;i++){const z=wrap(t*2.4+i/6,1);g.globalAlpha=(1-z)*.7;el(X-330-z*130*(t<9?1:-.2)+ (t>9?-20:0),GY-10-z*50-rnd(i)*20,16+z*32,16+z*32,'#fff6e2');g.globalAlpha=1}
 cap(t,-1,2.3,'광주 쌍촌동 맛있는밥집','주문 들어왔어요!');cap(t,2.4,4.6,'꿀꺽!',null,150);cap(t,4.8,8.3,'매일 새로 짓는 밥','따끈하게 달려요!');cap(t,8.6,13.4,'배달·포장 주문은','아침 8시~새벽 5시',116);cap(t,13.7,15.7,'도착했어요!',null,140);
}
function film(t){g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
 if(t<T1+.6)ride(t);if(t>=T1){const p=ss(t,T1,T1+.6);if(t<T2+.5){const f=()=>{table(t,T1+.15);cap(t,T1+.5,T2+.4,'생선구이에 국, 반찬까지','집밥 같은 백반 한 상',104)};p<1?iris(p,800,620,f):f()}
 if(t>=T2){const q=ss(t,T2,T2+.45);if(t<T3+.5){g.save();g.translate(0,(1-q)*H);deal(t,T2+.2);g.restore()}
 if(t>=T3){const r=ss(t,T3,T3+.45);g.save();g.translate((1-r)*W,0);g.beginPath();g.rect(0,0,W,H);g.clip();end(t,T3+.2);g.restore()}}}}
const img=s=>new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.src=s});
window.ready=(async()=>{qr=await img(window.QR);await document.fonts.load('40px Jua',film.toString()+ride+deal+end+shop+house+pelican+table+lunch+'맛있는밥집우리집배달쏙담았어요손님도착0123456789①②③·,~!');await document.fonts.ready;window.build3d();film(0);return 1})();
window.shot=(t,q=.93)=>{film(t);return c.toDataURL('image/jpeg',q).slice(23)};

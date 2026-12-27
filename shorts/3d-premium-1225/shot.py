import re
from playwright.sync_api import sync_playwright
f='/home/claude/John/order.html'
src=open(f,encoding='utf8').read()
names=set()
for m in re.finditer(r'import\s*\{([^}]*)\}\s*from',src): names|={n.split(' as ')[0].strip() for n in m.group(1).split(',') if n.strip()}
stub='const P=()=>new Proxy(function(){},{get:(t,k)=>k==="then"?undefined:k===Symbol.toPrimitive?()=>"x":P(),apply:()=>P(),construct:()=>P()});\n'+'\n'.join('export const %s=(...a)=>%s;'%(n,'()=>{}' if n=='onSnapshot' else 'new Promise(()=>{})' if n.startswith(('getDoc','add','set','update','run')) else 'P()') for n in names)
import os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    g=b.new_context(viewport={'width':400,'height':860},device_scale_factor=2.5).new_page()
    def h(r):
        u=r.request.url
        if 'firebasejs' in u: r.fulfill(body=stub,content_type='text/javascript',headers={'access-control-allow-origin':'*'})
        elif u.startswith('http://t.test/'):
            q='/home/claude/John/'+u.split('t.test/')[1].split('?')[0]
            r.fulfill(path=q) if os.path.isfile(q) else r.abort()
        else: r.abort()
    g.route('**/*',h);g.goto('http://t.test/order.html');g.wait_for_timeout(2500);g.evaluate('''()=>{const t=[...document.querySelectorAll('*')].filter(e=>e.children.length<40&&/많이 담을수록/.test(e.textContent)).pop();let b=t;while(b.parentElement&&b.parentElement.getBoundingClientRect().height<420)b=b.parentElement;console.log(b.id,b.className);window.__b=b.id+'/'+b.className+'/'+b.getBoundingClientRect().height;b.style.display='none';const c0=document.querySelector('section[data-c="0"]')||document.getElementById('c0');if(c0)c0.style.display='none';document.querySelectorAll('.pr').forEach(e=>e.textContent='');[...document.querySelectorAll('button,a')].filter(e=>/^서비스 \\(1개/.test(e.textContent.trim())).forEach(e=>e.style.display='none');const w=document.createTreeWalker(document.body,4);const L=[];while(w.nextNode())L.push(w.currentNode);L.forEach(n=>{if(/^\\s*[\\d,]+원\\s*$/.test(n.data)&&!n.parentElement.closest('header')&&n.data.trim()!=='13,000원')n.data=''})}''');print(g.evaluate('__b'));print(g.evaluate("[...document.querySelectorAll('h2,h3')].map(e=>e.id+'|'+e.textContent.trim().slice(0,20)).join(' ; ')"));g.screenshot(path='app.png')

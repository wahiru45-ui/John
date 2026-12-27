import sys,base64,subprocess,os
from playwright.sync_api import sync_playwright
def page(p):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    g=b.new_page();g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.QR='data:image/png;base64,%s'"%base64.b64encode(open('/tmp/v3/qr_ios.png','rb').read()).decode())
    g.goto('file:///tmp/v3/index.html');g.evaluate('ready');return g
with sync_playwright() as p:
    g=page(p)
    if sys.argv[1]=='still':
        for t in sys.argv[2:]: open(f'/tmp/v3/s_{t}.jpg','wb').write(base64.b64decode(g.evaluate(f'shot({t})')))
    else:
        a,b=int(sys.argv[2]),int(sys.argv[3]);o=sys.argv[4]
        f=subprocess.Popen(f'ffmpeg -v error -y -f image2pipe -framerate 30 -c:v mjpeg -i - -vf scale=out_range=tv,format=yuv420p -c:v libx264 -crf 18 -preset veryfast {o}.tmp.mp4',shell=True,stdin=subprocess.PIPE)
        for i in range(a,b): f.stdin.write(base64.b64decode(g.evaluate(f'shot({i}/30)')))
        f.stdin.close()
        if f.wait()==0: os.rename(o+'.tmp.mp4',o+'.mp4')

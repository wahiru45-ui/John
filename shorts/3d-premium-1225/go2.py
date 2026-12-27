exec(open('/tmp/p/scene.py').read())
import json,os
W,H=810,1440;meta=json.load(open('/tmp/p/meta.json'))
for n in ('app',):
    for k in range(5):
        shoot(n,k/4,f'/tmp/p/k_{n}_{k}',W,H,12);bpy.context.view_layer.update();meta[f'{n}_{k}']=[list(a) for a in cam.matrix_world];meta[n+'_lens']=cd.lens
        json.dump(meta,open('/tmp/p/meta.tmp','w'));os.replace('/tmp/p/meta.tmp','/tmp/p/meta.json')
print('DONE',flush=True)

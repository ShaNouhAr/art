from PIL import Image
import sys, subprocess as sp, json,base64,urllib.request,tempfile
from pathlib import Path
with tempfile.TemporaryDirectory() as d:
    src=Path('static/samples/1.jpg')
    dst=Path(d)/'gris.png'
    exe=[sys.executable,'api/art.py']
    sp.run(exe+['convertir',src,dst,'--taille','320','--effet','gris'],check=True)
    im=Image.open(dst)
    assert max(im.size)==320 and im.getchannel('R').tobytes()==im.getchannel('B').tobytes()
    data={'image':base64.b64encode(src.read_bytes()).decode(),'taille':320,'effet':'gris'}
    p=sp.Popen(exe+['http','--port','0'],stdout=sp.PIPE)
    try:
        url='http://127.0.0.1:'+p.stdout.readline().decode().strip()+'/v1/'
        assert 'properties' in json.load(urllib.request.urlopen(url+'schema'))
        r=json.load(urllib.request.urlopen(urllib.request.Request(url+'image',data=json.dumps(data).encode(),headers={'Content-Type':'application/json'})))
        assert base64.b64decode(r['data'])==dst.read_bytes()
    finally:p.terminate();p.wait()
    seq=[{'jsonrpc':'2.0','method':m,'params':a,**({'id':i} if i!=1 else {})} for i,(m,a) in enumerate([('initialize',{}),('notifications/initialized',{}),('tools/list',{}),('tools/call',{'name':'art_image','arguments':data})])]
    lines=sp.check_output(exe+['mcp'],input=''.join(json.dumps(q)+'\n' for q in seq).encode()).splitlines()
    assert len(lines)==3 and json.loads(lines[2])['result']['content']==[r]
    print('CLI, HTTP, MCP OK')

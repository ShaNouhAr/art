"""Art — traitement d'images par CLI, HTTP et MCP stdio."""
import argparse
import base64
import binascii
import io
import json
import sys
import warnings
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance, ImageFilter

MAX = 8 * 1024**2
EFFETS = ('original', 'gris', 'contraste', 'miroir', 'net', 'flou')
FORMATS = ('png', 'jpeg', 'webp')
Image.MAX_IMAGE_PIXELS = 16_000_000
warnings.simplefilter('error', Image.DecompressionBombWarning)

def traiter(data, effet='original', taille=1600, format='png'):
    if not data or len(data)>MAX or type(taille) is not int or not 1<=taille<=4096 or effet not in EFFETS or format not in FORMATS:
        raise ValueError('Options ou taille invalides.')
    with Image.open(io.BytesIO(data),formats=['JPEG','PNG','WEBP']) as source:
        im=ImageOps.exif_transpose(source).convert('RGBA')
    im.thumbnail((taille,taille), Image.Resampling.LANCZOS)
    if effet=='miroir':
        im=ImageOps.mirror(im)
    elif effet=='gris':
        im=Image.merge('RGBA', (im.convert('L'),)*3+(im.getchannel('A'),))
    elif effet=='contraste':
        im=ImageEnhance.Contrast(im).enhance(1.4)
    elif effet=='net':
        im=im.filter(ImageFilter.UnsharpMask(2,120,3))
    elif effet=='flou':
        im=im.filter(ImageFilter.GaussianBlur(4))
    if format=='jpeg':
        blanc=Image.new('RGB',im.size,'white')
        blanc.paste(im,mask=im.getchannel('A'))
        im=blanc
    im.info.clear()
    out=io.BytesIO()
    im.save(out,format=format,quality=92)
    return out.getvalue()

SCHEMA={'type':'object','additionalProperties':False,'required':['image'],'properties':{
    'image':{'type':'string','description':'PNG, JPEG ou WebP en base64, 8 Mio maximum'},
    'effet':{'type':'string','enum':EFFETS},'taille':{'type':'integer','minimum':1,'maximum':4096},
    'format':{'type':'string','enum':FORMATS}}}

def execute(o):
    if not isinstance(o,dict) or not isinstance(o.get('image'),str) or set(o)-set(SCHEMA['properties']):
        raise ValueError('Image ou champ invalide')
    b=traiter(base64.b64decode(o['image'],validate=True),o.get('effet','original'),o.get('taille',1600),o.get('format','png'))
    return {'type':'image','mimeType':'image/'+o.get('format','png'),'data':base64.b64encode(b).decode()}

class API(BaseHTTPRequestHandler):
    def reponse(self,code,objet):
        data=json.dumps(objet).encode()
        self.send_response(code)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        if self.path!='/v1/schema':return self.send_error(404)
        self.reponse(200,SCHEMA)
    def do_POST(self):
        if self.path!='/v1/image':return self.send_error(404)
        if self.headers.get_content_type()!='application/json':return self.send_error(415)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=12*1024**2:return self.send_error(413)
            result=execute(json.loads(self.rfile.read(n)))
        except Exception:
            return self.reponse(400,{'erreur':'Image ou paramètres invalides.'})
        self.reponse(200,result)

def rpc(q):
    valid=isinstance(q,dict) and q.get('jsonrpc')=='2.0' and isinstance(q.get('method'),str)
    r={'jsonrpc':'2.0','id':q.get('id') if valid else None}
    def error(code,message):
        return dict(r,error={'code':code,'message':message})
    if not valid:return error(-32600,'Requête invalide')
    if 'id' not in q:return None
    m=q['method']
    p=q.get('params',{})
    if not isinstance(p,dict):return error(-32602,'Paramètres invalides')
    if m=='initialize':
        v=p.get('protocolVersion')
        r['result']={'protocolVersion':v if v in ('2024-11-05','2025-03-26','2025-06-18','2025-11-25') else '2025-06-18',
            'capabilities':{'tools':{}},'serverInfo':{'name':'art-local','version':'1.0.0'}}
    elif m=='ping':r['result']={}
    elif m=='tools/list':
        r['result']={'tools':[{'name':'art_image','description':'Redimensionner, filtrer et convertir une image locale.','inputSchema':SCHEMA}]}
    elif m=='tools/call':
        if p.get('name')!='art_image':return error(-32602,'Outil inconnu')
        try:r['result']={'content':[execute(p.get('arguments'))]}
        except Exception:r['result']={'isError':True,'content':[{'type':'text','text':'Image ou paramètres invalides.'}]}
    else:return error(-32601,'Méthode inconnue')
    return r

def main():
    parser=argparse.ArgumentParser()
    subs=parser.add_subparsers(dest='mode',required=True)
    cli=subs.add_parser('convertir')
    cli.add_argument('source',type=Path)
    cli.add_argument('sortie',type=Path)
    cli.add_argument('--effet',choices=EFFETS,default='original')
    cli.add_argument('--taille',type=int,default=1600)
    subs.add_parser('http').add_argument('--port',type=int,default=4188)
    subs.add_parser('mcp')
    a=parser.parse_args()
    if a.mode=='convertir':
        fmt=a.sortie.suffix[1:].lower()
        try:
            with a.source.open('rb') as f:data=f.read(MAX+1)
            out=traiter(data,a.effet,a.taille,'jpeg' if fmt=='jpg' else fmt)
            with a.sortie.open('xb') as f:f.write(out)
        except Exception as e:parser.error(str(e))
    elif a.mode=='http':
        with HTTPServer(('127.0.0.1',a.port),API) as server:
            print(server.server_port,flush=True)
            server.serve_forever()
    else:
        for line in sys.stdin.buffer:
            try:response=rpc(json.loads(line))
            except ValueError:response={'jsonrpc':'2.0','id':None,'error':{'code':-32700,'message':'JSON invalide'}}
            if response:print(json.dumps(response),flush=True)

if __name__=='__main__':main()

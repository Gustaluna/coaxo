# junta uma foto quadrada de cada espécie em poucos arquivos (apps/legacy/fotos/*.pac e apps/legacy/dados/miniaturas.json). As de capas_a_mao.json foram
# escolhidas olhando, porque a automática escondia o bicho. uso: fotos_do_app.py escolha.json
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); os.chdir(TRAB); os.makedirs('capas',exist_ok=True)
import json,sys,os,io,re,hashlib,cv2,numpy as np,urllib.request,concurrent.futures as cf
D=json.load(open('conjunto.json')); C=D['classes']; E={**json.load(open(sys.argv[1])),**json.load(open(Path(__file__).parent/'capas_a_mao.json'))}; APP=str(RAIZ.parent/'legacy')+'/'; LIC=lambda u: 'cc0' if 'publicdomain' in u else 'cc-'+re.search(r'licenses/([a-z-]+)/',u)[1]
def busca(f,br):          # a foto inteira: grande para as do Brasil, que aparecem maiores no app
    a=f"capas/{f['arq']}_{'g' if br else 'm'}.jpg"
    if not os.path.exists(a):
        for q in ('large','medium') if br else ('medium','small'):
            try: b=urllib.request.urlopen(f['u'].replace('/original.',f'/{q}.'),timeout=40).read(); open(a,'wb').write(b); break
            except Exception as e: erro=e
        else: return None
    im=cv2.imread(a); h,w=im.shape[:2]
    if max(h,w)>2.36*min(h,w): g=int(2.35*min(h,w)); im=im[:,(w-g)//2:(w-g)//2+g] if w>h else im[(h-g)//2:(h-g)//2+g]          # o mesmo corte das panorâmicas de recortar.py
    return im
def quadrada(c):
    f=E[c['sci']]; br=c['anel']=='br'; L=400 if br else 240; im=busca(f,br)
    if im is None: print('sem foto',c['sci']); im=cv2.imread(f"q384/{f['arq']}.jpg"); f={**f,'foco':(.5,.5),'zoom':.8}
    h,w=im.shape[:2]; m=min(h,w); cx,cy=f.get('foco',(.5,.5)); z=f.get('zoom',1.); m=int(m*z); x=int(min(max(0,cx*w-m/2),w-m)); y=int(min(max(0,cy*h-m/2),h-m)); im=cv2.resize(im[y:y+m,x:x+m],(L,L),interpolation=cv2.INTER_AREA if m>L else cv2.INTER_CUBIC)
    return cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,62 if br else 55])[1].tobytes()
S=[c for c in C if 'grupo' not in c and c['sci'] in E]; S.sort(key=lambda c:(('br','viz','resto').index(c['anel']),c['fam'],c['sci']))
with cf.ThreadPoolExecutor(16) as ex: B=list(ex.map(quadrada,S))
for a in os.listdir(APP+'fotos'):
    if a.endswith('.pac'): os.remove(APP+'fotos/'+a)
M={}; P=[]; tam=0; k=0; nome=lambda k:f'{k:02d}'
def fecha():
    global P,tam,k
    if P:          # o nome muda quando o conteúdo muda: assim quem já tem o app não recebe um pacote velho guardado no aparelho
        b=b''.join(P); novo=f'{nome(k)}-{hashlib.md5(b).hexdigest()[:4]}'; open(APP+f'fotos/{novo}.pac','wb').write(b)
        for m in M.values(): m[0]=novo if m[0]==nome(k) else m[0]
        k+=1; P=[]; tam=0
antes=None
for c,b in zip(S,B):
    if P and (tam+len(b)>420e3 or c['anel']!=antes): fecha()
    f=E[c['sci']]; M[c['sci']]=[nome(k),tam,len(b),int(re.search(r'/photos/(\d+)/',f['u'])[1]),f['autor'] or 'autor no iNaturalist',LIC(f['lic'])]; P.append(b); tam+=len(b); antes=c['anel']
fecha(); json.dump(M,open(APP+'dados/miniaturas.json','w'),ensure_ascii=False,separators=(',',':')); print(len(M),'fotos em',k,'arquivos,',round(sum(map(len,B))/1e6,1),'MB; índice',os.path.getsize(APP+'dados/miniaturas.json')//1000,'KB')

# baixa a foto grande (1.024 pontos), acha o bicho com o olho que já está no app e guarda só o quadro dele, com um quarto de folga em volta e 384 pontos.
# Assim a rede treina com o mesmo recorte que o app faz, e nítido. Pode parar e rodar de novo: continua de onde estava. As fotos de prova são guardadas também inteiras, em inteiras/
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import sys,json,time,cv2,numpy as np,urllib.request,threading,queue,hashlib,onnxruntime as ort,concurrent.futures as cf; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from quadro import inteira,quadrado; cv2.setNumThreads(1)
M=RAIZ.parent/'legacy/modelo'; info=json.load(open(M/'olho.json')); olho=ort.InferenceSession(str(M/'olho.onnx'),providers=['CPUExecutionProvider']); LADO,FOLGA=384,1.25; os.makedirs('q384',exist_ok=True); os.makedirs('inteiras',exist_ok=True); teste=lambda p:int(hashlib.sha256(('foto'+(p or '?')).encode()).hexdigest(),16)%100<12
def pega(u):
    for q in ('/large.','/medium.'):
        for k in range(4):
            try: return urllib.request.urlopen(urllib.request.Request(u.replace('/original.',q),headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}),timeout=40).read()
            except urllib.error.HTTPError as e:
                if e.code in (403,404): break
                time.sleep(1+k)
            except Exception: time.sleep(1+k)
def baixa(l):
    a,u,t=l
    try:
        if u: b=pega(u); im=None if b is None else cv2.imdecode(np.frombuffer(b,'u1'),cv2.IMREAD_COLOR)
        else: im=cv2.imread(f'objetos/{a}.jpg')
        if im is None or min(im.shape[:2])<60: return a,None,None
        h,w=im.shape[:2]
        if max(h,w)>2.36*min(h,w): g=int(2.35*min(h,w)); im=im[:,(w-g)//2:(w-g)//2+g] if w>h else im[(h-g)//2:(h-g)//2+g]          # panorâmica: corta as pontas
        if t: k=min(1,800/max(im.shape[:2])); cv2.imwrite(f'inteiras/{a}.jpg',cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,88])
        return a,im,inteira(cv2.cvtColor(im,cv2.COLOR_BGR2RGB))
    except Exception: return a,None,None
def lista():
    L=[]
    for l in open('escolhidas.jsonl'): e=json.loads(l); L+=[(hashlib.md5(f['u'].encode()).hexdigest(),f['u'],teste(f['pessoa'])) for f in e['fotos']]
    for l in open('escolhidas_nao.jsonl'): e=json.loads(l); L.append((hashlib.md5(e['u'].encode()).hexdigest(),e['u'],teste(e['pessoa'])))
    for l in open('objetos.jsonl') if os.path.exists('objetos.jsonl') else []: e=json.loads(l); L.append((e['arq'],None,teste(e['pessoa'])))
    return list({l[0]:l for l in L}.values())
ruins=set(open('ruins_g.txt').read().split()) if os.path.exists('ruins_g.txt') else set(); tem={x[:-4] for x in os.listdir('q384')}; falta=[l for l in lista() if l[0] not in tem and l[0] not in ruins]; print(len(falta),'fotos a fazer',flush=True); Q=open('quadros.jsonl','a'); R=open('ruins_g.txt','a'); F=queue.Queue(96); it=iter(falta); trava=threading.Lock(); t0=time.time(); n=0
def trabalha():
    while 1:
        with trava: l=next(it,None)
        F.put(baixa(l) if l else 0)
        if not l: return
H=[threading.Thread(target=trabalha,daemon=True) for _ in range(16)]; [h.start() for h in H]; fim=0
while fim<len(H):
    x=F.get()
    if x==0: fim+=1; continue
    a,im,q=x
    if im is None: R.write(a+'\n'); R.flush(); continue
    notas,onde=olho.run(None,{'foto':q[0][None].astype('f4')}); foto=q[1]; x,y,l=quadrado(onde[0],foto); h,w=im.shape[:2]; k=max(h,w); l=min(int(l*k),h,w); x0,y0=int(min(max(0,(x-foto[0])*k-l/2),w-l)),int(min(max(0,(y-foto[1])*k-l/2),h-l))
    lado=int(min(h,w,l*FOLGA)); X,Y=int(min(max(0,x0+l/2-lado/2),w-lado)),int(min(max(0,y0+l/2-lado/2),h-lado)); c=im[Y:Y+lado,X:X+lado]; c=cv2.resize(c,(LADO,LADO),interpolation=cv2.INTER_AREA) if lado>LADO else c
    cv2.imwrite(f'q384/{a}.jpg',c,[cv2.IMWRITE_JPEG_QUALITY,88]); Q.write(json.dumps(dict(a=a,t=[w,h],q=(x0,y0,l),c=(X,Y,lado)))+'\n'); n+=1
    if n%2000==0: Q.flush(); print(time.strftime('%H:%M:%S'),n,f'{(time.time()-t0)*1000/n:.0f} ms por foto',flush=True)
print('fim',n)

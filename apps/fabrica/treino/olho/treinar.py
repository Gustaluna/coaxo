# ajusta a TinyViT-11M, já treinada em milhões de fotos, para os anuros. Só processador, sem placa de vídeo. Se o computador desligar, rode de novo: continua do último ponto guardado
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import torch,timm,json,cv2,numpy as np,time,sys,random,math,re,copy
import torch.nn as nn, torch.nn.functional as F
from torch.utils.data import Dataset,DataLoader
cv2.setNumThreads(0); torch.set_num_threads(2); A=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
# cotas: quantas fotos de cada espécie por volta (br: vive no Brasil; viz: nos vizinhos; resto; nao: o que não é anuro adulto)
P=dict(epocas=3,cotas=dict(br=70,viz=48,resto=36,nao=110),lr=2.2e-4,lote=48,congela=2,saida='olho_c',semente=9,inicio=None,lado=224,media=.9995); P.update(A); torch.manual_seed(P['semente'])
D=json.load(open('conjunto.json')); C=D['classes']; NS=D['especies']; tr=[f for f in D['fotos'] if not f['t']]; te=[f for f in D['fotos'] if f['t']]
MEAN=np.array([.485,.456,.406],'f4')*255; STD=np.array([.229,.224,.225],'f4')*255
def abre(f): return cv2.cvtColor(cv2.imread(f'q384/{f["arq"]}.jpg'),cv2.COLOR_BGR2RGB)          # o bicho no meio, com folga de um quarto em volta (recortar.py)
def recorte(im,l,rng):
    h,w=im.shape[:2]; a=h*w
    for _ in range(10):
        s=rng.uniform(.22,1.)*a; r=math.exp(rng.uniform(math.log(.75),math.log(1.333))); cw,ch=int(round(math.sqrt(s*r))),int(round(math.sqrt(s/r)))
        if cw<=w and ch<=h: x,y=rng.randint(0,w-cw),rng.randint(0,h-ch); break
    else: cw=ch=min(h,w); x,y=(w-cw)//2,(h-ch)//2
    if rng.random()<.3:   # gira um pouco
        g=rng.uniform(-22,22); M=cv2.getRotationMatrix2D((x+cw/2,y+ch/2),g,1.); M=np.diag([l/cw,l/ch])@np.hstack([M[:,:2],(M[:,2]-np.array([x,y]))[:,None]]); return cv2.warpAffine(im,M.astype('f4'),(l,l),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT_101)
    return cv2.resize(im[y:y+ch,x:x+cw],(l,l),interpolation=cv2.INTER_AREA if cw>l else cv2.INTER_LINEAR)
class Treino(Dataset):
    def __init__(s,fila,l,ep): s.f=fila; s.l=l; s.ep=ep
    def __len__(s): return len(s.f)
    def __getitem__(s,i):
        f=s.f[i]; rng=random.Random((i*7919+P['semente']*104729+s.ep*15485863)&0xffffffff); im=recorte(abre(f),s.l,rng)
        if rng.random()<.5: im=im[:,::-1]
        if rng.random()<.22: k=rng.randint(80,190); im=cv2.resize(cv2.resize(im,(k,k),interpolation=cv2.INTER_AREA),(s.l,s.l),interpolation=cv2.INTER_LINEAR)      # foto pequena, ou tirada de longe
        x=im.astype('f4')
        if rng.random()<.8:
            x*=rng.uniform(.7,1.35); m=x.mean(); x=(x-m)*rng.uniform(.72,1.32)+m; g=x.mean(2,keepdims=True); x=(x-g)*rng.uniform(.65,1.3)+g; x*=np.array([rng.uniform(.91,1.09) for _ in range(3)],'f4')
        if rng.random()<.1: x=cv2.GaussianBlur(x,(0,0),rng.uniform(.4,1.6))
        if rng.random()<.12: x+=np.random.default_rng(rng.randrange(1<<30)).normal(0,rng.uniform(3,14),x.shape).astype('f4')
        if rng.random()<.15: n=int(s.l*rng.uniform(.15,.35)); a,b=rng.randrange(s.l-n),rng.randrange(s.l-n); x[a:a+n,b:b+n]=x.mean((0,1))      # uma folha na frente
        return torch.from_numpy(((np.clip(x,0,255)-MEAN)/STD).transpose(2,0,1).copy()),f['c']
def visao(im,l,z=1.):
    h,w=im.shape[:2]; m=int(min(h,w)*z); x,y=(w-m)//2,(h-m)//2; return ((cv2.resize(im[y:y+m,x:x+m],(l,l),interpolation=cv2.INTER_AREA if m>l else cv2.INTER_LINEAR).astype('f4')-MEAN)/STD).transpose(2,0,1)
class Olho(nn.Module):
    def __init__(s,n):
        super().__init__(); s.b=timm.create_model('tiny_vit_11m_224',pretrained=False,num_classes=0,drop_path_rate=P.get('dp',.1)); s.d=s.b.num_features; s.bn=nn.BatchNorm1d(s.d,affine=False); s.h=nn.Linear(s.d,n)
    def forward(s,x): return s.h(s.bn(s.b(x).float()))
def do_zero(m):      # os pesos da TinyViT original (ImageNet-22k), com os nomes que a biblioteca timm usa
    ck=torch.load('pesos/tiny_vit_11m_22k_distill.pth',map_location='cpu',weights_only=True); ck=ck.get('model',ck)
    def troca(k):
        k=k.replace('patch_embed.seq.0.','patch_embed.conv1.').replace('patch_embed.seq.2.','patch_embed.conv2.').replace('norm_head.','head.norm.')
        k=re.sub(r'^layers\.(\d+)\.downsample\.',lambda q:f'stages.{int(q[1])+1}.downsample.',k); k=re.sub(r'^layers\.','stages.',k); k=re.sub(r'\.c\.','.conv.',k); return k
    ck={troca(k):v for k,v in ck.items() if not k.endswith('attention_bias_idxs') and k not in('head.weight','head.bias')}
    r=m.b.load_state_dict(ck,strict=False); assert not r.unexpected_keys and not [k for k in r.missing_keys if 'attention_bias_idxs' not in k]
def de_antes(m,arq,classes):      # continua de um treino anterior: as espécies que já existiam trazem o que sabiam; as novas começam pelo resumo médio das próprias fotos
    v=torch.load(arq,map_location='cpu',weights_only=True); W,b=v.pop('h.weight'),v.pop('h.bias'); m.load_state_dict(v,strict=False); de={(c.get('sci') or c['grupo']):i for i,c in enumerate(classes)}; m.eval(); por={}; novas=0
    for f in tr: por.setdefault(f['c'],[]).append(f)
    with torch.no_grad():
        tam=W.norm(dim=1).median()
        for i,c in enumerate(C):
            k=de.get(c.get('sci') or c['grupo'])
            if k is not None: m.h.weight[i],m.h.bias[i]=W[k],b[k]; continue
            fs=por[i][:10]; novas+=1
            with torch.autocast('cpu',dtype=torch.bfloat16): e=m.b(torch.from_numpy(np.stack([visao(abre(f),P['lado'],.8) for f in fs])).contiguous(memory_format=torch.channels_last))
            r=m.bn(e.float()).mean(0); m.h.weight[i]=r/r.norm()*tam; m.h.bias[i]=b.median()
    print('continua de',arq,';',novas,'classes novas',flush=True)
if __name__=='__main__':
    ponto=P['saida']+'_ponto.pth'; m=Olho(len(C)); volta=torch.load(ponto,map_location='cpu',weights_only=True) if os.path.exists(ponto) else None; m=m.to(memory_format=torch.channels_last)
    if not volta: de_antes(m,P['inicio'],json.load(open(P['classes_antes']))['classes']) if P['inicio'] else do_zero(m)
    for p in m.b.patch_embed.parameters(): p.requires_grad=False
    for i,s in enumerate(m.b.stages):
        if i<P['congela']:
            for p in s.parameters(): p.requires_grad=False
    por=[[] for _ in C]; [por[f['c']].append(f) for f in tr]
    def fila(ep):
        rng=random.Random(P['semente']*1000+ep); F_=[]
        for c,l in zip(C,por): q=P['cotas'][c['anel']]*(4 if c.get('grupo')=='objeto' else 2 if c.get('grupo') in('girino','planta') else 1); F_+=rng.sample(l,q) if len(l)>q else l
        rng.shuffle(F_); return F_
    n1=len(fila(1)); passos=n1//P['lote']*P['epocas']; print('fotos por volta',n1,'passos',passos,flush=True)
    grupos=[dict(params=[p for i,s in enumerate(m.b.stages) if i==2 for p in s.parameters() if p.requires_grad],m=.35),dict(params=[p for i,s in enumerate(m.b.stages) if i==3 for p in s.parameters()]+list(m.b.head.parameters()),m=1.),dict(params=list(m.h.parameters()),m=P.get('mh',6.))]
    if P['congela']<2: grupos.append(dict(params=[p for i,s in enumerate(m.b.stages) if i==1 for p in s.parameters() if p.requires_grad],m=.12))
    grupos=[g for g in grupos if g['params']]; o=torch.optim.AdamW([dict(params=g['params'],lr=P['lr']*g['m'],m=g['m']) for g in grupos],weight_decay=.05,betas=(.9,.99)); k=0
    if volta: m.load_state_dict(volta['m']); o.load_state_dict(volta['o']); k=volta['k']; print('voltando ao passo',k,flush=True)
    suave=copy.deepcopy(m); suave.eval()      # a média dos pesos ao longo do treino erra menos que os pesos do último passo
    if volta: suave.load_state_dict(volta['suave'])
    pares=[(a,b) for a,b in zip(suave.state_dict().values(),m.state_dict().values()) if b.dtype.is_floating_point]; soma=[a for a,_ in pares],[b for _,b in pares]; resto=[(a,b) for a,b in zip(suave.state_dict().values(),m.state_dict().values()) if not b.dtype.is_floating_point]
    def guardar(): torch.save(dict(m=m.state_dict(),o=o.state_dict(),suave=suave.state_dict(),k=k),ponto+'.tmp'); os.replace(ponto+'.tmp',ponto)
    t0=time.time(); k0=k; por_volta=n1//P['lote']
    for ep in range(k//por_volta,P['epocas']):
        m.train(); [s.eval() for i,s in enumerate(m.b.stages) if i<P['congela']]; m.b.patch_embed.eval(); q=fila(ep+1)[(k-ep*por_volta)*P['lote']:]; ld=DataLoader(Treino(q,P['lado'],ep+1),P['lote'],num_workers=1,drop_last=True,prefetch_factor=6); per=ac=v=0.
        for x,y in ld:
            if k>=(ep+1)*por_volta: break
            f=min(1,(k+1)/200)*(.5*(1+math.cos(math.pi*k/passos))*.98+.02)
            for g in o.param_groups: g['lr']=P['lr']*g['m']*f
            x=x.contiguous(memory_format=torch.channels_last)
            with torch.autocast('cpu',dtype=torch.bfloat16): e=m.b(x)
            z=m.h(m.bn(e.float())); l=F.cross_entropy(z,y,label_smoothing=.1); o.zero_grad(set_to_none=True); l.backward(); nn.utils.clip_grad_norm_([p for p in m.parameters() if p.requires_grad],2.); o.step(); k+=1; per+=l.item(); ac+=(z.argmax(1)==y).float().mean().item(); v+=1
            with torch.no_grad(): d=min(P['media'],(k+1)/(k+10)); torch._foreach_lerp_(soma[0],soma[1],1-d); [a.copy_(b) for a,b in resto]
            if k%100==0: guardar()
            if k%100==0: print(time.strftime('%H:%M:%S'),f'volta {ep+1} passo {k}/{passos} perda {per/v:.3f} acerto no treino {ac/v:.3f} | {1000*(time.time()-t0)/((k-k0)*P["lote"]):.0f} ms por foto',flush=True); per=ac=v=0.
        guardar(); torch.save(suave.state_dict(),f'{P["saida"]}_volta{ep+1}.pth')
    torch.save(suave.state_dict(),P['saida']+'.pth'); print('fim',flush=True)

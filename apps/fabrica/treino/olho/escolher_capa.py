# escolhe a foto que representa cada espécie no app: a que mostra bem o bicho, nítida e com ele enchendo o quadro. Quem julga se o bicho
# aparece é a rede original, treinada com fotos comuns: ela nunca viu estas, e o olho do app pode ter decorado as do treino.
# uso: escolher_capa.py olho.pth escolha.json [escolha_anterior.json]     com a anterior, só escolhe para as espécies que ela não tem
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); os.chdir(TRAB)
import re,sys,json,time,collections,cv2,numpy as np; A=sys.argv[1:]; sys.argv=sys.argv[:1]; sys.path.insert(0,str(Path(__file__).parent)); import torch,timm; from treinar import Olho,C,D,NS,abre,MEAN,STD; from prova import inteira,quadrado
T=json.load(open('resultado.json')).get('temperatura',1.) if os.path.exists('resultado.json') else 1.; m=Olho(len(C)); m.load_state_dict(torch.load(A[0],map_location='cpu',weights_only=True)); m.eval().to(memory_format=torch.channels_last); por=collections.defaultdict(list); ANTES=json.load(open(A[2])) if len(A)>2 else {}; [por[f['c']].append(f) for f in D['fotos'] if f['c']<NS and f.get('u') and f.get('lic') and C[f['c']]['sci'] not in ANTES]; onde_corta={}; [onde_corta.__setitem__(q['a'],(q['t'],q['c'])) for q in map(json.loads,open('quadros.jsonl'))]
def troca(k):
    k=k.replace('patch_embed.seq.0.','patch_embed.conv1.').replace('patch_embed.seq.2.','patch_embed.conv2.').replace('norm_head.','head.norm.'); k=re.sub(r'^head\.(weight|bias)$',r'head.fc.\1',k)
    k=re.sub(r'^layers\.(\d+)\.downsample\.',lambda q:f'stages.{int(q[1])+1}.downsample.',k); return re.sub(r'\.c\.','.conv.',re.sub(r'^layers\.','stages.',k))
g=timm.create_model('tiny_vit_11m_224',num_classes=1000); ck=torch.load('pesos/tiny_vit_11m_22kto1k_distill.pth',map_location='cpu',weights_only=True); r=g.load_state_dict({troca(k):v for k,v in ck.get('model',ck).items() if not k.endswith('attention_bias_idxs')},strict=False); assert not r.unexpected_keys and all('attention_bias_idxs' in k for k in r.missing_keys),r; g.eval().to(memory_format=torch.channels_last)
def corte(im,x,y,l): q=im[y:y+l,x:x+l]; return ((cv2.resize(q,(224,224),interpolation=cv2.INTER_AREA if l>224 else cv2.INTER_LINEAR).astype('f4')-MEAN)/STD).transpose(2,0,1)
def rodar(lote,conta):
    r=[]
    with torch.inference_mode():
        for i in range(0,len(lote),48): r.append(conta(torch.from_numpy(np.stack(lote[i:i+48]).astype('f4')).contiguous(memory_format=torch.channels_last)).float().numpy())
    return np.concatenate(r)
def leve(f,x):
    with torch.autocast('cpu',dtype=torch.bfloat16): return f(x).float()
n=g.head.norm; W=g.head.fc.weight; w=(W[30:33].mean(0)-W.mean(0))*n.weight          # as três de anuro entre as mil classes comuns: rã-touro, perereca e rã-de-cauda
def onde(x): f=leve(g.forward_features,x); v=f.mean((2,3)); mu=v.mean(1); d=(v.var(1,unbiased=False)+n.eps).sqrt(); return ((f-mu[:,None,None,None])*w[None,:,None,None]).sum(1)/d[:,None,None]
visto=lambda l:rodar(l,lambda x:torch.softmax(leve(g,x),1)[:,30:33].sum(1))
def certeza(l,alvo): p=rodar(l,lambda x:torch.softmax(m.h(m.bn(leve(m.b,x)))/T,1)); return p[np.arange(len(p)),alvo]
def nitidez(q): c=cv2.cvtColor(cv2.resize(q,(200,200),interpolation=cv2.INTER_AREA if len(q)>200 else cv2.INTER_LINEAR),cv2.COLOR_RGB2GRAY); return min(1.,np.log10(1+cv2.Laplacian(c,cv2.CV_32F).var())/3.2)
azul=lambda q:float((lambda c:c[2]-max(c[0],c[1])>40)(q.reshape(-1,3).mean(0)))          # foto toda tingida
E={}; t0=time.time(); cs=sorted(por)
for i in range(0,len(cs),40):
    fs=[(c,f) for c in cs[i:i+40] for f in sorted(por[c],key=lambda f:f['arq'])[:dict(br=14,viz=8,resto=6)[C[c]['anel']]]]; ims=[abre(f) for _,f in fs]; I=[inteira(x) for x in ims]; M=rodar([q[0] for q in I],onde); Q=[]
    for im,(_,foto),mapa in zip(ims,I,M): x,y,l=quadrado(mapa,foto,folga=1.6); h,wd=im.shape[:2]; k=max(h,wd); l=min(int(l*k),h,wd); Q.append((int(min(max(0,(x-foto[0])*k-l/2),wd-l)),int(min(max(0,(y-foto[1])*k-l/2),h-l)),l))
    cortes=[corte(im,*q) for im,q in zip(ims,Q)]; v=visto(cortes); p=certeza(cortes,[c for c,_ in fs])
    for (c,f),im,q,a,b in zip(fs,ims,Q,v,p):
        x,y,l=q; pedaco=im[y:y+l,x:x+l]; valor=float(a+.35*b+.3*nitidez(pedaco)+.2*min(1,l/180)-.6*azul(pedaco)); s=C[c]['sci']
        if s not in E or valor>E[s][0]:
            h,wd=im.shape[:2]; (LG,AL),(X,Y,lado)=onde_corta[f['arq']]; k=lado/wd          # do quadro de treino para a foto inteira
            E[s]=(valor,{**f,'certeza':round(float(b),3),'visto':round(float(a),3),'foco':[round((X+(x+l/2)*k)/LG,4),round((Y+(y+l/2)*k)/AL,4)],'zoom':round(l*k/min(LG,AL),4)})
    if i%400==0: print(i,'de',len(cs),round(time.time()-t0),'s',flush=True)
json.dump({**ANTES,**{s:f for s,(_,f) in E.items()}},open(A[1],'w'),ensure_ascii=False); z=np.array([f['visto'] for _,f in E.values()]); print(len(E),'espécies; o bicho aparece bem em',int((z>.5).sum()),'; mal em',int((z<.2).sum()))

# olha as fotos de prova do mesmo jeito que o app: procura o bicho na foto inteira, enquadra, olha o quadro e depois só o meio dele, de perto, e tira a média.
# uso: prova.py olho.pth olho_prova.npz [vistas]     vistas: quanto do quadro em cada olhada, como em apps/legacy/modelo/olho.json; negativa é a imagem espelhada
import os,sys,json,time,cv2,numpy as np; A=sys.argv[1:]; sys.argv=sys.argv[:1]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import torch; from treinar import Olho,C,NS,te,visao; from quadro import inteira,quadrado; from concurrent.futures import ThreadPoolExecutor
VISTAS=[float(v) for v in A[2].split(',')] if len(A)>2 else [1.,.65]
def abre(f): return cv2.cvtColor(cv2.imread(f'inteiras/{f["arq"]}.jpg'),cv2.COLOR_BGR2RGB)
if __name__=='__main__':
    m=Olho(len(C)); m.load_state_dict(torch.load(A[0],map_location='cpu',weights_only=True)); m.eval().to(memory_format=torch.channels_last); n=m.b.head.norm; SD=(m.bn.running_var+m.bn.eps).sqrt(); W=m.h.weight/SD*n.weight; WM=W.mean(0); Z=[]; Y=[]; R=[]; t=time.time(); T=te
    lote=lambda l:torch.from_numpy(np.ascontiguousarray(np.stack(l)).astype('f4')).contiguous(memory_format=torch.channels_last)
    with torch.inference_mode(), ThreadPoolExecutor(2) as ex:
        for i in range(0,len(T),16):
            ims=list(ex.map(abre,T[i:i+16])); I=[inteira(x) for x in ims]
            with torch.autocast('cpu',dtype=torch.bfloat16): f=m.b.forward_features(lote([q[0] for q in I]))
            f=f.float(); v=f.mean((2,3)); mu=v.mean(1); d=(v.var(1,unbiased=False)+n.eps).sqrt(); z=m.h(m.bn(m.b.forward_head(f).float())); onde=(((f-mu[:,None,None,None])*(torch.softmax(z,1)@W-WM)[:,:,None,None]).sum(1)/d[:,None,None]).numpy(); vis=[]
            for im,(_,foto),mapa in zip(ims,I,onde):
                x,y,l=quadrado(mapa,foto); h,w=im.shape[:2]; k=max(h,w); l=min(int(l*k),h,w); a,b=int(min(max(0,(x-foto[0])*k-l/2),w-l)),int(min(max(0,(y-foto[1])*k-l/2),h-l)); q=im[b:b+l,a:a+l]; R.append((a,b,l,w,h)); vis+=[(lambda s:s[:,:,::-1] if z_<0 else s)(visao(q,224,abs(z_))) for z_ in VISTAS]
            with torch.autocast('cpu',dtype=torch.bfloat16): e=m.b(lote(vis))
            Z.append(m.h(m.bn(e.float())).view(len(ims),len(VISTAS),-1).numpy().astype('f2')); Y+=[f['c'] for f in T[i:i+16]]
    Z=np.concatenate(Z); Y=np.array(Y); np.savez(A[1],z=Z.astype('f4').mean(1).astype('f2'),vistas=Z if len(VISTAS)>2 else 0,y=Y,arq=np.array([f['arq'] for f in T]),quadro=np.array(R)); ok=lambda z:(z.astype('f4').argmax(1)==Y); g=ok(Z.astype('f4').mean(1)); print(f'{len(Y)} fotos em {time.time()-t:.0f} s; só pela imagem, espécie certa em {g[Y<NS].mean():.1%} (uma vista só: '+', '.join(f'{ok(Z[:,k])[Y<NS].mean():.1%}' for k in range(len(VISTAS)))+f'); o que não é anuro, {g[Y>=NS].mean():.1%}')

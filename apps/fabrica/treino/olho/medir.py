# quanto confiar no olho do app: acerta a temperatura, o peso do lugar e a régua das porcentagens com as fotos de prova, que o treino
# nunca viu, e mede os acertos. As fotos de uma mesma pessoa ficam sempre do mesmo lado. uso: medir.py olho_a_prova.npz [gravar]
# gravar: põe os números em apps/legacy/dados/regua.json (a parte "foto") e em resultado.json
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); os.chdir(TRAB)
import json,sys,zlib,numpy as np
from scipy.optimize import minimize
D=json.load(open('conjunto.json')); C=D['classes']; NS=D['especies']; te=[f for f in D['fotos'] if f['t']]; n=len(te); a=np.load(sys.argv[1]); Z,Y=a['z'].astype('f4'),a['y']; assert len(Z)==n and (Y==[f['c'] for f in te]).all()
Q=np.fromfile('prova_chance.f32','<f4').reshape(n,NS); S=np.fromfile('prova_sit.u8','u1').reshape(n,NS); anel=np.array([C[y]['anel'] for y in Y]); gente=np.array([zlib.crc32(str(f.get('autor') or f['arq']).encode())%5 for f in te]); gen=np.array([c['sci'].split(' ')[0] for c in C[:NS]]); K=60
sp=np.flatnonzero(Y<NS); topo=np.argsort(-Z[:,:NS],1)[:,:K]; linha=np.arange(n)[:,None]; zt,qt,st=Z[linha,topo],np.nan_to_num(Q[linha,topo],nan=-1),S[linha,topo]; certo=topo==Y[:,None]; com_lugar=S[:,0]!=9
def soma_exp(z,T): m=z.max(1,keepdims=True); return m[:,0]/T+np.log(np.exp((z-m)/T).sum(1))
ZT,ZA=np.partition(Z,-220,1)[:,-220:],np.partition(Z[:,:NS],-220,1)[:,-220:]          # para acertar os números, bastam as notas mais altas: as outras quase não pesam
def olhar(T,exato=True): a,b=(Z,Z[:,:NS]) if exato else (ZT,ZA); tudo=soma_exp(a,T); return np.exp(zt/T-tudo[:,None]),np.exp(soma_exp(b,T)-tudo)          # a chance de cada uma das 60 mais parecidas, e a de ser um anuro
def pesos(p):
    piso=np.exp(np.array([p['esperada'],p['rara'],p['longe'],p['fora']]))[np.minimum(st,3)]; w=np.where((st==2)&(qt<0),np.exp(p['semMapa']),piso); return np.where(st==9,1.,np.maximum(w,np.where(st<=1,qt,0))**p['forca'])
def juntar(P,anuro,w): v=P*w; return v/np.maximum(v.sum(1,keepdims=True),1e-30)*anuro[:,None]
nomes=['T','forca','esperada','rara','longe','fora','semMapa']; x0=np.array([1.,.6,np.log(.05),np.log(.012),np.log(.002),np.log(.0003),np.log(.01)])
def abrir(x): return dict(zip(nomes,x))
def erro(x,ix):
    p=abrir(x)
    if not (.3<p['T']<3 and .05<p['forca']<1.5) or max(x[2:])>0: return 99
    P,an=olhar(p['T'],False); v=juntar(P,an,pesos(p)); return -np.log(np.maximum((v*certo).sum(1),1e-4))[ix].mean()+.002*((x-x0)**2)[2:].sum()
def ajustar(ix,x=x0): return minimize(erro,x,(ix,),method='Nelder-Mead',options=dict(maxiter=700,xatol=.01,fatol=1e-5,adaptive=True)).x
def isotonica(p,ok):          # a porcentagem que sobe junto com a nota e mais se parece com os acertos
    o=np.argsort(p); b=[]
    for a_,k in zip(p[o],ok[o].astype(float)):
        b.append([a_,k,1.])
        while len(b)>1 and b[-2][1]>=b[-1][1]: q=b.pop(); r=b.pop(); s=r[2]+q[2]; b.append([(r[0]*r[2]+q[0]*q[2])/s,(r[1]*r[2]+q[1]*q[2])/s,s])
    return np.array(b)
def regua(p,ok):              # poucos pontos, medidos em grupos de fotos do mesmo tamanho e sem descer
    c=np.quantile(p,np.linspace(0,1,13)); g=np.clip(np.searchsorted(c,p,side='right')-1,0,11); px=np.array([p[g==k].mean() for k in range(12)]); py=np.array([(ok[g==k].sum()+1)/((g==k).sum()+2) for k in range(12)]); m=isotonica(px,py); y=np.interp(px,m[:,0],m[:,1]); r=[[0.,0.]]
    for u,v in zip(px,y):
        if u>r[-1][0]+.02: r.append([round(float(u),3),round(float(max(v,r[-1][1]+.002)),3)])
    r.append([1.,round(float(max(r[-1][1]+.001,min(.985,r[-1][1]+(1-r[-1][0])*.6))),3)]); return r
def usar(r,p): r=np.array(r); return np.clip(np.interp(p,r[:,0],r[:,1]),0,.99)
def medir(v,ix):
    t=topo[ix]; y=Y[ix]; o=np.argsort(-v[ix],1); t=t[np.arange(len(ix))[:,None],o]; ok=t[:,0]==y; return dict(n=len(ix),**{k:round(float(100*q.mean()),1) for k,q in (('primeira',ok),('tres',(t[:,:3]==y[:,None]).any(1)),('cinco',(t[:,:5]==y[:,None]).any(1)),('genero',gen[t[:,0]]==gen[y]))})
FR=[(.9,'muito provável'),(.7,'provável'),(.4,'talvez'),(0,'pouco provável')]
def frases(p,ok): r={}; g=np.array([next(k for k,(c,_) in enumerate(FR) if v>=c) for v in p]); return {FR[k][1]:f'{ok[g==k].mean():.0%} de {(g==k).sum()} (dizia {p[g==k].mean():.0%})' for k in range(4) if (g==k).any()}
todas=sp[com_lugar[sp]]; cv=np.zeros((n,K)); pr=np.zeros(n); sozinho=np.zeros((n,K)); ps=np.zeros(n)
for f in range(5):
    dentro,fora=todas[gente[todas]!=f],todas[gente[todas]==f]; x=ajustar(dentro); p=abrir(x); P,an=olhar(p['T']); v=juntar(P,an,pesos(p)); cv[fora]=v[fora]; s=juntar(P,an,np.ones_like(P)); sozinho[fora]=s[fora]
    pr[fora]=usar(regua(v.max(1)[dentro],certo[np.arange(n),v.argmax(1)][dentro]),v.max(1)[fora]); ps[fora]=usar(regua(s.max(1)[dentro],certo[np.arange(n),s.argmax(1)][dentro]),s.max(1)[fora]); print('parte',f,{k:round(float(q),3) for k,q in p.items()},flush=True)
R={}
for nome,ix in (('todas',todas),('Brasil',todas[anel[todas]=='br']),('vizinhos',todas[anel[todas]=='viz']),('resto',todas[anel[todas]=='resto'])):
    R[nome]=dict(so_foto=medir(sozinho,ix),com_lugar=medir(cv,ix)); print(nome,R[nome]); print('   com lugar:',frases(pr[ix],certo[ix,cv[ix].argmax(1)])); print('   só a foto:',frases(ps[ix],certo[ix,sozinho[ix].argmax(1)]))
no=np.flatnonzero(np.array([S[i,Y[i]]==0 if Y[i]<NS else False for i in range(n)])&(anel=='br')&com_lugar); print('no Brasil, espécie esperada no lugar',medir(cv,no))
x=ajustar(todas); p=abrir(x); P,an=olhar(p['T']); nao=np.flatnonzero(Y>=NS); corte=round(float(np.clip(np.quantile(an[sp],.014),.5,.92)),2); print('corte do anuro',corte,'; não é anuro: disse que é',f'{(an[nao]>=corte).mean():.1%} de {len(nao)}; é anuro: disse que não é',f'{(an[sp]<corte).mean():.1%} de {len(sp)}')
tudo=Z.argmax(1); print('os outros grupos, um por um:',{C[c].get('grupo',c):f"{(tudo[Y==c]==c).mean():.0%} de {(Y==c).sum()}" for c in range(NS,len(C)) if (Y==c).any()})
v=juntar(P,an,pesos(p)); s=juntar(P,an,np.ones_like(P)); r=regua(v.max(1)[todas],certo[np.arange(n),v.argmax(1)][todas]); r2=regua(s.max(1)[todas],certo[np.arange(n),s.argmax(1)][todas]); foto=dict(piso={k:float(f'{np.exp(p[k]):.3g}') for k in ('esperada','rara','longe','fora','semMapa')},forca=round(float(p['forca']),3),juntos=.7,corte=corte,regua=r,semLugar=r2); print('temperatura',round(float(p['T']),3),foto)
if 'gravar' in sys.argv:
    q=RAIZ.parent/'legacy/dados/regua.json'; j=json.load(open(q)); j['foto']={**j.get('foto',{}),**foto}; json.dump(j,open(q,'w'),ensure_ascii=False,indent=1); json.dump(dict(temperatura=round(float(p['T']),4),solo=R['todas']['so_foto']['primeira'],lugar=R['todas']['com_lugar']['primeira'],lugar_br=R['Brasil']['com_lugar']['primeira'],genero=R['todas']['com_lugar']['genero'],tudo=R),open('resultado.json','w'),ensure_ascii=False,indent=1); print('gravado')

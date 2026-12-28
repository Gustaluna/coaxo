# para cada foto de prova: a chance de cada espécie viver ali naquela época (mapa) e a situação dela, pelas regras do próprio app
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,numpy as np,sys,subprocess; sys.path.insert(0,str(RAIZ/'treino')); from cerebro import Cerebro
D=json.load(open('conjunto.json')); C=D['classes']; NS=D['especies']; te=[f for f in D['fotos'] if f['t']]; nomes=[c['sci'] for c in C[:NS]]; assert all('grupo' not in c for c in C[:NS])
c=Cerebro(com_extra=False); ix=np.array([c.indice.get(s,-1) for s in nomes]); c.chances(0,0); ses=c._lugar; ent=ses.get_inputs()[0].name; cm=np.array(c.com_mapa)
sem=lambda d:(int(d[5:7])-1)*4+min(4,(int(d[8:10])+6)//7) if d and len(d)>=10 and d[8:10]!='00' else (int(d[5:7])-1)*4+2 if d and len(d)>=7 and d[5:7]!='00' else 2
P=np.array([[f['lat'],f['lon'],sem(f.get('data'))] if f.get('lat') is not None else [np.nan]*3 for f in te],'f4'); ok=~np.isnan(P[:,0]); T=np.full((len(te),len(c.especies)),np.nan,'f4'); I=np.flatnonzero(ok)
for i in range(0,len(I),512): j=I[i:i+512]; T[np.ix_(j,cm)]=ses.run(None,{ent:P[j]})[0]
Q=np.where(ix>=0,T[:,np.maximum(ix,0)],np.nan).astype('f4'); Q.tofile('prova_chance.f32'); json.dump(dict(n=len(te),ns=NS,especies=[dict(c.especies[i]) if i>=0 else dict(sci=s,semCanto=True) for s,i in zip(nomes,ix)],pontos=[[round(float(a),4),round(float(b),4)] if k else None for (a,b,_),k in zip(P,ok)]),open('prova_pontos.json','w')); print(len(te),ok.sum(),'com lugar;',(ix<0).sum(),'espécies só de foto')

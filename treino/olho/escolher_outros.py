# fotos que não são de anuro adulto: outros bichos, plantas, fungos, e girinos e ovos de anuros
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,urllib.request,time,random,sys
random.seed(3)
def g(u):
    for i in range(6):
        try:
            r=urllib.request.Request(u,headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}); return json.load(urllib.request.urlopen(r,timeout=90))
        except Exception as e: time.sleep(4*i+1); err=e
    print('desisti',u,err,file=sys.stderr); return {'results':[],'count':0}
A='https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7&limit=300'
def chave(n,rank=None): return g(f'https://api.gbif.org/v1/species/match?name={n}'+(f'&rank={rank}' if rank else '')).get('usageKey')
G={'lagarto':['Gekkonidae','Tropiduridae','Teiidae','Dactyloidae','Lacertidae','Scincidae'],'cobra':['Colubridae','Viperidae','Dipsadidae','Boidae'],'salamandra':['Salamandridae','Plethodontidae','Ambystomatidae'],'cecília':['Gymnophiona'],'tartaruga':['Testudines'],'jacaré':['Crocodylia'],'inseto':['Orthoptera','Coleoptera','Lepidoptera','Hemiptera','Mantodea','Odonata','Diptera','Blattodea'],'aranha':['Araneae','Scorpiones','Opiliones'],'caramujo':['Gastropoda'],'caranguejo':['Decapoda'],'peixe':['Actinopterygii'],'ave':['Aves'],'mamífero':['Mammalia'],'planta':['Magnoliopsida','Bromeliaceae','Polypodiopsida','Bryophyta'],'fungo':['Agaricomycetes','Ascomycota'],'minhoca':['Annelida']}
S=open('escolhidas_nao.jsonl','w')
def salva(grupo,recs,cota,fase=None):
    n=0;por={}
    random.shuffle(recs)
    for r in recs:
        q=r.get('recordedBy') or '?'
        if por.get(q,0)>=2: continue
        for m in r.get('media',[]):
            u=m.get('identifier') or ''; lic=m.get('license') or ''
            if m.get('type')=='StillImage' and 'photos/' in u and ('licenses/by' in lic or 'publicdomain' in lic) and '-nd' not in lic:
                S.write(json.dumps(dict(grupo=grupo,sci=r.get('species'),k=r['key'],pessoa=q,pais=r.get('countryCode'),lat=r.get('decimalLatitude'),lon=r.get('decimalLongitude'),u=u,lic=lic,autor=m.get('rightsHolder') or q),ensure_ascii=False)+'\n'); n+=1; por[q]=por.get(q,0)+1; break
        if n>=cota: break
    S.flush(); print(grupo,n,flush=True)
for grupo,taxons in G.items():
    cota=max(25,int(150/len(taxons))) if grupo not in('lagarto','salamandra') else 45
    for t in taxons:
        k=chave(t); 
        if not k: print('sem',t); continue
        R=[]
        for p in ('&country=BR',''): R+=g(A+f'&taxonKey={k}{p}&offset={random.randrange(0,1500)}')['results']
        salva(grupo,R,cota)
for fase,grupo,cota in (('Larva','girino',500),('Tadpole','girino',300),('Egg','ovos',250)):
    R=[]
    for p in ('&country=BR','&country=US','','&country=AU','&country=CO','&country=ZA'): R+=g(A+f'&taxonKey=952&lifeStage={fase}{p}')['results']
    salva(grupo,[r for r in R if r.get('media')],cota)
print('fim')

# quantas fotos abertas de cada anuro há no iNaturalist (pelo GBIF), no mundo e no Brasil
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,urllib.request,time
def g(u):
    for i in range(6):
        try:
            r=urllib.request.Request(u,headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}); return json.load(urllib.request.urlopen(r,timeout=90))
        except Exception as e: time.sleep(3*i+1); err=e
    raise err
A='https://api.gbif.org/v1/occurrence/search?taxonKey=952&mediaType=StillImage&datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7&limit=0&facet=speciesKey&facetLimit=9000'
def todas(extra=''):
    R={};o=0
    while 1:
        l=g(A+extra+f'&facetOffset={o}')['facets'][0]['counts']; R.update({c['name']:c['count'] for c in l}); o+=len(l)
        if len(l)<1000: return R
W=todas(); B=todas('&country=BR')
SA={}
for p in ('AR','UY','PY','BO','PE','CO','VE','GY','SR','GF','EC','CL'):
    for c in g(A+'&country='+p)['facets'][0]['counts']: SA.setdefault(c['name'],{})[p]=c['count']
json.dump(dict(mundo=W,brasil=B,vizinhos=SA),open('contas.json','w')); print(len(W),len(B),len(SA)); import collections
for m in (5,8,10,20,40,80): print(m,'mundo',sum(v>=m for v in W.values()),'| vivem no BR (>=1 foto no BR) e tem >=m no mundo',sum(W.get(k,0)>=m for k in B),'| vizinhos',sum(W.get(k,0)>=m for k in SA if k not in B))

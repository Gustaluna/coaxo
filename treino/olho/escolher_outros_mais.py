# mais fotos do que não é anuro adulto, só de quem não está na prova. Rode depois de escolher_outros.py
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,urllib.request,time,random,hashlib,collections; random.seed(31); from concurrent.futures import ThreadPoolExecutor
teste=lambda p:int(hashlib.sha256(('foto'+(p or '?')).encode()).hexdigest(),16)%100<12
def g(u):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}),timeout=90))
        except Exception as e: time.sleep(4*i+1)
    return {'results':[]}
A='https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7&limit=300'
def chave(n): return g(f'https://api.gbif.org/v1/species/match?name={n}').get('usageKey')
G={'lagarto':(260,['Gekkonidae','Tropiduridae','Teiidae','Dactyloidae','Scincidae','Phyllodactylidae','Iguanidae','Chamaeleonidae']),'cobra':(180,['Colubridae','Viperidae','Dipsadidae','Boidae','Elapidae']),'salamandra':(110,['Salamandridae','Plethodontidae','Ambystomatidae']),'inseto':(260,['Orthoptera','Coleoptera','Lepidoptera','Hemiptera','Mantodea','Odonata','Diptera','Hymenoptera','Phasmida']),'aranha':(80,['Araneae','Opiliones']),'caramujo':(70,['Gastropoda']),'caranguejo':(50,['Decapoda']),'ave':(70,['Aves']),'mamífero':(160,['Rodentia','Chiroptera','Canis','Felis','Primates','Didelphimorphia']),'planta':(420,['Magnoliopsida','Bromeliaceae','Polypodiopsida','Bryophyta','Poaceae','Araceae','Nymphaeaceae','Cyperaceae']),'fungo':(110,['Agaricomycetes','Ascomycota']),'minhoca':(50,['Annelida']),'tartaruga':(40,['Testudines'])}
ja={json.loads(l)['u'] for l in open('escolhidas_nao.jsonl')}; S=open('escolhidas_nao.jsonl','a')
def salva(grupo,recs,cota):
    n=0; por=collections.Counter(); random.shuffle(recs)
    for r in recs:
        q=r.get('recordedBy') or '?'
        if por[q]>=2 or teste(q): continue
        for m in r.get('media',[]):
            u=m.get('identifier') or ''; lic=m.get('license') or ''
            if m.get('type')=='StillImage' and 'photos/' in u and u not in ja and ('licenses/by' in lic or 'publicdomain' in lic) and '-nd' not in lic and '/nd' not in lic:
                ja.add(u); S.write(json.dumps(dict(grupo=grupo,sci=r.get('species'),k=r['key'],pessoa=q,pais=r.get('countryCode'),lat=r.get('decimalLatitude'),lon=r.get('decimalLongitude'),u=u,lic=lic,autor=m.get('rightsHolder') or q,mais=3),ensure_ascii=False)+'\n'); n+=1; por[q]+=1; break
        if n>=cota: break
    S.flush(); return n
for grupo,(cota,taxons) in G.items():
    n=0
    for t in taxons:
        k=chave(t)
        if not k: print('sem',t); continue
        R=[]; [R.extend(g(A+f'&taxonKey={k}{p}&offset={random.randrange(300,4000)}')['results']) for p in ('&country=BR','')]; n+=salva(grupo,R,-(-cota//len(taxons)))
    print(grupo,n,flush=True)
for fase,grupo,cota in (('Larva','girino',260),('Tadpole','girino',60),('Egg','ovos',140)):
    R=[]
    for p in ('&country=BR','&country=US','','&country=AU','&country=MX','&country=CR','&country=EC','&country=IN'): R+=g(A+f'&taxonKey=952&lifeStage={fase}{p}&offset={random.randrange(0,250) if p in ("","&country=US","&country=AU") else 0}')['results']
    print(grupo,salva(grupo,[r for r in R if r.get('media')],cota),flush=True)
print('fim')

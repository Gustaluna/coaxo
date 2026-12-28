# mais fotos de cada espécie (até 250 das do Brasil, 80 das dos vizinhos e 45 do resto) e as espécies novas com 12 ou mais fotos abertas.
# Rode depois de escolher.py e antes de recortar.py. Quem está na prova fica de fora nas espécies que já têm prova, para ela continuar valendo
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,urllib.request,time,random,hashlib,sys,collections; from concurrent.futures import ThreadPoolExecutor
random.seed(23); ALVO=dict(br=250,viz=80,resto=45); C=json.load(open('contas.json')); W,B,V=C['mundo'],C['brasil'],C['vizinhos']; A='https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7&limit=300'; teste=lambda p:int(hashlib.sha256(('foto'+(p or '?')).encode()).hexdigest(),16)%100<12
def g(u):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}),timeout=90))
        except Exception as e: time.sleep(4*i+1)
    return {'results':[]}
E=[json.loads(l) for l in open('escolhidas.jsonl')]; ja=collections.defaultdict(set); cont=collections.Counter(); anel={}; nomes={}; feitas=set()
for e in E:
    anel[e['chave']]=e['anel']; nomes[e['chave']]=e['sci']
    if e.get('mais')==3: feitas.add(e['chave'])
    for f in e['fotos']: ja[e['chave']].add(f['u']); cont[(e['chave'],f['pessoa'])]+=1
fila=[k for k in W if k not in feitas and ((k in anel and len(ja[k])<ALVO[anel[k]] and W[k]>len(ja[k])*1.15) or (k not in anel and W[k]>=12))]; fila.sort(key=lambda k:(k in anel,-W[k])); print(len(fila),'espécies;',sum(k not in anel for k in fila),'novas',flush=True)
def uma(k):
    novo=k not in anel; an=anel.get(k,'resto'); alvo=ALVO[an]; recs=[]; tb,tw=B.get(k,0),W[k]; falta=alvo-len(ja[k])
    for extra,total in ((('&country=BR',tb),('',tw)) if an=='br' else (('',tw),)):
        if not total: continue
        for p in range(2 if falta>100 and total>600 else 1): recs+=g(A+f'&speciesKey={k}{extra}&offset={0 if total<=300 else random.randrange(0,min(total,99000)-299)}')['results']
        if len(recs)>falta*2.2 and an=='br' and falta<100: break
    recs=list({r['key']:r for r in recs}.values()); random.shuffle(recs)
    if an=='br': recs.sort(key=lambda r:r.get('countryCode')!='BR')
    final=[]; por=collections.Counter(); poucas=len(recs)<alvo
    for volta in range(3 if poucas else 1):      # quando há poucas, usa mais de uma foto do mesmo encontro
        for r in recs:
            q=r.get('recordedBy') or r.get('rightsHolder') or '?'
            if (not novo and teste(q)) or por[q]+cont[(k,q)]>=(5 if not poucas else 9) or len(final)+len(ja[k])>=alvo: continue
            ms=[(j,m) for j,m in enumerate(r.get('media',[])) if m.get('type')=='StillImage' and 'photos/' in (m.get('identifier') or '')]
            for j,m in ms[volta:volta+1] if poucas else ms:
                u=m['identifier']; lic=m.get('license') or ''
                if u in ja[k] or '/nd' in lic or 'nd/' in lic or not ('creativecommons.org/licenses/by' in lic or 'publicdomain' in lic): continue
                ja[k].add(u); final.append(dict(k=r['key'],pessoa=q,pais=r.get('countryCode'),lat=r.get('decimalLatitude'),lon=r.get('decimalLongitude'),data=(r.get('eventDate') or '')[:10],fase=r.get('lifeStage'),obs=r.get('references') or r.get('occurrenceID'),u=u,lic=lic,autor=m.get('rightsHolder') or m.get('creator') or r.get('recordedBy') or '',n=j)); por[q]+=1; break
    return dict(chave=k,anel=an,sci=nomes.get(k) or (recs[0].get('species') if recs else None),tem=tw,tem_br=tb,pessoas=len(por),mais=3,novo=novo,fotos=final)
n=m=0
with ThreadPoolExecutor(5) as ex, open('escolhidas.jsonl','a') as s:
    for i,e in enumerate(ex.map(uma,fila)):
        n+=len(e['fotos']); m+=e['novo'] and len(e['fotos'])>4; s.write(json.dumps(e,ensure_ascii=False)+'\n'); s.flush()
        if i%100==99: print(time.strftime('%H:%M:%S'),i+1,'espécies vistas,',n,'fotos a mais,',m,'espécies novas',flush=True)
print('fotos a mais',n,'novas',m); print('fim')

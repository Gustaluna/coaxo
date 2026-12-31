# escolhe as fotos de cada espécie: licenças abertas, várias pessoas, primeiro as do Brasil
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,urllib.request,time,random,hashlib,sys,os
random.seed(7)
def g(u):
    for i in range(7):
        try:
            r=urllib.request.Request(u,headers={'User-Agent':'coaxo/1 (app gratuito, sem fins comerciais)'}); return json.load(urllib.request.urlopen(r,timeout=90))
        except Exception as e: time.sleep(4*i+1); err=e
    print('desisti',u,err,file=sys.stderr); return {'results':[],'count':0}
C=json.load(open('contas.json')); W,B,V=C['mundo'],C['brasil'],C['vizinhos']
A='https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7&limit=300'
br=sorted([k for k in B if W.get(k,0)>=5],key=lambda k:-B[k]); viz=sorted([k for k in V if k not in B and W.get(k,0)>=8],key=lambda k:-W[k]); resto=sorted([k for k in W if k not in B and k not in V and W[k]>=60],key=lambda k:-W[k])
print('br',len(br),sum(min(W[k],80) for k in br),'viz',len(viz),sum(min(W[k],30) for k in viz),'resto',len(resto),len(resto)*20)
feitas=set()
if os.path.exists('escolhidas.jsonl'):
    for l in open('escolhidas.jsonl'): feitas.add(json.loads(l)['chave'])
saida=open('escolhidas.jsonl','a')
def fotos(r,maxi):
    l=[]
    for j,m in enumerate(r.get('media',[])):
        u=m.get('identifier') or ''
        if m.get('type')!='StillImage' or 'photos/' not in u: continue
        lic=(m.get('license') or '')
        if '/nd' in lic or 'nd/' in lic or not ('creativecommons.org/licenses/by' in lic or 'publicdomain' in lic): continue
        l.append(dict(u=u,lic=lic,autor=m.get('rightsHolder') or m.get('creator') or r.get('recordedBy') or '',n=j))
        if len(l)>=maxi: break
    return l
def busca(k,extra,total):
    R=[]; paginas=1 if total<=300 or cota_<30 else 2
    for p in range(paginas):
        o=0 if total<=300 else random.randrange(0,max(1,min(total,4000 if cota_<30 else 99000)-300)); R+=g(A+f'&speciesKey={k}{extra}&offset={o}')['results']
    return list({r['key']:r for r in R}.values())
cota_=99
for anel,lista,cota in (('br',br,80),('viz',viz,30),('resto',resto,20)):
    cota_=cota
    for k in lista:
        if k in feitas: continue
        recs=[]
        if anel=='br':
            recs=busca(k,'&country=BR',B[k])
            if len(recs)<cota and W[k]>B[k]: recs+=busca(k,'&country=!BR' if False else '',W[k])
        else: recs=busca(k,'',W[k])
        recs=list({r['key']:r for r in recs}.values()); random.shuffle(recs)
        if anel=='br': recs.sort(key=lambda r:r.get('countryCode')!='BR')
        por={};esc=[];resto_=[]
        poucas=len(recs)<cota
        for r in recs:
            q=(r.get('recordedBy') or r.get('rightsHolder') or '?')
            fs=fotos(r,3 if poucas else 1)
            if not fs: continue
            (esc if por.get(q,0)<3 else resto_).append((r,fs,q)); por[q]=por.get(q,0)+1
        final=[]
        for r,fs,q in esc+resto_:
            for f in fs:
                if len(final)>=cota: break
                final.append(dict(k=r['key'],pessoa=q,pais=r.get('countryCode'),lat=r.get('decimalLatitude'),lon=r.get('decimalLongitude'),data=(r.get('eventDate') or '')[:10],fase=r.get('lifeStage'),obs=r.get('references') or r.get('occurrenceID'),**f))
        nome=recs[0].get('species') if recs else None
        saida.write(json.dumps(dict(chave=k,anel=anel,sci=nome,tem=W.get(k,0),tem_br=B.get(k,0),pessoas=len(por),fotos=final),ensure_ascii=False)+'\n'); saida.flush()
print('fim')

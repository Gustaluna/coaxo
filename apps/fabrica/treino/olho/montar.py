# junta tudo: nomes do app, classes, quem é de teste. Teste = 12% das pessoas, que nunca aparecem no treino
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,sys,os,hashlib,collections,re
sys.path.insert(0,str(RAIZ/'dados')); import montar_base_anuros as mb
info=json.load(open(str(RAIZ.parent/'legacy/modelo')+'/especies.json')); M=json.load(open(str(RAIZ.parent/'legacy/dados')+'/mundo.json')); mundo={l[0]:l for l in M['especies']}; mod={e['sci']:e for e in info['especies']}; chave={str(e.get('gbif')):e['sci'] for e in info['especies'] if e.get('gbif')}; fam=M['familias']
kit={e['sci'] for e in json.load(open(str(RAIZ.parent/'legacy/modelo')+'/extra.json'))['especies']}
def raiz(e): return re.sub(r'(us|a|um|is|e|i|ae|ata|atus|atum)$','',e)
porep=collections.defaultdict(list); [porep[raiz(s.split()[-1])].append(s) for s in mundo]
MAO={'Pithecopus oreades':'Phyllomedusa oreades','Pithecopus ayeaye':'Phyllomedusa ayeaye','Pithecopus megacephalus':'Phyllomedusa megacephala','Lithobates bwana':'Rana bwana','Rana huanrenensis':'Rana huanrensis','Ranoidea novaehollandiae':'Cyclorana novaehollandiae','Lithobates forreri':'Rana forreri','Lithobates maculatus':'Rana maculata','Lithobates lenca':'Rana lenca','Lithobates macroglossa':'Rana macroglossa','Litoria meiriana':'Mahonabatrachus meirianus','Ranoidea nannotis':'Mosleyia nannotis','Lithobates spectabilis':'Rana spectabilis','Ranoidea gilleni':'Pelodryas gilleni','Ranoidea maini':'Cyclorana maini','Megophrys mangshanensis':'Xenophrys mangshanensis','Occidozyga baluensis':'Phrynoglossus baluensis','Ranoidea verrucosa':'Cyclorana verrucosa','Hylarana lateralis':'Pelophylax lateralis','Leucostethus ramirezi':'Colostethus ramirezi','Chalcorana mocquardi':'Chalcorana mocquardii','Lithobates zweifeli':'Rana zweifeli','Lithobates pustulosus':'Rana pustulosa','Huia sumatrana':'Wijayarana sumatrana','Lithobates psilonota':'Rana psilonota','Lithobates tarahumarae':'Rana tarahumarae','Cophyla tuberifera':'Platypelis tuberifera','Pelophylax mongolicus':'Pelophylax mongolius','Cornufer batantae':'Platymantis batantae','Indosylvirana milleti':'Papurana milleti','Megophrys parva':'Xenophrys parva','Megophrys carinense':'Brachytarsophrys carinense','Lithobates juliani':'Rana juliani','Megophrys hansi':'Ophryophryne hansi','Lithobates megapoda':'Rana megapoda','Lithobates sierramadrensis':'Rana sierramadrensis','Megophrys wushanensis':'Boulenophrys wushanensis','Lithobates okaloosae':'Rana okaloosae'}
def nome(k,s):
    if s in MAO: return MAO[s]
    if k in chave: return chave[k]
    if s in mundo or s in mod: return s
    if mb.NOMES.get(s): return mb.NOMES[s]
    c=[x for x in porep[raiz(s.split()[-1])]] if s else []
    # mesmo epíteto num gênero da mesma família: Ololygon e Scinax, por exemplo
    irmaos={'Ololygon':'Scinax','Scinax':'Ololygon','Pithecopus':'Pithecopus','Leptodactylus':'Leptodactylus','Pristimantis':'Pristimantis'}
    g=s.split()[0]; c2=[x for x in c if x.split()[0] in (g,irmaos.get(g))]
    return c2[0] if len(c2)==1 else None
tem=set(x[:-4] for x in os.listdir('q384')); E=[json.loads(l) for l in open('escolhidas.jsonl')]; F=collections.defaultdict(dict); perdidos=[]
for e in E:
    n=nome(e['chave'],e['sci'] or '')
    if not n: perdidos.append((e['sci'],e['tem'],e['anel'])); continue
    for f in e['fotos']:
        if (f.get('fase') or '') in ('Larva','Egg','Tadpole'): continue      # girino e desova têm turma própria
        h=hashlib.md5(f['u'].encode()).hexdigest()
        if h in tem: F[n][h]=dict(arq=h,pessoa=f['pessoa'],pais=f['pais'],lat=f['lat'],lon=f['lon'],data=f['data'],fase=f.get('fase'),lic=f['lic'],autor=f['autor'],u=f['u'],obs=f['obs'],anel=e['anel'])
inteira={x[:-4] for x in os.listdir('inteiras')}
print(len(E),'espécies do GBIF ->',len(F),'nomes do app; sem par',perdidos)
teste=lambda p:int(hashlib.sha256(('foto'+(p or '?')).encode()).hexdigest(),16)%100<12
C=[];L=[]
for n in sorted(F):
    fs=list(F[n].values()); 
    if len(fs)<5 or len({f['pessoa'] for f in fs})<2: continue
    tr=[f for f in fs if not teste(f['pessoa'])]; te=[f for f in fs if teste(f['pessoa']) and f['arq'] in inteira]
    if len(tr)<4: tr,te=fs,[]
    i=len(C); aneis={f['anel'] for f in fs}; C.append(dict(sci=n,fam=mod.get(n,{}).get('fam') or fam[mundo[n][1]] if n in mundo or n in mod else '',treino=len(tr),teste=len(te),anel='br' if 'br' in aneis else 'viz' if 'viz' in aneis else 'resto',som=n in mod or n in kit))
    L+=[dict(f,c=i,t=0) for f in tr]+[dict(f,c=i,t=1) for f in te]
ns=len(C); grupos={}
for l in list(open('escolhidas_nao.jsonl'))+list(open('objetos.jsonl')):
    e=json.loads(l); h=e.get('arq') or hashlib.md5(e['u'].encode()).hexdigest()
    if h not in tem: continue
    g=e['grupo']; 
    if g not in grupos: grupos[g]=len(C); C.append(dict(grupo=g,treino=0,teste=0,anel='nao'))
    t=int(teste(e['pessoa']))
    if t and h not in inteira: continue
    C[grupos[g]]['teste' if t else 'treino']+=1; L.append(dict(arq=h,pessoa=e['pessoa'],lat=e.get('lat'),lon=e.get('lon'),c=grupos[g],t=t,nao=1))
json.dump(dict(classes=C,fotos=L,especies=ns),open('conjunto.json','w'),ensure_ascii=False)
print('espécies',ns,collections.Counter(c['anel'] for c in C),'fotos treino',sum(not l['t'] for l in L),'teste',sum(l['t'] for l in L)); print({c['grupo']:(c['treino'],c['teste']) for c in C[ns:]})
print('com som também:',sum(c['som'] for c in C[:ns]),'| espécies com teste',sum(c['teste']>0 for c in C[:ns])); b=[c for c in C[:ns] if c['anel']=='br']; print('do Brasil: menos de 10 fotos',sum(c['treino']<10 for c in b),'10-29',sum(10<=c['treino']<30 for c in b),'30+',sum(c['treino']>=30 for c in b))

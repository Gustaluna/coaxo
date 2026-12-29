# tira a vantagem que a rede dá às espécies com mais fotos no treino: quem diz se uma espécie é comum é o mapa, não a quantidade de fotos.
# Nas fotos de prova, a primeira resposta certa passou de 64% para 66%, contando com o lugar. uso: equilibrar.py olho_b.pth olho.pth [0.9]
import os,sys,json,math,collections; A=sys.argv[1:]; sys.argv=sys.argv[:1]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import torch; from treinar import C,D,NS
quanto=float(A[2]) if len(A)>2 else .9; cotas=dict(br=110,viz=40,resto=22); n=collections.Counter(f['c'] for f in D['fotos'] if not f['t'])      # as mesmas cotas da última rodada de treino
l=torch.tensor([math.log(max(1,min(n[c],cotas[C[c]['anel']]))) for c in range(NS)]); m=torch.load(A[0],map_location='cpu',weights_only=True); m['h.bias'][:NS]-=quanto*(l-l.mean()); torch.save(m,A[1]); print('gravado',A[1],'; mediana de',sorted(n[c] for c in range(NS))[NS//2],'fotos por espécie')

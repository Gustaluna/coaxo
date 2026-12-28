# transforma o olho treinado no arquivo que o app abre (ONNX). Duas saídas: "notas", uma por classe, e "onde", um mapa de 7 x 7 que diz
# de que parte da foto vieram os pontos: é com ele que o app acha o bicho. uso: exportar.py olho.pth saida.onnx
import os,sys,json,torch,torch.nn as nn,numpy as np; sys.argv,A=[sys.argv[0]],sys.argv[1:]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from treinar import Olho,C
m=Olho(len(C)); m.load_state_dict(torch.load(A[0],map_location='cpu',weights_only=True)); m.eval()
def fundir(p):
    for n,f in list(p.named_children()):
        if hasattr(f,'fuse') and hasattr(f,'bn'): setattr(p,n,f.fuse())
        else: fundir(f)
class App(nn.Module):
    def __init__(s,m):
        super().__init__(); s.b=m.b; d=(m.bn.running_var+m.bn.eps).sqrt(); n=m.b.head.norm; s.h=nn.Linear(m.h.in_features,m.h.out_features); s.h.weight.data=m.h.weight.data/d*n.weight.data; s.h.bias.data=m.h.bias.data-(m.h.weight.data/d)@(m.bn.running_mean-n.bias.data); s.eps=n.eps; s.register_buffer('meio',s.h.weight.data.mean(0,keepdim=True))
    def forward(s,foto):
        f=s.b.forward_features(foto); v=f.mean((2,3)); mu=v.mean(1,keepdim=True); d=(((v-mu)**2).mean(1,keepdim=True)+s.eps).sqrt(); notas=s.h((v-mu)/d)
        w=torch.softmax(notas,1)@s.h.weight-s.meio; onde=((f-mu[:,:,None,None])*w[:,:,None,None]).sum(1)/d[:,:,None]; return notas,onde
x=torch.randn(2,3,224,224)
with torch.no_grad(): a=m(x); q=App(m).eval(); b=q(x)[0]; fundir(q.b); c=q(x)[0]; print('diferença',(a-b).abs().max().item(),(a-c).abs().max().item())
torch.onnx.export(q,(x[:1],),A[1],input_names=['foto'],output_names=['notas','onde'],opset_version=17,do_constant_folding=True,dynamo=False); print('gravado',A[1])

# pesos em 8 bits, uma escala por canal; ao abrir, o app volta para 32 bits. As convoluções ficam em 16: são só 5% dos pesos, e quase todo
# o estrago vinha delas (com elas em 8 bits, a resposta mudava em 8% das fotos). uso: encolher.py entrada.onnx saida.onnx
import sys,os,collections,onnx,numpy as np; from onnx import helper as H,numpy_helper as nh,TensorProto as TP
m=onnx.load(sys.argv[1]); g=m.graph; usos=collections.defaultdict(list)
for n in g.node:
    for k,i in enumerate(n.input): usos[i].append((n.op_type,k,{a.name:a.i for a in n.attribute}))
ini,abrir,q8,f16=[],[],0,0
for t in g.initializer:
    x=nh.to_array(t); u=usos[t.name]; ops={(o,k) for o,k,_ in u}
    eixo=1 if ops=={('MatMul',1)} and x.ndim==2 else (0 if next(a for o,_,a in u if o=='Gemm').get('transB') else 1) if ('Gemm',1) in ops and ops<={('Gemm',1),('MatMul',1)} else None
    if t.data_type==TP.FLOAT and eixo is not None and x.size>=2000:
        f=[1]*x.ndim; f[eixo]=x.shape[eixo]; e=np.maximum(np.abs(x).max(axis=tuple(k for k in range(x.ndim) if k!=eixo))/127,1e-12).astype('f4'); ini+=[nh.from_array(np.rint(x/e.reshape(f)).astype('i1'),t.name+'_q'),nh.from_array(e,t.name+'_e'),nh.from_array(np.zeros(len(e),'i1'),t.name+'_z')]; abrir.append(H.make_node('DequantizeLinear',[t.name+s for s in('_q','_e','_z')],[t.name],axis=eixo)); q8+=x.size
    elif t.data_type==TP.FLOAT and x.size>=512: ini.append(nh.from_array(x.astype('f2'),t.name+'_16')); abrir.append(H.make_node('Cast',[t.name+'_16'],[t.name],to=TP.FLOAT)); f16+=x.size
    else: ini.append(t)
nos=list(g.node); del g.node[:],g.initializer[:]; g.node.extend(abrir+nos); g.initializer.extend(ini); onnx.checker.check_model(m); onnx.save(m,sys.argv[2]); print(q8,'pesos em 8 bits,',f16,'em 16;',round(os.path.getsize(sys.argv[1])/1e6,1),'->',round(os.path.getsize(sys.argv[2])/1e6,1),'MB')

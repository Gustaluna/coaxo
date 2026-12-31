# do mapa de 7 x 7 ao quadrado que enquadra o bicho: a mesma conta de quadradoDoMapa, em apps/legacy/foto.js
import cv2,numpy as np; MEAN=np.array([.485,.456,.406],'f4')*255; STD=np.array([.229,.224,.225],'f4')*255
def inteira(im):         # a foto toda dentro do quadrado, com a cor média em volta, e onde ela ficou: x, y, largura e altura, de 0 a 1
    h,w=im.shape[:2]; k=224/max(h,w); a,b=round(h*k),round(w*k); y,x=(224-a)//2,(224-b)//2; t=np.zeros((224,224,3),'f4'); t[y:y+a,x:x+b]=(cv2.resize(im,(b,a),interpolation=cv2.INTER_AREA).astype('f4')-MEAN)/STD; return t.transpose(2,0,1),(x/224,y/224,b/224,a/224)
def quadrado(mapa,foto,N=56,folga=1.9):      # devolve o centro e o lado
    fx,fy,fl,fa=foto; n=mapa.shape[0]; menor=min(fl,fa); u=np.clip((np.arange(N)+.5)*n/N-.5,0,n-1); a=np.minimum(n-2,np.floor(u)).astype(int); p=u-a; m=mapa.astype('f8'); v=(m[a]*(1-p)[:,None]+m[a+1]*p[:,None]); v=v[:,a]*(1-p)+v[:,a+1]*p
    c=(np.arange(N)+.5)/N; v=v*((c>=fy)&(c<=fy+fa))[:,None]*((c>=fx)&(c<=fx+fl)); mx=v.max()
    if not mx>0: return fx+fl/2,fy+fa/2,menor
    v=np.maximum(0,v-.35*mx); k,rot=cv2.connectedComponents((v>0).astype('u1'),connectivity=8); f=[v[rot==i].sum() for i in range(1,k)]; b=1+int(np.argmax(f)); v=np.where(rot==b,v,0); s=v.sum()
    def borda(l,u): q=np.cumsum(l); i=int(np.searchsorted(q,u*s)); return (i+(u*s-(q[i-1] if i else 0))/l[i])/N
    cols,lins=v.sum(0),v.sum(1); x0,x1,y0,y1=borda(cols,.04),borda(cols,.96),borda(lins,.04),borda(lins,.96); l=min(menor,max(.3*menor,folga*max(x1-x0,y1-y0))); r=l/2
    return min(fx+fl-r,max(fx+r,(x0+x1)/2)),min(fy+fa-r,max(fy+r,(y0+y1)/2)),l

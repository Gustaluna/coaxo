# Esculpe os três bichos em 3D do app: um sapo, uma rã e uma perereca, genéricos (nenhum é uma espécie de verdade).
# Cada um é uma soma de formas simples (elipsoides e cápsulas) que se fundem; daí sai uma malha de triângulos com a cor, a sombra e a parte do corpo de cada ponto.
# As proporções seguem o que os artigos medem: sapo de pernas curtas e corpo largo; rã de pernas compridas; perereca de discos nas pontas dos dedos e olhos grandes.
# Uso: pip install numpy scikit-image fast-simplification ; python esculpir.py [passo]      (passo menor = mais detalhe; .0065 é o do app)
import numpy as np,json,gzip,sys,time; from pathlib import Path; from skimage.measure import marching_cubes; import fast_simplification as fs
SAIDA=Path(__file__).resolve().parents[2].parent/'legacy/bichos3d'; F='f4'; v=lambda *a:np.array(a,F)
# ------------------------------------------------------------------ formas
def ell(P,c,r): q=P-v(*c); r=v(*r); a=np.linalg.norm(q/r,axis=1); b=np.linalg.norm(q/(r*r),axis=1); return a*(a-1)/np.maximum(b,1e-6)
def cap(P,a,b,ra,rb): a,b=v(*a),v(*b); e=b-a; q=P-a; h=np.clip(q@e/(e@e),0,1); return np.linalg.norm(q-h[:,None]*e,axis=1)-(ra+h*(rb-ra))
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def tri(P,a,b,c,esp):      # uma pele fina entre três pontos: a membrana entre os dedos
    a,b,c=v(*a),v(*b),v(*c); ba,cb,ac=b-a,c-b,a-c; pa,pb,pc=P-a,P-b,P-c; n=np.cross(ba,ac); d2=lambda x:np.einsum('ij,ij->i',x,x)
    dentro=(np.sign(pa@np.cross(ba,n))+np.sign(pb@np.cross(cb,n))+np.sign(pc@np.cross(ac,n)))<2
    borda=np.minimum(np.minimum(d2(ba*np.clip(pa@ba/(ba@ba),0,1)[:,None]-pa),d2(cb*np.clip(pb@cb/(cb@cb),0,1)[:,None]-pb)),d2(ac*np.clip(pc@ac/(ac@ac),0,1)[:,None]-pc)); return np.sqrt(np.where(dentro,borda,(pa@n)**2/(n@n)))-esp
def ruido(P,f,s=0):       # ruído suave de três dimensões, para as manchas
    q=P*f+s*17.3; i=np.floor(q).astype('i8'); u=q-i; u=u*u*(3-2*u); r=0.
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): h=((i[:,0]+a)*374761393+(i[:,1]+b)*668265263+(i[:,2]+c)*2147483629)&0xffffffff; h=((h^(h>>13))*1274126177)&0xffffffff; r=r+(h/4294967295.)*np.where(a,u[:,0],1-u[:,0])*np.where(b,u[:,1],1-u[:,1])*np.where(c,u[:,2],1-u[:,2])
    return r.astype(F)
E_=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
misto=lambda a,b,t:a+(b-a)*np.asarray(t)[...,None]
hexa=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)],F)
# partes do corpo que a página pode acender: 0 pele, 1 discos, 2 pernas de trás, 3 braços, 4 glândulas atrás dos olhos, 5 membrana, 6 dobra das costas, 7 olhos
# ------------------------------------------------------------------ dedos
def mao(P,pulso,ang,comps,abre,raio,disco,s,palma,web=0.,arco=.018):      # ang: para onde a mão aponta (0 = frente, + = para fora). Devolve (distância, distância só dos discos, distância só da membrana)
    d=ell(P,(pulso[0]+s*np.sin(ang)*palma[2]*.7,max(pulso[1]*.55,palma[1]*.95),pulso[2]+np.cos(ang)*palma[2]*.7),palma); dd=np.full(len(P),9.,F); dw=np.full(len(P),9.,F); L=[]
    for c,a in zip(comps,abre):
        g=ang+a; di=np.array([s*np.sin(g),0,np.cos(g)]); b=np.array([pulso[0],0,pulso[2]])+np.array([s*np.sin(ang+a*.55),0,np.cos(ang+a*.55)])*palma[2]*1.05; y0=palma[1]*.95
        p0,p1,p2,p3=b+[0,y0,0],b+di*c*.36+[0,y0+arco*.6,0],b+di*c*.72+[0,raio*1.15+arco*.22,0],b+di*c+[0,raio*.95,0]; L.append((p0,p1,p2,p3))
        t=np.minimum(np.minimum(cap(P,p0,p1,raio*1.32,raio*1.08),cap(P,p1,p2,raio*1.14,raio*.98)),cap(P,p2,p3,raio*1.02,raio*(.86 if disco else .62))); d=smin(d,t,raio*1.3)
        for q in (p1,p2): d=smin(d,np.linalg.norm(P-v(*(q-[0,raio*.25,0])),axis=1)-raio*1.2,raio)       # as juntas
        if disco: q=ell(P-0,p3+di*disco*.42+[0,disco*.40-raio*.95,0],(disco,disco*.42,disco*.94)); dd=np.minimum(dd,q); d=smin(d,q,disco*.3)
    if web:
        for (a0,a1,a2,a3),(b0,b1,b2,b3) in zip(L,L[1:]):
            pa,pb=a1+(a3-a1)*web*.9,b1+(b3-b1)*web*.9; m=(a1+b1)/2*.45+(pa+pb)/2*.55; b=(a0+b0)/2; w=np.minimum(np.minimum(tri(P,b,pa*[1,.8,1],m*[1,.8,1],.0058),tri(P,b,m*[1,.8,1],pb*[1,.8,1],.0058)),9); dw=np.minimum(dw,w); d=smin(d,w,.008)
    return d,dd,dw
def bicho(nome):
    G=np.pi/180
    if nome=='perereca':
        corpo=[((0,.200,-.330),(.105,.088,.165)),((0,.222,-.120),(.158,.118,.235)),((0,.268,.080),(.146,.112,.180)),((0,.325,.255),(.158,.083,.165))]; k=.09
        cab=[((0,.340,.355),(.128,.070,.125),.05),((0,.290,.270),(.140,.060,.160),.035)]; olho=dict(c=(.134,.388,.300),r=.0600,g=(.80,.20,.50),alto=1.16)
        perna=dict(quadril=(.082,.192,-.350),joelho=(.365,.202,-.005),calc=(.292,.074,-.442),tarso=(.408,.033,-.215),rc=(.050,.027),rp=(.035,.021),rt=(.021,.017),barriga=.039); braco=dict(ombro=(.128,.238,.135),cot=(.272,.158,.040),pulso=(.262,.040,.205),r=(.031,.025,.031,.019))
        pe=dict(comps=(.105,.150,.205,.262,.205),abre=[a*G for a in(-50,-27,-7,12,36)],raio=.0108,disco=.0275,palma=(.026,.013,.062),web=.42,ang=31*G); mo=dict(comps=(.088,.105,.155,.128),abre=[a*G for a in(-52,-20,10,44)],raio=.0112,disco=.030,palma=(.030,.0135,.030),web=0,ang=18*G)
    elif nome=='ra':
        corpo=[((0,.165,-.330),(.120,.105,.150)),((0,.205,-.140),(.188,.145,.230)),((0,.275,.060),(.175,.138,.190)),((0,.350,.220),(.160,.100,.160))]; k=.10
        cab=[((0,.378,.312),(.126,.074,.118),.06),((0,.379,.392),(.072,.049,.060),.06),((0,.317,.246),(.146,.066,.156),.030)]; olho=dict(c=(.114,.437,.256),r=.0500,g=(.76,.40,.42),alto=1.17)
        perna=dict(quadril=(.095,.155,-.365),joelho=(.388,.196,.072),calc=(.322,.072,-.452),tarso=(.462,.034,-.195),rc=(.088,.034),rp=(.050,.024),rt=(.025,.020),barriga=.066); braco=dict(ombro=(.150,.235,.115),cot=(.285,.140,.030),pulso=(.235,.038,.200),r=(.042,.034,.040,.023))
        pe=dict(comps=(.130,.195,.275,.350,.262),abre=[a*G for a in(-40,-22,-7,8,26)],raio=.0112,disco=0,palma=(.026,.014,.066),web=.62,ang=27*G); mo=dict(comps=(.105,.110,.145,.115),abre=[a*G for a in(-48,-18,10,42)],raio=.0125,disco=0,palma=(.032,.016,.032),web=0,ang=-2*G)
    else:
        corpo=[((0,.150,-.300),(.178,.122,.162)),((0,.178,-.120),(.278,.163,.235)),((0,.224,.075),(.238,.150,.185)),((0,.288,.212),(.204,.112,.150))]; k=.11
        cab=[((0,.310,.312),(.158,.082,.108),.06),((0,.240,.248),(.188,.072,.150),.028)]; olho=dict(c=(.136,.374,.250),r=.0490,g=(.80,.28,.44),alto=1.22)
        perna=dict(quadril=(.150,.135,-.315),joelho=(.398,.142,-.060),calc=(.340,.062,-.392),tarso=(.446,.036,-.235),rc=(.078,.042),rp=(.050,.032),rt=(.031,.026),barriga=.054); braco=dict(ombro=(.200,.186,.112),cot=(.352,.112,.062),pulso=(.285,.044,.225),r=(.052,.044,.050,.032))
        pe=dict(comps=(.075,.105,.145,.190,.130),abre=[a*G for a in(-46,-24,-5,13,38)],raio=.0150,disco=0,palma=(.036,.019,.055),web=.30,ang=33*G); mo=dict(comps=(.078,.082,.108,.080),abre=[a*G for a in(-50,-18,12,46)],raio=.0165,disco=0,palma=(.042,.022,.036),web=0,ang=-26*G)
    sorte=np.random.default_rng(4); verrugas=None
    def dist(P,partes=False):
        A=P*v(1,1,1); A=np.column_stack([np.abs(P[:,0]),P[:,1],P[:,2]]); d=ell(P,*corpo[0])
        for c,r in corpo[1:]: d=smin(d,ell(P,c,r),k)
        for c,r,kk in cab: d=smin(d,ell(P,c,r),kk)
        O=v(*olho['c']); g=v(*olho['g']); g=g/np.linalg.norm(g); r=olho['r']; do=np.full(len(P),9.,F)
        monte=np.linalg.norm(A-(O-g*r*.30),axis=1)-r*olho['alto']; pal=ell(A,O+v(-.10,.50,-.12)*r,(r*.95,r*.66,r*1.15)); monte=smin(monte,pal,r*.4); do=monte.copy(); d=smin(d,monte,.030); d=smax(d,-(np.linalg.norm(A-(O+g*r*.44+v(0,-.07,0)*r),axis=1)-r*.98),r*.20)
        dg=np.full(len(P),9.,F); df=np.full(len(P),9.,F)
        if nome=='sapo':
            dg=ell(A,(.172,.330,.098),(.056,.046,.108)); d=smin(d,dg,.016); d=smin(d,cap(A,(.102,.398,.288),(.112,.408,.192),.013,.013),.016); d=smin(d,cap(A,(.062,.378,.332),(.096,.400,.290),.010,.012),.016)      # a glândula e as cristas da cabeça
            if verrugas is not None:
                for (x,y,z,q) in verrugas: d=smin(d,np.linalg.norm(P-v(x,y,z),axis=1)-q,.013)
        if nome=='ra':
            pts=[(.120,.430,.205),(.152,.384,.110),(.160,.334,-.010),(.150,.290,-.125),(.120,.242,-.235),(.088,.206,-.320)]
            for a,b in zip(pts,pts[1:]): df=np.minimum(df,cap(A,a,b,.0105,.0105))
            d=smin(d,df,.016); d=smin(d,cap(A,(.136,.414,.222),(.164,.350,.140),.009,.008),.014)
        dp=np.full(len(P),9.,F); db=dp.copy(); dd=dp.copy(); dw=dp.copy()
        for s in (-1,1):      # um lado um pouco diferente do outro: bicho parado de verdade nunca está simétrico
            j=lambda p,dx=0,dz=0:(s*(p[0]+dx),p[1],p[2]+dz); t=(.012,-.022) if s<0 else (0,0); q=perna
            H,K,C,T=j(q['quadril']),j(q['joelho'],t[0],t[1]*1.2),j(q['calc'],0,t[1]*.4),j(q['tarso'],t[0]*.6,t[1])
            coxa=smin(cap(P,H,K,*q['rc']),ell(P,[(a*.55+b*.45) for a,b in zip(H,K)],(q['barriga']*1.25,q['barriga'],q['barriga']*1.5)),.04); canela=smin(cap(P,K,C,*q['rp']),np.linalg.norm(P-v(*[(a*.68+b*.32) for a,b in zip(K,C)]),axis=1)-q['barriga']*.92,.05)
            tar=smin(cap(P,C,T,q['rt'][0]*1.12,q['rt'][1]),np.linalg.norm(P-v(*C),axis=1)-q['rt'][0]*1.35,.012); x=pe.copy(); an=x.pop('ang'); f,fd,fw=mao(P,T,an+(.09 if s<0 else 0),s=s,**x)
            joel=np.linalg.norm(P-v(*K),axis=1)-q['rc'][1]*1.03; perna_=smin(smin(smin(coxa,canela,.014),joel,.02),smin(tar,f,.014),.012); d=smin(d,coxa,.045); d=smin(d,perna_,.010); dp=np.minimum(dp,perna_); dd=np.minimum(dd,fd); dw=np.minimum(dw,fw)
            b=braco; t=(.006,.020) if s<0 else (0,0); O_,K_,W=j(b['ombro']),j(b['cot'],t[0],t[1]*.4),j(b['pulso'],t[0],t[1]); r=b['r']; bi=smin(cap(P,O_,K_,r[0],r[1]),cap(P,K_,W,r[2],r[3]),.012); x=mo.copy(); an=x.pop('ang'); f,fd,fw=mao(P,W,an+(-.10 if s<0 else 0),s=s,**x); bi=smin(bi,f,.016); d=smin(d,cap(P,O_,K_,r[0],r[1]),.040); d=smin(d,bi,.010); db=np.minimum(db,bi); dd=np.minimum(dd,fd)
        if not partes: return d
        q=np.stack([np.full(len(P),.012,F),dd-.004,dp,db,dg-.004,dw-.0035,df-.003,do],1); q[:,2]=np.where(dp<.004,dp,9); q[:,3]=np.where(db<.004,db,9); return d,np.where(dd<.006,1,np.where((dw<.0035)&(dp<.02),5,np.where(dg<.010,4,np.where(df<.006,6,np.where(q[:,2]<.004,2,np.where(q[:,3]<.004,3,0))))))
    if nome=='sapo':      # verrugas grandes espalhadas nas costas e nos lados
        L=[]; 
        for _ in range(9000):
            x,z=sorte.uniform(-.27,.27),sorte.uniform(-.44,.17); y=.55
            for _ in range(26):
                p=np.array([[x,y,z]],F); q=dist(p)[0]
                if q<.003: break
                y-=max(q*.8,.002)
            if q<.004 and y>.14 and all((x-a)**2+(y-b)**2+(z-c)**2>(.034+e)**2 for a,b,c,e in L) and abs(x)>.018 and not (abs(abs(x)-.172)<.062 and z>-.02): L.append((x,y-.003,z,sorte.uniform(.009,.019)))
            if len(L)>=74: break
        verrugas=L
    return dist,olho
def cores(nome,P,N,part):
    x,y,z=np.abs(P[:,0]),P[:,1],P[:,2]; n1,n2,n3=ruido(P,7.5,1),ruido(P,16,2),ruido(P,42,3); baixo=E_(.05,-.55,N[:,1])
    membro=np.isin(part,(2,3,1,5)); 
    if nome=='perereca':
        c=misto(hexa('#74a63c'),hexa('#4d812f'),E_(.35,.75,n1)); c=misto(c,hexa('#a9cf5b'),E_(.62,.78,n3)*.35); lado=E_(.15,-.25,N[:,1])*(~membro); c=misto(c,hexa('#d8c65a'),lado*.85); c=misto(c,hexa('#efe6c0'),baixo)
        faixa=np.exp(-((y-(.368+.13*(z-.30)-.55*np.maximum(.22-z,0)*.55))/.020)**2)*(~membro)*E_(-.30,-.10,z)*(N[:,1]<.72); c=misto(c,hexa('#33401b'),np.clip(faixa*1.1,0,1)*.80)
        c=misto(c,hexa('#e3913c'),(part==2)*E_(.15,-.35,N[:,1])*E_(.3,.45,n2)*.75); c=misto(c,hexa('#d9d98a'),(part==1)*.75); c=misto(c,hexa('#c3a64c'),(part==5)*.6)
    elif nome=='ra':
        c=misto(hexa('#8b7440'),hexa('#6d6a34'),E_(.3,.7,n1)); m=E_(.56,.62,ruido(P,9.0,21)*.75+n2*.25)*(~membro)*(N[:,1]>-.1); c=misto(c,hexa('#33281a'),m*.88); barras=E_(.35,.75,np.sin(np.where(part==2,(z*1.0+x*.9)*34,(z+x)*46))*.5+.5+.25*(n2-.5))*np.isin(part,(2,3)); c=misto(c,hexa('#3b2e1c'),barras*.75)
        c=misto(c,hexa('#d3aa5b'),(part==6)*.85); c=misto(c,hexa('#efe7cf'),baixo*(1-.25*E_(.5,.7,n2))); lab=E_(.55,.9,np.sin(z*70)*.5+.5)*(y<.350+.1*(z-.3))*(y>.28)*(z>.14)*(~membro)*(1-baixo); c=misto(c,hexa('#3b2e1c'),lab*.7); c=misto(c,hexa('#9a8a5a'),(part==5)*.7)
    else:
        c=misto(hexa('#9a7446'),hexa('#7b5a35'),E_(.3,.7,n1)); m=E_(.54,.62,ruido(P,8.0,11)*.7+n2*.3)*(N[:,1]>-.2); c=misto(c,hexa('#432e1c'),m*.80); c=misto(c,hexa('#c9a066'),E_(.60,.80,n3)*.45)
        c=misto(c,hexa('#dcc08a'),np.exp(-(x/.0125)**2)*(~membro)*(N[:,1]>.35)*(z<.30)*.9); c=misto(c,hexa('#c99350'),(part==4)*.92); c=misto(c,hexa('#e2d3ab'),baixo*(1-.55*E_(.48,.66,n2)))
    return np.clip(c,0,1)
LUZ=v(-.52,.74,.46); LUZ=LUZ/np.linalg.norm(LUZ)
def grad(f,P,h=.0016): return np.stack([f(P+v(h,0,0))-f(P-v(h,0,0)),f(P+v(0,h,0))-f(P-v(0,h,0)),f(P+v(0,0,h))-f(P-v(0,0,h))],1)
def unit(a): return a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-9)
def sombra(f,P,D,ini=.02,k=9.):      # quanto da lanterna chega: anda na direção da luz e vê se algo passa perto
    t=np.full(len(P),ini,F); r=np.ones(len(P),F)
    for _ in range(22): q=np.maximum(f(P+D*t[:,None]),0); r=np.minimum(r,np.clip(k*q/t,0,1)); t+=np.clip(q,.012,.09)
    return r*r*(3-2*r)
def oclusao(f,P,N,chao=True):
    s=0.; w=1.
    for h in (.012,.03,.06,.11,.18): Q=P+N*h; q=f(Q); q=np.minimum(q,Q[:,1]) if chao else q; s=s+w*np.maximum(h-q,0)/h; w*=.8
    return np.clip(1-s/2.6,0,1)
def fazer(nome,passo,tri_=19000):
    t0=time.time(); f,olho=bicho(nome); lo,hi=v(-.68,-.012,-.62),v(.68,.60,.60); ax=[np.arange(a,b+passo,passo,F) for a,b in zip(lo,hi)]; n=[len(a) for a in ax]; V=np.full(n,.2,F)
    # primeiro uma conta grossa, para só olhar de perto onde a pele passa
    g=4; gx=[a[::g] for a in ax]; M=np.stack(np.meshgrid(*gx,indexing='ij'),-1).reshape(-1,3); D=f(M).reshape([len(a) for a in gx]); perto=np.abs(D)<passo*g*1.9
    ij=np.argwhere(perto); blocos=np.zeros(n,bool)
    for i,j,k in ij: blocos[max(0,i*g-g//2-1):i*g+g//2+2,max(0,j*g-g//2-1):j*g+g//2+2,max(0,k*g-g//2-1):k*g+g//2+2]=True
    sinal=np.repeat(np.repeat(np.repeat(D,g,0),g,1),g,2)[:n[0],:n[1],:n[2]]; V[:]=np.where(sinal<0,-.2,.2)
    I=np.argwhere(blocos); 
    for p in range(0,len(I),400000): q=I[p:p+400000]; V[q[:,0],q[:,1],q[:,2]]=f(np.stack([ax[0][q[:,0]],ax[1][q[:,1]],ax[2][q[:,2]]],1))
    X,T,_,_=marching_cubes(V,0.,spacing=(passo,)*3); X=(X+lo).astype(F); T=T[:,::-1]
    X,T=fs.simplify(X,T.astype('u4'),target_count=tri_,agg=4.); X=X.astype(F)
    for _ in range(3): d=f(X); G_=unit(grad(f,X)); X=X-G_*np.clip(d,-.004,.004)[:,None]
    N=unit(grad(f,X)).astype(F); _,part=f(X,True); X[:,1]=np.maximum(X[:,1],.0004)
    fl=np.einsum('ij,ij->i',np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]),N[T].sum(1)); T[fl<0]=T[fl<0][:,::-1]
    ao=oclusao(f,X,N); lu=sombra(f,X+N*.006,LUZ); c=cores(nome,X,N,part)
    # a sombra no chão, num quadrado de 96 por 96 em volta do bicho
    m=96; s=np.linspace(-.95,.95,m,dtype=F); Q=np.stack(np.meshgrid(s,s,indexing='xy'),-1).reshape(-1,2); Q=np.column_stack([Q[:,0],np.full(m*m,.002,F),Q[:,1]]).astype(F); so=sombra(f,Q,LUZ,.012,7.); oc=oclusao(f,Q,np.tile(v(0,1,0),(m*m,1)),False)
    chao=np.stack([so.reshape(m,m),oc.reshape(m,m)],-1)
    # ordem dos triângulos e dos pontos que o vídeo lê mais depressa e comprime melhor
    o=np.lexsort((X[T].mean(1)[:,0],np.round(X[T].mean(1)[:,1],1),np.round(X[T].mean(1)[:,2],1))); T=T[o]; _,pri=np.unique(T.ravel(),return_index=True); ordem=T.ravel()[np.sort(pri)]; novo=np.full(len(X),-1); novo[ordem]=np.arange(len(ordem)); T=novo[T]; X,N,part,ao,lu,c=[a[ordem] for a in (X,N,part,ao,lu,c)]
    a,b=X.min(0),X.max(0); q=np.round((X-a)/(b-a)*65535).astype('<u2'); nn=N/np.abs(N).sum(1,keepdims=True); e=nn[:,[0,2]].copy(); inv=nn[:,1]<0; e[inv]=((1-np.abs(nn[:,[2,0]]))*np.where(nn[:,[0,2]]>=0,1,-1))[inv]; e=np.round(np.clip(e,-1,1)*127).astype('i1')
    by=lambda z:np.round(np.clip(z,0,1)*255).astype('u1'); corpo=q.tobytes()+e.tobytes()+by(c).tobytes()+by(ao).tobytes()+by(lu).tobytes()+part.astype('u1').tobytes()+T.astype('<u2').tobytes()+by(chao).tobytes()
    ficha=dict(nome=nome,pontos=len(X),triangulos=len(T),de=[round(float(z),5) for z in a],ate=[round(float(z),5) for z in b],chao=m,meio=.95,olho=dict(c=olho['c'],r=olho['r'],g=[round(float(z),4) for z in v(*olho['g'])/np.linalg.norm(v(*olho['g']))]))
    h=json.dumps(ficha,separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%4); SAIDA.mkdir(parents=True,exist_ok=True); z=gzip.compress(len(h).to_bytes(4,'little')+h+corpo,9,mtime=0); (SAIDA/f'{nome}.bin').write_bytes(z); print(nome,len(X),'pontos',len(T),'triângulos',round(len(z)/1024),'KB',round(time.time()-t0),'s',{int(k):int(n) for k,n in zip(*np.unique(part,return_counts=True))},flush=True)
if __name__=='__main__':
    passo=float(sys.argv[1]) if len(sys.argv)>1 else .0065
    for n in (sys.argv[2].split(',') if len(sys.argv)>2 else ('sapo','ra','perereca')): fazer(n,passo)

// The shaders of bicho3d.js, copied without changing a character: they run on the graphics card.
// The names inside them (uTela, uLugar...) are the ones scene.ts looks up.

export const COMMON = `precision highp float;
vec3 claro(vec3 c){return pow(c,vec3(2.2));}
vec3 tela(vec3 c){c=c/(1.+c*.32)*1.18;return pow(clamp(c,0.,1.),vec3(1./2.2));}
const vec3 LAMPADA=vec3(1.62,1.34,.94),CEU=vec3(.13,.21,.18),CHAO=vec3(.055,.060,.035),LUAR=vec3(.40,.66,.60);`;
export const SKIN_VERTEX = `attribute vec3 aPos;attribute vec2 aNor;attribute vec3 aCor;attribute vec3 aLuz;attribute float aAcesa;
uniform mat4 uTela;uniform mat4 uLugar;uniform vec3 uDe,uTam;varying vec3 vPos,vNor,vCor,vMundo;varying vec3 vLuz;varying float vAcesa;
void main(){vAcesa=aAcesa;vec3 p=uDe+aPos*uTam;vec3 n=vec3(aNor.x,1.-abs(aNor.x)-abs(aNor.y),aNor.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);
vPos=p;vNor=normalize(n);vCor=aCor;vLuz=aLuz;vec4 m=uLugar*vec4(p,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;
export const SKIN_FRAGMENT = `${COMMON}
uniform vec3 uOlhar,uDirLuz,uPele,uAcesa;uniform vec4 uBoca,uNarina,uOuvido;uniform float uParte,uAceso;uniform mat4 uLugar;varying vec3 vPos,vNor,vCor,vMundo;varying vec3 vLuz;varying float vAcesa;
float sorte(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float grao(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(sorte(i),sorte(i+vec3(1,0,0)),f.x),mix(sorte(i+vec3(0,1,0)),sorte(i+vec3(1,1,0)),f.x),f.y),mix(mix(sorte(i+vec3(0,0,1)),sorte(i+vec3(1,0,1)),f.x),mix(sorte(i+vec3(0,1,1)),sorte(i+vec3(1,1,1)),f.x),f.y),f.z);}
float verruga(vec3 p){vec3 i=floor(p),f=fract(p);float r=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(float(x),float(y),float(z));float h=sorte(i+g);vec3 d=g+vec3(h,sorte(i+g+7.7),sorte(i+g+3.1))-f;float q=.30+.34*h;r=max(r,(1.-smoothstep(0.,q,length(d)))*(.35+.65*h));}return r;}
float relevo(vec3 p){return uPele.x>.6?verruga(p*uPele.z)*.9+grao(p*uPele.z*3.1)*.22:grao(p*uPele.z)*.6+grao(p*uPele.z*2.3)*.4;}
void main(){
 vec3 N=normalize(vNor);float dorso=smoothstep(-.35,.25,N.y);float mao=step(.5,vLuz.z*255.)*step(vLuz.z*255.,1.5);
 float forca=uPele.x*(.35+.65*dorso)*(1.-mao*.8);vec2 e=vec2(.0018,0.);float r0=relevo(vPos);vec3 g=vec3(relevo(vPos+e.xyy)-r0,relevo(vPos+e.yxy)-r0,relevo(vPos+e.yyx)-r0)/e.x;g-=N*dot(g,N);N=normalize(N-g*forca*(uPele.x>.6?.017:.0090));
 vec3 base=claro(vCor);base*=uPele.x>.6?(.80+.42*r0):(.92+.16*r0);
 float ax=abs(vPos.x);float boca=abs(vPos.y-(uBoca.x+uBoca.y*(vPos.z-uBoca.z)));base*=1.-.72*(1.-smoothstep(.0012,.0052,boca))*smoothstep(uBoca.w+uBoca.z-.05,uBoca.w+uBoca.z+.02,vPos.z);
 float nar=length(vec3(ax,vPos.yz)-uNarina.xyz);base*=1.-.9*(1.-smoothstep(uNarina.w*.6,uNarina.w,nar));
 float ouv=length(vec3(ax,vPos.yz)-uOuvido.xyz)/uOuvido.w;base=mix(base,base*(.62+.55*smoothstep(.0,.8,ouv)),1.-smoothstep(.92,1.02,ouv));base*=1.-.45*exp(-pow((ouv-1.)*9.,2.));
 float acesa=uParte<0.?0.:smoothstep(.40,.58,vAcesa)*uAceso;float apaga=uParte<0.?1.:mix(1.,.42,uAceso*(1.-acesa));
 vec3 n=normalize(mat3(uLugar)*N),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);
 float oc=vLuz.x,lu=vLuz.y;float d=max((dot(n,L)+.22)/1.22,0.)*lu;vec3 amb=mix(CHAO,CEU,n.y*.5+.5)*(.35+.65*oc)*oc*1.55;
 float beira=pow(1.-max(dot(n,V),0.),3.2)*smoothstep(-.5,.5,n.y+.35)*oc;
 vec3 c=base*(LAMPADA*d+amb+vec3(.10,.075,.045)*max(dot(n,V),0.)*oc);float liso=uPele.y;
 c+=vec3(1.,.93,.78)*pow(max(dot(n,H),0.),mix(10.,70.,liso))*mix(.05,.55,liso)*lu*(.4+.6*oc);c+=LUAR*beira*(.16+.24*liso);
 c*=apaga;c=mix(c,uAcesa*(.16+.62*d+.30*oc*oc+.30*beira)+c*.45,acesa*.86);
 gl_FragColor=vec4(tela(c),1.);}`;
export const BALL_VERTEX = `attribute vec3 aPos;uniform mat4 uTela;uniform mat4 uLugar;uniform vec4 uBola;uniform vec3 uEsticar;varying vec3 vN,vMundo;
void main(){vec3 p=uBola.xyz+aPos*uBola.w*uEsticar;vN=normalize(aPos/uEsticar);vec4 m=uLugar*vec4(p,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;
export const EYE_FRAGMENT = `${COMMON}
uniform vec3 uOlhar,uDirLuz,uMira,uIris,uIris2;uniform mat4 uLugar;uniform float uApaga;varying vec3 vN,vMundo;
float s1(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){vec3 N=normalize(vN),G=normalize(uMira),U=normalize(vec3(0.,1.,0.)-G*G.y),S=cross(U,G);float a=dot(N,S),b=dot(N,U),c=dot(N,G);float r=length(vec2(a,b));
 float ang=atan(b,a);float fio=s1(floor(ang*14.))*.5+s1(floor(ang*37.))*.5;vec3 iris=mix(claro(uIris),claro(uIris2),smoothstep(.30,.86,r)*.85+.25*fio*smoothstep(.2,.6,r));
 iris+=claro(uIris)*.5*exp(-pow((r-.40-.02*fio)*13.,2.));float pup=pow(abs(a)/.56,1.8)+pow(abs(b)/.31,1.8);vec3 base=mix(vec3(.004,.006,.004),iris,smoothstep(.86,1.02,pup));
 base=mix(base,vec3(.012,.012,.008),smoothstep(.80,.93,r));if(c<0.)base=vec3(.012,.012,.008);
 vec3 n=normalize(mat3(uLugar)*N),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);
 float d=max((dot(n,L)+.35)/1.35,0.);vec3 cor=base*(LAMPADA*d*1.05+CEU*1.5+.16);cor+=vec3(1.,.97,.88)*pow(max(dot(n,H),0.),160.)*1.9;cor+=LUAR*pow(1.-max(dot(n,V),0.),4.)*.35;
 gl_FragColor=vec4(tela(cor*uApaga),1.);}`;
export const SAC_FRAGMENT = `${COMMON}
uniform vec3 uOlhar,uDirLuz,uCor;uniform mat4 uLugar;varying vec3 vN,vMundo;
void main(){vec3 n=normalize(mat3(uLugar)*normalize(vN)),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);float d=max((dot(n,L)+.55)/1.55,0.),b=pow(1.-max(dot(n,V),0.),2.2);
 vec3 c=claro(uCor)*(LAMPADA*d+CEU*1.2+CHAO)+claro(uCor)*b*.45;c+=vec3(1.,.95,.8)*pow(max(dot(n,H),0.),60.)*.7;gl_FragColor=vec4(tela(c),1.);}`;
export const PLANE_VERTEX = `attribute vec2 aPos;uniform mat4 uTela;uniform mat4 uLugar;uniform vec4 uQuadro;uniform float uAlto;varying vec2 vUv;void main(){vUv=aPos*.5+.5;gl_Position=uTela*uLugar*vec4(uQuadro.x+aPos.x*uQuadro.z,uAlto,uQuadro.y+aPos.y*uQuadro.w,1.);}`;
export const PLANE_FRAGMENT = `${COMMON}
uniform sampler2D uFig;uniform float uTipo;varying vec2 vUv;
void main(){vec2 q=vUv*2.-1.;float r=length(q);
 if(uTipo<.5){float a=1.-smoothstep(.28,1.,r);a*=a;vec3 c=vec3(.030,.052,.031)*(.4+1.5*(1.-smoothstep(0.,.85,r)));gl_FragColor=vec4(tela(c)*a*.62,0.);}
 else if(uTipo<1.5){vec4 t=texture2D(uFig,vUv);float b=smoothstep(1.,.86,max(abs(q.x),abs(q.y)));float s=mix(1.,(.30+.70*t.r)*(.25+.75*t.a),b);gl_FragColor=vec4(vec3(s),1.);}
 else if(uTipo<2.5){vec4 t=texture2D(uFig,vUv);gl_FragColor=vec4(t.rgb*t.a,t.a);}
 else {float s=1.-.72*(1.-smoothstep(.55,1.,r));gl_FragColor=vec4(vec3(s),1.);}}`;
export const METAL_FRAGMENT = `${COMMON}
uniform vec3 uOlhar,uDirLuz;uniform mat4 uLugar;uniform sampler2D uFig;varying vec3 vN,vMundo;varying vec2 vUv;
void main(){vec3 n=normalize(mat3(uLugar)*vN),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);vec3 b=vN.y>.5?claro(texture2D(uFig,vUv).rgb):vec3(.55,.36,.10);
 float s=pow(max(dot(n,H),0.),22.);gl_FragColor=vec4(tela(b*(LAMPADA*max(dot(n,L),0.)*.75+CEU*1.7)+b*s*2.2+LUAR*pow(1.-max(dot(n,V),0.),4.)*.2),1.);}`;
export const METAL_VERTEX = `attribute vec3 aPos;attribute vec3 aNor;uniform mat4 uTela;uniform mat4 uLugar;varying vec3 vN,vMundo;varying vec2 vUv;void main(){vN=aNor;vUv=aPos.xz*vec2(.5,.5)+.5;vec4 m=uLugar*vec4(aPos,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;

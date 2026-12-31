// Mostra os bichos em 3D (um sapo, uma rã e uma perereca genéricos, esculpidos em treino/modelos3d/esculpir.py): arrastar gira.
// Sem biblioteca nenhuma: só o WebGL do navegador. Onde ele não existir, entra uma foto parada do modelo.
const aqui = nome => new URL(nome, import.meta.url).href, calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LUZ = [-.512, .729, .453];                                                 // de onde vem a lanterna: a mesma direção usada para esculpir as sombras

/* ------------------------------------------------------------- os modelos */

const JEITO = {      // pele: verrugas, brilho e grão; iris: as duas cores do olho; boca: por onde passa a linha; marcas: narina e ouvido (x, y, z, raio); papo: de onde ele incha
  sapo: { pele: [1, .22, 30], iris: ['#cf9a3a', '#5e3110'], boca: [.250, .20, .20, -.02], narina: [.044, .346, .405, .0085], ouvido: [.190, .292, .186, .024], papo: [0, .210, .290, .150], cor_papo: '#cbb07a' },
  ra: { pele: [.28, .75, 46], iris: ['#d6a744', '#6d3c12'], boca: [.327, .19, .20, -.02], narina: [.036, .412, .425, .007], ouvido: [.150, .372, .160, .031], papo: [0, .285, .305, .122], cor_papo: '#ddd0a6' },
  perereca: { pele: [.14, 1, 60], iris: ['#e3b046', '#8f4518'], boca: [.300, .16, .20, -.02], narina: [.040, .372, .452, .007], ouvido: [.148, .322, .200, .018], papo: [0, .262, .335, .140], cor_papo: '#e2d58c' },
};
const guardados = new Map();
const abrir = nome => { if (!guardados.has(nome)) guardados.set(nome, (async () => {
  const r = await fetch(aqui(`bichos3d/${nome}.bin`)); if (!r.ok) throw new Error('modelo 3D'); const cheio = await r.arrayBuffer(), assina = new Uint8Array(cheio, 0, 2);
  // o arquivo vem compactado; alguns servidores já o entregam aberto
  const b = assina[0] === 0x1f && assina[1] === 0x8b ? await new Response(new Blob([cheio]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : cheio;
  const n = new DataView(b).getUint32(0, true), f = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let p = 4 + n; const q = f.pontos, pega = (T, quantos) => { const a = new T(b.slice(p, p + quantos * T.BYTES_PER_ELEMENT)); p += quantos * T.BYTES_PER_ELEMENT; return a; };
  return { ...f, ...JEITO[nome], pos: pega(Uint16Array, q * 3), nor: pega(Int8Array, q * 2), cor: pega(Uint8Array, q * 3), oclusao: pega(Uint8Array, q), luz: pega(Uint8Array, q), parte: pega(Uint8Array, q), tri: pega(Uint16Array, f.triangulos * 3), sombra: pega(Uint8Array, f.chao * f.chao * 2) };
})().catch(e => { guardados.delete(nome); throw e; })); return guardados.get(nome); };

/* ------------------------------------------------------------- os pintores (rodam na placa de vídeo) */

const COMUM = `precision highp float;
vec3 claro(vec3 c){return pow(c,vec3(2.2));}
vec3 tela(vec3 c){c=c/(1.+c*.32)*1.18;return pow(clamp(c,0.,1.),vec3(1./2.2));}
const vec3 LAMPADA=vec3(1.62,1.34,.94),CEU=vec3(.13,.21,.18),CHAO=vec3(.055,.060,.035),LUAR=vec3(.40,.66,.60);`;
const PELE_V = `attribute vec3 aPos;attribute vec2 aNor;attribute vec3 aCor;attribute vec3 aLuz;attribute float aAcesa;
uniform mat4 uTela;uniform mat4 uLugar;uniform vec3 uDe,uTam;varying vec3 vPos,vNor,vCor,vMundo;varying vec3 vLuz;varying float vAcesa;
void main(){vAcesa=aAcesa;vec3 p=uDe+aPos*uTam;vec3 n=vec3(aNor.x,1.-abs(aNor.x)-abs(aNor.y),aNor.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);
vPos=p;vNor=normalize(n);vCor=aCor;vLuz=aLuz;vec4 m=uLugar*vec4(p,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;
const PELE_F = `${COMUM}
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
const BOLA_V = `attribute vec3 aPos;uniform mat4 uTela;uniform mat4 uLugar;uniform vec4 uBola;uniform vec3 uEsticar;varying vec3 vN,vMundo;
void main(){vec3 p=uBola.xyz+aPos*uBola.w*uEsticar;vN=normalize(aPos/uEsticar);vec4 m=uLugar*vec4(p,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;
const OLHO_F = `${COMUM}
uniform vec3 uOlhar,uDirLuz,uMira,uIris,uIris2;uniform mat4 uLugar;uniform float uApaga;varying vec3 vN,vMundo;
float s1(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){vec3 N=normalize(vN),G=normalize(uMira),U=normalize(vec3(0.,1.,0.)-G*G.y),S=cross(U,G);float a=dot(N,S),b=dot(N,U),c=dot(N,G);float r=length(vec2(a,b));
 float ang=atan(b,a);float fio=s1(floor(ang*14.))*.5+s1(floor(ang*37.))*.5;vec3 iris=mix(claro(uIris),claro(uIris2),smoothstep(.30,.86,r)*.85+.25*fio*smoothstep(.2,.6,r));
 iris+=claro(uIris)*.5*exp(-pow((r-.40-.02*fio)*13.,2.));float pup=pow(abs(a)/.56,1.8)+pow(abs(b)/.31,1.8);vec3 base=mix(vec3(.004,.006,.004),iris,smoothstep(.86,1.02,pup));
 base=mix(base,vec3(.012,.012,.008),smoothstep(.80,.93,r));if(c<0.)base=vec3(.012,.012,.008);
 vec3 n=normalize(mat3(uLugar)*N),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);
 float d=max((dot(n,L)+.35)/1.35,0.);vec3 cor=base*(LAMPADA*d*1.05+CEU*1.5+.16);cor+=vec3(1.,.97,.88)*pow(max(dot(n,H),0.),160.)*1.9;cor+=LUAR*pow(1.-max(dot(n,V),0.),4.)*.35;
 gl_FragColor=vec4(tela(cor*uApaga),1.);}`;
const PAPO_F = `${COMUM}
uniform vec3 uOlhar,uDirLuz,uCor;uniform mat4 uLugar;varying vec3 vN,vMundo;
void main(){vec3 n=normalize(mat3(uLugar)*normalize(vN)),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);float d=max((dot(n,L)+.55)/1.55,0.),b=pow(1.-max(dot(n,V),0.),2.2);
 vec3 c=claro(uCor)*(LAMPADA*d+CEU*1.2+CHAO)+claro(uCor)*b*.45;c+=vec3(1.,.95,.8)*pow(max(dot(n,H),0.),60.)*.7;gl_FragColor=vec4(tela(c),1.);}`;
const PLANO_V = `attribute vec2 aPos;uniform mat4 uTela;uniform mat4 uLugar;uniform vec4 uQuadro;uniform float uAlto;varying vec2 vUv;void main(){vUv=aPos*.5+.5;gl_Position=uTela*uLugar*vec4(uQuadro.x+aPos.x*uQuadro.z,uAlto,uQuadro.y+aPos.y*uQuadro.w,1.);}`;
const PLANO_F = `${COMUM}
uniform sampler2D uFig;uniform float uTipo;varying vec2 vUv;
void main(){vec2 q=vUv*2.-1.;float r=length(q);
 if(uTipo<.5){float a=1.-smoothstep(.28,1.,r);a*=a;vec3 c=vec3(.030,.052,.031)*(.4+1.5*(1.-smoothstep(0.,.85,r)));gl_FragColor=vec4(tela(c)*a*.62,0.);}
 else if(uTipo<1.5){vec4 t=texture2D(uFig,vUv);float b=smoothstep(1.,.86,max(abs(q.x),abs(q.y)));float s=mix(1.,(.30+.70*t.r)*(.25+.75*t.a),b);gl_FragColor=vec4(vec3(s),1.);}
 else if(uTipo<2.5){vec4 t=texture2D(uFig,vUv);gl_FragColor=vec4(t.rgb*t.a,t.a);}
 else {float s=1.-.72*(1.-smoothstep(.55,1.,r));gl_FragColor=vec4(vec3(s),1.);}}`;
const METAL_F = `${COMUM}
uniform vec3 uOlhar,uDirLuz;uniform mat4 uLugar;uniform sampler2D uFig;varying vec3 vN,vMundo;varying vec2 vUv;
void main(){vec3 n=normalize(mat3(uLugar)*vN),L=normalize(mat3(uLugar)*uDirLuz),V=normalize(uOlhar-vMundo),H=normalize(L+V);vec3 b=vN.y>.5?claro(texture2D(uFig,vUv).rgb):vec3(.55,.36,.10);
 float s=pow(max(dot(n,H),0.),22.);gl_FragColor=vec4(tela(b*(LAMPADA*max(dot(n,L),0.)*.75+CEU*1.7)+b*s*2.2+LUAR*pow(1.-max(dot(n,V),0.),4.)*.2),1.);}`;
const METAL_V = `attribute vec3 aPos;attribute vec3 aNor;uniform mat4 uTela;uniform mat4 uLugar;varying vec3 vN,vMundo;varying vec2 vUv;void main(){vN=aNor;vUv=aPos.xz*vec2(.5,.5)+.5;vec4 m=uLugar*vec4(aPos,1.);vMundo=m.xyz;gl_Position=uTela*m;}`;

/* ------------------------------------------------------------- contas de câmera */

const vezes = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; };
const lente = (campo, prop, perto, longe) => { const f = 1 / Math.tan(campo / 2); return new Float32Array([f / prop, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) / (perto - longe), -1, 0, 0, 2 * longe * perto / (perto - longe), 0]); };
const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], um = a => { const n = Math.hypot(...a) || 1; return a.map(x => x / n); }, ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mirar = (de, para) => { const z = um(menos(de, para)), x = um(cruz([0, 1, 0], z)), y = cruz(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -ponto(x, de), -ponto(y, de), -ponto(z, de), 1]); };
const lugar = (x, z, giro, k, y = 0) => { const c = Math.cos(giro) * k, s = Math.sin(giro) * k; return new Float32Array([c, 0, -s, 0, 0, k, 0, 0, s, 0, c, 0, x, y, z, 1]); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), entre = (x, a, b) => Math.min(b, Math.max(a, x));

function esfera(nl = 22, nc = 32) { const p = [], t = []; for (let i = 0; i <= nl; i++) for (let j = 0; j <= nc; j++) { const a = Math.PI * i / nl, b = 2 * Math.PI * j / nc; p.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); } for (let i = 0; i < nl; i++) for (let j = 0; j < nc; j++) { const a = i * (nc + 1) + j, b = a + nc + 1; t.push(a, a + 1, b, b, a + 1, b + 1); } return { p: new Float32Array(p), t: new Uint16Array(t) }; }
function disco(alto, n = 64) { const p = [], m = [], t = []; const poe = (x, y, z, a, b, c) => { p.push(x, y, z); m.push(a, b, c); return p.length / 3 - 1; }, meio = poe(0, alto, 0, 0, 1, 0); for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n, c = Math.cos(a), s = Math.sin(a), k = poe(c, alto, s, 0, 1, 0); poe(c, alto, s, c, 0, s); poe(c, 0, s, c, 0, s); if (i < n) t.push(meio, k + 3, k, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } return { p: new Float32Array(p), m: new Float32Array(m), t: new Uint16Array(t) }; }

// a régua de centímetros, deitada no chão; e a moeda de 1 real, só com o número
function desenhoDaRegua(cm, larga) {      // larga: a largura da fita, em cm
  const c = document.createElement('canvas'), k = Math.min(200, 2040 / cm), fino = cm > 6 ? k / 40 : k / 75, l = larga / 1.25; c.width = Math.round(cm * k); c.height = Math.round(larga * k); const x = c.getContext('2d'); x.fillStyle = '#d9c48f'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#2a1c0a';
  for (let i = 0; i <= cm * 10; i++) { const a = (i % 10 ? i % 5 ? .22 : .34 : cm > 14 && i % 50 ? .36 : .5) * l, f = Math.max(1, fino); if (cm > 14 && i % 10) continue; x.fillRect(i / 10 * k - f, 0, 2 * f, a * k); }
  x.font = `700 ${Math.round(.54 * l * k)}px "Alegreya Sans",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; for (let i = 1; i < cm; i++) if (cm <= 14 || i % 5 === 0) x.fillText(i, i * k, 1.08 * l * k); return c;
}
function desenhoDaMoeda() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#d2a13a'; x.fillRect(0, 0, 256, 256); x.beginPath(); x.arc(128, 128, 88, 0, 7); x.fillStyle = '#c9cfcb'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#8b8f88'; x.stroke(); x.beginPath(); x.arc(128, 128, 122, 0, 7); x.strokeStyle = '#f0cc78'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#565d57'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 122px "Alegreya Sans",sans-serif'; x.fillText('1', 128, 112); x.font = '700 42px "Alegreya Sans",sans-serif'; x.fillText('real', 128, 172); return c; }

/* ------------------------------------------------------------- pôr numa página */

const acesas = new Set(), NOMES = { sapo: 'sapo', ra: 'rã', perereca: 'perereca' };
export const apagar3d = () => { acesas.forEach(c => c.parar()); acesas.clear(); };
// o lugar do modelo numa página. rotulo: o que ele mostra, para quem não enxerga a tela
export const palco = (qual, rotulo, classe = '') => `<div class="palco ${classe}" data-palco="${qual}"><canvas tabindex="0" role="img" aria-label="${rotulo}. Arraste para girar"></canvas><p class="gire" aria-hidden="true">Arraste para girar</p></div>`;
// onde não há WebGL, fica o retrato parado de cada modelo, com a mesma diferença de tamanho
export async function montar3d(caixa, opcoes, vivo = () => true) {
  const tela = caixa.querySelector('canvas'), { itens, escala } = opcoes; let c = null;
  const parado = () => { acesas.delete(c); const l = caixa.querySelector('canvas'); if (!l) return; const k = Math.min(200 / Math.max(...itens.map(i => i.mm)), (caixa.clientWidth - 40) / (itens.reduce((s, i) => s + i.mm * 1.25, 0) + (escala ? 34 : 0))); l.outerHTML = `<div class="fila">${itens.map(i => `<img alt="${NOMES[i.nome]}" src="${aqui(`bichos3d/${i.nome}.webp`)}" style="width:${(i.mm * 1.2 * k).toFixed(0)}px">`).join('')}${escala ? `<span class="moeda-parada" style="width:${(27 * k).toFixed(0)}px"></span>` : ''}</div>`; caixa.classList.add('parado'); };
  try { c = await cena3d(tela, { ...opcoes, aoGirar: () => caixa.classList.add('girou') }); if (!vivo() || !tela.isConnected) { c.parar(); return null; } acesas.add(c); caixa.classList.add('pronto'); tela.addEventListener('apagou', parado, { once: true }); return c; }
  catch (e) { console.warn(e); if (vivo()) parado(); return null; }
}

/* ------------------------------------------------------------- a cena */

// quais pontos são da parte acesa, com a borda alisada para não ficar serrilhada
function mascara(m, parte) {
  let a = Float32Array.from(m.parte, p => p === parte ? 1 : 0); const n = new Float32Array(m.pontos), t = m.tri;
  for (let v = 0; v < 3; v++) { const s = a.slice(); n.fill(1); for (let i = 0; i < t.length; i += 3) for (const [x, y] of [[t[i], t[i + 1]], [t[i + 1], t[i + 2]], [t[i + 2], t[i]]]) { s[x] += a[y]; s[y] += a[x]; n[x]++; n[y]++; } a = s.map((x, i) => x / n[i]); }
  return Uint8Array.from(a, x => Math.round(entre(x * 1.15, 0, 1) * 255));
}

// tela: o canvas. itens: [{ nome, mm, papo }], do mesmo tamanho relativo que têm na natureza. escala: põe a régua e a moeda no chão.
// Sem a escala, vários em fila giram cada um no seu lugar.
// Devolve { acender(parte, vista), parar() }. Lança erro onde não há WebGL.
export async function cena3d(tela, { itens, escala = false, giro = .62, altura = .30, folga = 1.06, aoGirar } = {}) {
  const modelos = await Promise.all(itens.map(i => abrir(i.nome))), g = tela.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!g) throw new Error('sem WebGL');
  const programa = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u, a: n => g.getAttribLocation(p, n) }; };
  const mem = (d, onde = g.ARRAY_BUFFER) => { const b = g.createBuffer(); g.bindBuffer(onde, b); g.bufferData(onde, d, g.STATIC_DRAW); return b; }, liga = (pr, nome, b, n, tipo, norma, passo = 0, de = 0) => { const a = pr.a(nome); if (a < 0) return; g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, n, tipo, norma, passo, de); };
  const figura = (f, tam) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); tam ? g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE_ALPHA, tam, tam, 0, g.LUMINANCE_ALPHA, g.UNSIGNED_BYTE, f) : g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, f); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; };
  const P = { pele: programa(PELE_V, PELE_F), olho: programa(BOLA_V, OLHO_F), papo: programa(BOLA_V, PAPO_F), plano: programa(PLANO_V, PLANO_F), metal: escala && programa(METAL_V, METAL_F) };
  const bola = esfera(), B = { p: mem(bola.p), t: mem(bola.t, g.ELEMENT_ARRAY_BUFFER), n: bola.t.length }, quadro = mem(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const pronto = new Map(); for (const m of new Set(modelos)) { const luz = new Uint8Array(m.pontos * 3); for (let i = 0; i < m.pontos; i++) { luz[i * 3] = m.oclusao[i]; luz[i * 3 + 1] = m.luz[i]; luz[i * 3 + 2] = m.parte[i]; } pronto.set(m, { pos: mem(m.pos), nor: mem(m.nor), cor: mem(m.cor), luz: mem(luz), acesa: mem(new Uint8Array(m.pontos)), tri: mem(m.tri, g.ELEMENT_ARRAY_BUFFER), sombra: figura(m.sombra, m.chao) }); }

  // em fila, da esquerda para a direita, com a moeda por último e a régua na frente de todos. Os miudinhos sobem cada um na sua moeda
  const maior = Math.max(...itens.map(i => i.mm)), moedaR = 13.5, naMoeda = escala && maior <= 14, vao = escala ? naMoeda ? 5 : .03 * maior + 3 : 0, emFila = escala || itens.length > 1, cada = emFila && !escala, larg = i => naMoeda ? moedaR * 2 : i.mm * (emFila ? 1.2 : 1), total = itens.reduce((s, i) => s + larg(i) + vao, 0) + (escala && !naMoeda ? moedaR * 2 : -vao); let x = -total / 2; const volta = emFila ? .35 : 0, alto = 2;
  const cen = itens.map((i, k) => { const c = x + larg(i) / 2; x += larg(i) + vao; const z = escala && !naMoeda ? -i.mm * .02 : 0; return { ...i, m: modelos[k], x: c, get M() { return lugar(c, z, cada ? volta + giro - az : volta, i.mm, naMoeda ? alto : 0); } }; }), moedas = !escala ? [] : naMoeda ? cen.map(i => ({ x: i.x, z: 0 })) : [{ x: x + moedaR, z: 4 }];
  const frente = naMoeda ? moedaR + 3 : Math.max(maior * .60, moedaR + 6), fita = naMoeda ? 9 : Math.max(12.5, total * .062), cm = escala ? Math.max(4, Math.ceil(total / 10 + .4)) : 0, fig = escala && { regua: figura(desenhoDaRegua(cm, fita / 10)), moeda: figura(desenhoDaMoeda()) }, D = escala && disco(alto / moedaR); if (D) { D.bp = mem(D.p); D.bm = mem(D.m); D.bt = mem(D.t, g.ELEMENT_ARRAY_BUFFER); }
  const meio0 = escala ? [0, naMoeda ? 1 : maior * .14, (frente + fita) * (naMoeda ? .30 : .22)] : [0, (emFila ? .16 : .205) * maior, 0], raio0 = emFila ? Math.max(total / 2 + 1, maior * .5) : maior * .60;

  let az = giro, el = altura, alvo = null, vista = { meio: meio0, raio: raio0 }, de = null, t0 = 0, parte = -1, aceso = 0, querAceso = 0, velocidade = 0, dedo = null, vivo = true, naTela = false, pedido = 0, ultimo = 0, ate = 0, antes = 0, nitidez = Math.min(2, devicePixelRatio || 1), lentos = 0, cansou = false; const nasceu = performance.now();
  const campo = .46;
  function moeda(m, olhar, T) { const p = P.metal; g.useProgram(p.p); g.uniformMatrix4fv(p.u.uTela, false, T); g.uniformMatrix4fv(p.u.uLugar, false, lugar(m.x, m.z, 0, moedaR)); g.uniform3fv(p.u.uOlhar, olhar); g.uniform3fv(p.u.uDirLuz, LUZ); g.uniform1i(p.u.uFig, 0); g.bindTexture(g.TEXTURE_2D, fig.moeda); liga(p, 'aPos', D.bp, 3, g.FLOAT, false); liga(p, 'aNor', D.bm, 3, g.FLOAT, false); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, D.bt); g.drawElements(g.TRIANGLES, D.t.length, g.UNSIGNED_SHORT, 0); }
  function pintar(agora) {
    const esc = nitidez, L = Math.round(tela.clientWidth * esc), A = Math.round(tela.clientHeight * esc); if (!L || !A || g.isContextLost()) return; if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; }
    const prop = L / A, ab = Math.min(Math.tan(campo / 2), Math.tan(campo / 2) * prop), lado = cada ? giro : az, justa = Math.max(total / 2 / prop, maior * .44) / Math.tan(campo / 2) * 1.02 + maior * .55, solta = vista.raio * folga / Math.sin(Math.atan(ab)) * (emFila && prop > 1.2 ? 1 / Math.min(prop, 1.35) * 1.02 : 1), dist = cada ? justa : emFila && !naMoeda ? Math.min(justa, solta) : solta, c = Math.cos(el), olhar = [vista.meio[0] + Math.sin(lado) * c * dist, Math.max(vista.meio[1] + Math.sin(el) * dist, 1), vista.meio[2] + Math.cos(lado) * c * dist], T = vezes(lente(campo, prop, dist * .05, dist * 6), mirar(olhar, vista.meio));
    g.viewport(0, 0, L, A); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.BLEND);
    // o chão: a luz da lanterna, a régua e as sombras
    let p = P.plano; g.disable(g.DEPTH_TEST); g.useProgram(p.p); liga(p, 'aPos', quadro, 2, g.FLOAT, false); g.uniformMatrix4fv(p.u.uTela, false, T); g.uniform1i(p.u.uFig, 0); g.uniform1f(p.u.uAlto, 0); const chato = (tipo, M, q, f) => { g.uniform1f(p.u.uTipo, tipo); g.uniformMatrix4fv(p.u.uLugar, false, M); g.uniform4f(p.u.uQuadro, ...q); if (f) g.bindTexture(g.TEXTURE_2D, f); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }, I = lugar(0, 0, 0, 1);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); const R = Math.max(raio0 * 1.32, maior * .80); chato(0, I, [0, frente * .1, R, R]);
    if (escala) chato(2, I, [0, frente + fita / 2, cm * 5, fita / 2], fig.regua);
    g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE); for (const m of moedas) chato(3, I, [m.x + 1.6, m.z - 1.2, moedaR + 2.6, moedaR + 2.6]); if (!naMoeda) for (const i of cen) chato(1, i.M, [0, 0, i.m.meio, i.m.meio], pronto.get(i.m).sombra);
    g.enable(g.DEPTH_TEST); g.blendFunc(g.ONE, g.ZERO); for (const m of moedas) moeda(m, olhar, T);
    if (naMoeda) { g.useProgram(p.p); liga(p, 'aPos', quadro, 2, g.FLOAT, false); g.uniform1f(p.u.uAlto, .004); g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE); g.depthMask(false); for (const i of cen) chato(1, i.M, [0, 0, i.m.meio, i.m.meio], pronto.get(i.m).sombra); g.depthMask(true); g.blendFunc(g.ONE, g.ZERO); }
    for (const i of cen) {
      const m = i.m, b = pronto.get(m), M = i.M; p = P.pele; g.useProgram(p.p); g.uniformMatrix4fv(p.u.uTela, false, T); g.uniformMatrix4fv(p.u.uLugar, false, M); g.uniform3fv(p.u.uDe, m.de); g.uniform3fv(p.u.uTam, m.ate.map((v, k) => v - m.de[k])); g.uniform3fv(p.u.uOlhar, olhar); g.uniform3fv(p.u.uDirLuz, LUZ); g.uniform3fv(p.u.uPele, m.pele); g.uniform4fv(p.u.uBoca, m.boca); g.uniform4fv(p.u.uNarina, m.narina); g.uniform4fv(p.u.uOuvido, m.ouvido); g.uniform1f(p.u.uParte, parte); g.uniform1f(p.u.uAceso, aceso); g.uniform3f(p.u.uAcesa, 1.05, .50, .085);
      liga(p, 'aPos', b.pos, 3, g.UNSIGNED_SHORT, true); liga(p, 'aNor', b.nor, 2, g.BYTE, true); liga(p, 'aCor', b.cor, 3, g.UNSIGNED_BYTE, true); liga(p, 'aLuz', b.luz, 3, g.UNSIGNED_BYTE, true); liga(p, 'aAcesa', b.acesa, 1, g.UNSIGNED_BYTE, true); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, b.tri); g.drawElements(g.TRIANGLES, m.triangulos * 3, g.UNSIGNED_SHORT, 0);
      p = P.olho; g.useProgram(p.p); g.uniformMatrix4fv(p.u.uTela, false, T); g.uniformMatrix4fv(p.u.uLugar, false, M); g.uniform3fv(p.u.uOlhar, olhar); g.uniform3fv(p.u.uDirLuz, LUZ); g.uniform3fv(p.u.uIris, rgb(m.iris[0])); g.uniform3fv(p.u.uIris2, rgb(m.iris[1])); g.uniform3f(p.u.uEsticar, 1, 1, 1); g.uniform1f(p.u.uApaga, parte < 0 || parte === 7 ? 1 : 1 - .5 * aceso); liga(p, 'aPos', B.p, 3, g.FLOAT, false); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, B.t);
      for (const s of [1, -1]) { g.uniform4f(p.u.uBola, s * m.olho.c[0], m.olho.c[1], m.olho.c[2], m.olho.r); g.uniform3f(p.u.uMira, s * m.olho.g[0], m.olho.g[1], m.olho.g[2]); g.drawElements(g.TRIANGLES, B.n, g.UNSIGNED_SHORT, 0); }
      // o papo do macho enche e esvazia, como quando ele canta
      if (i.papo) { const s = (agora - nasceu) / 1000, ar = calmo() || cansou ? .85 : entre(Math.sin(s * 2.1) * 1.5, 0, 1) ** .8, q = m.papo, r = q[3] * (.16 + .84 * ar); p = P.papo; g.useProgram(p.p); g.uniformMatrix4fv(p.u.uTela, false, T); g.uniformMatrix4fv(p.u.uLugar, false, M); g.uniform3fv(p.u.uOlhar, olhar); g.uniform3fv(p.u.uDirLuz, LUZ); g.uniform3fv(p.u.uCor, rgb(m.cor_papo)); g.uniform3f(p.u.uEsticar, 1.05, .92, 1); g.uniform4f(p.u.uBola, q[0], q[1] - .05 * ar, q[2] + .06 * ar, r); liga(p, 'aPos', B.p, 3, g.FLOAT, false); g.drawElements(g.TRIANGLES, B.n, g.UNSIGNED_SHORT, 0); }
    }
  }
  // só gasta bateria quando algo se mexe: o dedo, a câmera indo a outro ponto ou o papo cantando, e por pouco tempo
  function passo(agora) {
    pedido = 0; if (!vivo || !naTela) return; const real = agora - (ultimo || agora), dt = Math.min(50, real); ultimo = agora; let segue = false;
    // num aparelho mais fraco, a rolagem vale mais que o capricho: primeiro o desenho perde nitidez, depois o papo para de se mexer
    lentos = real > 45 ? lentos + 1 : Math.max(0, lentos - 1); if (lentos > 8) { lentos = 0; if (nitidez > 1) nitidez = 1; else cansou = true; }
    if (!dedo && Math.abs(velocidade) > .00002) { az += velocidade * dt; velocidade *= Math.exp(-dt / 320); segue = true; }
    if (alvo) { const k = entre((agora - t0) / 720, 0, 1), s = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, m = (a, b) => a + (b - a) * s; az = m(de.az, alvo.az); el = m(de.el, alvo.el); vista = { meio: de.meio.map((v, i) => m(v, alvo.meio[i])), raio: m(de.raio, alvo.raio) }; if (k >= 1) alvo = null; segue = true; }
    if (Math.abs(aceso - querAceso) > .01) { aceso += (querAceso - aceso) * (1 - Math.exp(-dt / 130)); segue = true; } else { aceso = querAceso; if (!aceso) parte = -1; }
    if (cen.some(i => i.papo) && !calmo() && !cansou && agora < ate) segue = true;
    if (!segue || agora - antes > 14) { antes = agora; pintar(agora); } if (segue) pedir();
  }
  const pedir = () => { if (!pedido && vivo && naTela) pedido = requestAnimationFrame(passo); }, animar = () => { ate = performance.now() + 9000; ultimo = 0; pedir(); };
  tela.style.touchAction = 'pan-y'; tela.style.cursor = 'grab';
  tela.onpointerdown = e => { dedo = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }; velocidade = 0; alvo = null; if (e.pointerType !== 'touch') tela.setPointerCapture(e.pointerId); tela.style.cursor = 'grabbing'; animar(); };
  tela.onpointermove = e => { if (dedo?.id !== e.pointerId) return; const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y, t = performance.now(), k = 2.9 / tela.clientWidth; az -= dx * k; if (e.pointerType !== 'touch') el = entre(el + dy * .006, .04, 1.25); velocidade = -dx * k / Math.max(8, t - dedo.t) * .8; dedo = { ...dedo, x: e.clientX, y: e.clientY, t }; aoGirar?.(); animar(); };
  tela.onpointerup = tela.onpointercancel = e => { if (dedo?.id !== e.pointerId) return; if (performance.now() - dedo.t > 60) velocidade = 0; dedo = null; tela.style.cursor = 'grab'; pedir(); };
  tela.onkeydown = e => { const m = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (!m) return; e.preventDefault(); az += m[0]; el = entre(el + m[1], .04, 1.25); aoGirar?.(); animar(); };
  const vigia = new IntersectionObserver(l => { naTela = l.at(-1).isIntersecting; if (naTela) animar(); }), medida = new ResizeObserver(() => pedir()); vigia.observe(tela); medida.observe(tela);
  const parar = () => { acesas.delete(tudo); if (!vivo) return; vivo = false; cancelAnimationFrame(pedido); vigia.disconnect(); medida.disconnect(); g.getExtension('WEBGL_lose_context')?.loseContext(); };
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); if (vivo) { vivo = false; tela.dispatchEvent(new CustomEvent('apagou', { bubbles: true })); } });
  naTela = true; pintar(performance.now()); naTela = false;
  const tudo = {
    parar, get giro() { return az; },
    // acende uma parte do corpo e leva a câmera até ela: { az, el, meio: [x, y, z] e raio na medida do bicho (focinho ao fim do corpo = 1) }
    acender(qual, v = null) {
      const k = cen[0].mm; if (qual >= 0) { parte = qual; for (const [m, b] of pronto) { g.bindBuffer(g.ARRAY_BUFFER, b.acesa); g.bufferData(g.ARRAY_BUFFER, mascara(m, qual), g.STATIC_DRAW); } } querAceso = qual >= 0 ? 1 : 0; velocidade = 0; let a = v ? v.az : giro; a += Math.round((az - a) / (2 * Math.PI)) * 2 * Math.PI;
      de = { az, el, ...vista }; alvo = v ? { az: a, el: v.el, meio: v.meio.map(q => q * k), raio: v.raio * k } : { az: a, el: altura, meio: meio0, raio: raio0 }; t0 = performance.now(); if (calmo()) { az = alvo.az; el = alvo.el; vista = { meio: alvo.meio, raio: alvo.raio }; alvo = null; aceso = querAceso; } animar();
    },
    retrato: async (L, A, az_ = giro, el_ = altura) => { const a = [az, el, tela.style.cssText]; az = az_; el = el_; tela.style.width = L + 'px'; tela.style.height = A + 'px'; pintar(performance.now()); const u = tela.toDataURL('image/webp', .9); [az, el, tela.style.cssText] = a; return u; },
  };
  return tudo;
}

// A mata da tela inicial: folhas em três distâncias, a bromélia e a perereca escondida nela, só com os olhos acesos.
// Tudo é desenhado aqui, do tamanho da tela, sem imagem nenhuma. Cada espécie do álbum acende mais um par de olhos entre as folhas.
const n1 = v => +v.toFixed(1), P = (x, y) => `${n1(x)} ${n1(y)}`;
const sorteio = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// uma curva que sai de (x, y) na direção a, com o comprimento c, e vai caindo (queda: quantos radianos ela dobra até a ponta)
function haste(x, y, a, c, queda, n = 24) { const l = [[x, y, a]]; for (let i = 1; i <= n; i++) { const g = a + queda * (i / n) ** 1.5; x += Math.cos(g) * c / n; y += Math.sin(g) * c / n; l.push([x, y, g]); } return l; }
// uma fita em volta da curva, com a largura que a função der (t de 0 a 1)
function fita(l, larg) { const a = [], b = []; l.forEach(([x, y, g], i) => { const w = larg(i / (l.length - 1)) / 2; a.push(P(x + Math.sin(g) * w, y - Math.cos(g) * w)); b.unshift(P(x - Math.sin(g) * w, y + Math.cos(g) * w)); }); return `M${a.join('L')}L${b.join('L')}Z`; }

// folha de bromélia: larga na base, arqueada, termina em ponta
const lingua = (x, y, a, c, w, queda) => fita(haste(x, y, a, c, queda), t => w * (t < .12 ? .78 + t * 1.8 : 1) * (1 - t ** 2.6) + .4);
// palmeira: folíolos compridos dos dois lados, que pendem
function palma(x, y, a, c, queda, r, dens = 1) {
  const h = haste(x, y, a, c, queda, 40); let d = fita(h, t => c * .012 * (1.2 - t)); const n = Math.round(26 * dens);
  for (let i = 0; i < n; i++) { const t = .12 + .86 * i / (n - 1), [px, py, g] = h[Math.round(t * 40)], comp = c * .34 * Math.sin(Math.PI * (.16 + t * .74)) * (.88 + r() * .24); for (const lado of [-1, 1]) { const ab = (1.05 - t * .55) * lado, q = haste(px, py, g + ab, comp, .5 * lado * (lado * Math.cos(g) > 0 ? 1 : -.6) , 8); d += fita(q, u => c * .021 * Math.sin(Math.PI * Math.min(1, .12 + u * .88)) + .3); } }
  return d;
}
// samambaia: como a palmeira, mas miúda e que vai afinando até a ponta
function samambaia(x, y, a, c, queda, r) {
  const h = haste(x, y, a, c, queda, 44); let d = fita(h, t => c * .011 * (1.1 - t));
  for (let i = 3; i < 44; i++) { const t = i / 44, [px, py, g] = h[i], comp = c * .2 * (1 - t) ** .75 * Math.min(1, t * 5) * (.92 + r() * .16); for (const lado of [-1, 1]) d += fita(haste(px, py, g + lado * 1.22, comp, -lado * .35, 6), u => c * .019 * (1 - u * .85)); }
  return d;
}
// embaúba: a folha em estrela das matas do Brasil
function embauba(x, y, raio, giro, r) {
  let d = ''; const n = 9; for (let i = 0; i < n; i++) { const a = giro + (i - (n - 1) / 2) * .62, c = raio * (1 - Math.abs(i - (n - 1) / 2) * .075) * (.94 + r() * .1); d += fita(haste(x, y, a, c, (r() - .5) * .25, 14), t => raio * .27 * Math.sin(Math.PI * Math.min(1, .1 + t * .72)) ** .9 * (t > .86 ? (1 - t) / .14 * .9 + .1 : 1)); } return d;
}
// folha larga (helicônia), com alguns rasgos de vento
function larga(x, y, a, c, w, queda, r) {
  const h = haste(x, y, a, c, queda, 40), lado = s => { const p = []; h.forEach(([px, py, g], i) => { const t = i / 40; let q = w / 2 * Math.sin(Math.PI * Math.min(1, .03 + t * .97)) ** .62; p.push([px + s * Math.sin(g) * q, py - s * Math.cos(g) * q]); if (i > 6 && i < 36 && r() < .13) { const f = .25 + r() * .3; p.push([px + s * Math.sin(g) * q * f, py - s * Math.cos(g) * q * f]); } }); return p; };
  return `M${[...lado(1), ...lado(-1).reverse()].map(([a, b]) => P(a, b)).join('L')}Z`;
}
const cipo = (x0, y0, x1, y1, barriga) => `M${P(x0, y0)}Q${P((x0 + x1) / 2, Math.max(y0, y1) + barriga)} ${P(x1, y1)}`;

const raios = (r, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r() * .12, de = 13.5 + r() * 5, ate = 26 + r() * 4, m = (de + ate) / 2, z = (r() - .5) * .22; d += `M${P(Math.cos(a) * de * 1.25, Math.sin(a) * de * .8)}Q${P(Math.cos(a + z) * m, Math.sin(a + z) * m)} ${P(Math.cos(a) * ate, Math.sin(a) * ate)}`; } return d; };
const olhoGrande = (x, r) => `<g transform="translate(${x} 0)"><circle r="60" fill="url(#m-halo)"/><circle r="35" fill="#040a07"/><g class="olho"><circle r="31" fill="url(#m-iris)"/><path d="${raios(r, 54)}" stroke="#3d1f06" stroke-width=".9" opacity=".62" fill="none"/><circle r="31" fill="none" stroke="#1c0e03" stroke-width="3"/><g class="pupila"><path d="M-19 0C-12.5-9 12.5-9 19 0 12.5 9-12.5 9-19 0Z" fill="#020403" stroke="#ffeeb8" stroke-opacity=".7" stroke-width="1.3"/></g><ellipse cx="-10.5" cy="-12.5" rx="5.5" ry="3.4" fill="#fffbe9" opacity=".9" transform="rotate(-30 -10.5 -12.5)"/></g><g clip-path="url(#m-orbita)"><circle class="tampa" cy="-76" r="38" fill="#0f2a1b"/></g><path d="M-39 4C-39-24-22-41 0-41S39-24 39 4C31-14 17-25 0-25S-31-14-39 4Z" fill="url(#m-pele-olho)"/></g>`;

// a perereca, de frente, no escuro: o corpo quase não aparece, os olhos sim. O papo enche e acende com o som (--ar, de 0 a 1)
export function perereca() {
  const r = sorteio(5);
  return `<svg class="bicho" viewBox="-150 -100 300 330" aria-hidden="true"><defs>
    <radialGradient id="m-iris" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".45" stop-color="#f3bf55"/><stop offset=".8" stop-color="#cf8429"/><stop offset="1" stop-color="#7c4110"/></radialGradient>
    <clipPath id="m-orbita"><circle r="35.5"/></clipPath><radialGradient id="m-halo"><stop offset=".45" stop-color="#f0b94e" stop-opacity=".26"/><stop offset="1" stop-color="#f0b94e" stop-opacity="0"/></radialGradient>
    <radialGradient id="m-papo" cx=".5" cy=".34" r=".68"><stop offset="0" stop-color="#ffeebd"/><stop offset=".34" stop-color="#f3bf55"/><stop offset=".72" stop-color="#b56f22"/><stop offset="1" stop-color="#4b290a"/></radialGradient>
    <radialGradient id="m-luz"><stop offset="0" stop-color="#f3bf55" stop-opacity=".5"/><stop offset="1" stop-color="#f3bf55" stop-opacity="0"/></radialGradient>
    <linearGradient id="m-pele" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123120"/><stop offset=".5" stop-color="#0b2015"/><stop offset="1" stop-color="#050d08"/></linearGradient>
    <linearGradient id="m-pele-olho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b4430"/><stop offset="1" stop-color="#0c2316"/></linearGradient>
    <linearGradient id="m-luar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c7a59"/><stop offset=".45" stop-color="#3c7a59" stop-opacity="0"/></linearGradient></defs>
    <g class="papo"><circle cx="0" cy="92" r="120" fill="url(#m-luz)"/><path d="M-58 58C-70 100-42 140 0 140S70 100 58 58C34 48-34 48-58 58Z" fill="url(#m-papo)"/><path d="M-30 74C-42 98-32 120-14 132M24 74C37 96 30 118 16 132M-2 74C1 96 3 116 0 136" fill="none" stroke="#7a4410" stroke-width="1.2" opacity=".5"/><path d="M-45 80C-49 97-44 111-34 121" fill="none" stroke="#fff6d8" stroke-width="3" stroke-linecap="round" opacity=".5"/></g>
    <path d="M-112 20C-112-8-101-30-85-48-75-68-51-68-40-50-26-44-12-42 0-42S26-44 40-50C51-68 75-68 85-48 101-30 112-8 112 20 108 56 62 78 0 78S-108 56-112 20Z" fill="url(#m-pele)" stroke="url(#m-luar)" stroke-width="1.5"/>
    <path d="M-98 27C-68 41-34 46 0 46S68 41 98 27" fill="none" stroke="#040a07" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><path d="M-9 5l-2.5 2M9 5l2.5 2" stroke="#040a07" stroke-width="3" stroke-linecap="round"/>
    <g transform="translate(0 -26)">${olhoGrande(-62, r)}${olhoGrande(62, r)}</g></svg>`;
}

// onde cabem os olhos dos outros bichos, em partes da tela, do que se vê melhor ao que se vê menos: [x, y, tamanho]
const ESCONDERIJOS = [[.13, .44, 1], [.85, .36, .9], [.3, .33, .66], [.9, .6, 1.1], [.07, .66, 1.15], [.66, .3, .6], [.45, .42, .56], [.76, .47, .74], [.21, .56, .8], [.94, .23, .62], [.06, .24, .66], [.57, .37, .5]];
const outros = (quantos, L, A, u) => ESCONDERIJOS.slice(0, quantos).map(([x, y, t], i) => `<span class="outro" style="left:${n1(x * L)}px;top:${n1(y * A)}px;width:${n1(40 * t * u)}px;--pisca:${n1(5 + i * 1.7 % 6)}s;--espera:${n1(-i * 2.3)}s">${OLHINHOS[i % OLHINHOS.length]}</span>`).join('');
const OLHINHOS = [['#d9a441', 9, 3.5], ['#c9703a', 8.5, 3], ['#b9c08a', 8, 3.2], ['#e0b765', 9.5, 4], ['#a8b46a', 8.5, 2.8]].map(([cor, rx, ry]) => `<svg viewBox="-40 -14 80 28" aria-hidden="true">${[-24, 24].map(x => `<circle cx="${x}" r="12.5" fill="${cor}"/><ellipse cx="${x}" rx="${rx}" ry="${ry}" fill="#050c08"/><circle cx="${x - 4.5}" cy="-5" r="1.9" fill="#fffbe9"/>`).join('')}</svg>`);

// monta a cena dentro de el. O botão (a perereca) fica entre as folhas de trás e as da frente. colecao: quantas espécies há no álbum
export function plantar(el, toca, colecao = 0, semente = 4) {
  const L = el.clientWidth, A = el.clientHeight; if (!L || !A) return; const r = sorteio(semente), u = Math.min(L / 390, A / 700, 1.7), cx = L / 2, base = A - 20 * u, largo = L > A * .9, g = Math.PI / 180;
  const svg = (classe, dentro) => `<svg class="${classe}" viewBox="0 0 ${L} ${A}" width="${L}" height="${A}" aria-hidden="true">${dentro}</svg>`, p = (d, cor) => `<path d="${d}" fill="${cor}"/>`;
  // longe: troncos na névoa, cipós e as palmeiras lá em cima
  let longe = ''; const nt = Math.max(4, Math.round(L / 115)); for (let i = 0; i < nt; i++) { const x = (i + .15 + r() * .7) / nt * L, w = (6 + r() * 17) * u, z = (r() - .5) * 26 * u; longe += `<path d="M${P(x - w / 2, -9)}Q${P(x - w / 2 + z, A * .5)} ${P(x - w * .7, A + 9)}L${P(x + w * .7, A + 9)}Q${P(x + w / 2 + z, A * .5)} ${P(x + w / 2, -9)}Z" fill="#0f2819" opacity="${n1(.5 + r() * .5)}"/>`; }
  for (let i = 0; i < nt; i++) { const x = r() * L; longe += `<path d="${cipo(x, -20, x + (r() - .5) * 260 * u, -20, (220 + r() * 420) * u)}" fill="none" stroke="#0f2819" stroke-width="${n1((1 + r() * 1.5) * u)}"/>`; }
  const topo = largo ? [[.06, .32, 330], [.24, .5, 260], [.45, .72, 210], [.63, .4, 230], [.8, .62, 300], [.97, .74, 340]] : [[-.06, .3, 300], [.42, .66, 190], [1.05, .71, 330]];
  for (const [f, a, c] of topo) longe += p(palma(f * L, -30 * u, Math.PI * a, c * u, a < .5 ? .7 : -.7, r), '#11301f');
  // no meio: as folhas que entram pelos lados, cada lado do seu jeito
  const esq = p(palma(-34 * u, A * .3, .1, 250 * u, .95, r), '#0d2618') + p(samambaia(-20 * u, A * .74, -.75, 235 * u, 1.5, r), '#0c2316') + p(larga(-30 * u, A * .9, -.95, 270 * u, 84 * u, 1.1, r), '#0a1d12');
  const dir = p(embauba(L + 6 * u, A * .4, 96 * u, Math.PI * .92, r), '#0d2618') + p(samambaia(L + 20 * u, A * .62, Math.PI + .5, 250 * u, -1.35, r), '#0c2316') + p(palma(L + 34 * u, A * .84, Math.PI + .72, 250 * u, -1.1, r), '#0a1d12');
  // perto: a bromélia, de onde ela espia, e as samambaias escuras do chão
  const bro = (l, cor, w) => l.map(([a, c, q]) => p(lingua(cx + Math.cos(a * g) * 16 * u, base + 26 * u, a * g, c * u, w * u, q), cor)).join('');
  const atras = bro([[-157, 290, -.55], [-24, 300, .5], [-138, 330, -.42], [-43, 318, .5], [-120, 352, -.26], [-61, 344, .3]], '#0f2a1b', 50) + bro([[-104, 230, -.2], [-77, 236, .2]], '#0a1f14', 74), frente = bro([[-168, 268, -.6], [-11, 262, .62], [-146, 268, -.7], [-35, 256, .74], [-122, 214, -.7], [-57, 222, .62], [-101, 166, -.35], [-80, 172, .3]], '#071710', 60);
  let chao = ''; for (const [f, a, c, q] of [[-.09, -62, 250, 1.25], [.1, -84, 170, 1.3], [1.08, -120, 260, -1.2], [.9, -98, 180, -1.3]]) chao += p(samambaia(f * L, A + 20 * u, a * g, c * u, q, r), '#040b07');
  const tras = document.createElement('div'), diante = document.createElement('div'); tras.className = 'fundo-da-mata'; diante.className = 'frente-da-mata';
  tras.innerHTML = svg('longe', longe) + svg('esq', esq) + svg('dir', dir) + outros(colecao, L, A, u) + svg('atras', atras); diante.innerHTML = svg('frente', frente) + svg('chao', chao);
  el.querySelectorAll('.fundo-da-mata,.frente-da-mata').forEach(x => x.remove()); el.prepend(tras); el.append(diante); toca.style.setProperty('--u', u.toFixed(3));
}

// a perereca olha em volta, devagar, e às vezes pisca. No computador, acompanha o mouse
export function acordar(toca, parada) {
  const quieta = matchMedia('(prefers-reduced-motion: reduce)'), olhar = (x, y) => { toca.style.setProperty('--ox', x.toFixed(1)); toca.style.setProperty('--oy', y.toFixed(1)); }; let ultimo = 0;
  const ciclo = () => { if (!quieta.matches && !parada() && !document.hidden) { if (Math.random() < .55) { toca.classList.add('pisca'); setTimeout(() => toca.classList.remove('pisca'), 190); } else if (Date.now() - ultimo > 4000) olhar((Math.random() - .5) * 9, (Math.random() - .5) * 5); } setTimeout(ciclo, 1900 + Math.random() * 3600); }; setTimeout(ciclo, 2500);
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { if (quieta.matches || parada()) return; ultimo = Date.now(); const q = toca.getBoundingClientRect(), x = e.clientX - q.left - q.width / 2, y = e.clientY - q.top - q.height * .3, d = Math.hypot(x, y) || 1, f = Math.min(1, d / 260); olhar(x / d * 5.5 * f, y / d * 3.5 * f); }, { passive: true });
}

// Desenha onde a espécie vive: países, área provável, registros de campo e você.
import { abrirContornos, dados } from './catalogo.js';

const COR = { mar: '#0a1a12', terra: '#143022', beira: '#0a1a12', pais: '#2f6a4b', levada: '#6e5526', area: 'rgba(174,211,126,.72)', campo: '#e9ecdb', voce: '#7cc7ff', meu: '#e3ae4c' };

// As células de um grau onde o modelo de lugar espera a espécie, guardadas em trechos: "onde começa.quantas"
async function celulas(sci) {
  const a = await dados('areas'), texto = a.especies[sci]; if (!texto) return [];
  const s = []; let pos = 0;
  for (const z of texto.split(' ')) { const [ini, n] = z.split('.'); pos += parseInt(ini, 36); const q = n ? parseInt(n, 36) : 1; for (let k = 0; k < q; k++) { const c = pos + k; s.push([c % a.colunas - 179.5, Math.floor(c / a.colunas) + a.sul]); } pos += q - 1; }
  return s;
}

// Que pedaço do mundo mostrar. Espécies dos dois lados do mapa ficam com o mundo inteiro.
function enquadrar(pontos, proporcao, voce) {
  if (!pontos.length) return { oeste: -180, leste: 180, norte: 78, sul: -58 };
  const xs = pontos.map(p => p[0]).sort((a, b) => a - b), ys = pontos.map(p => p[1]).sort((a, b) => a - b), q = (l, f) => l[Math.round((l.length - 1) * f)];
  let [o, l, s, n] = [q(xs, .004), q(xs, .996), q(ys, .004), q(ys, .996)];
  if (voce && voce.lon > o - 14 && voce.lon < l + 14 && voce.lat > s - 12 && voce.lat < n + 12) { o = Math.min(o, voce.lon); l = Math.max(l, voce.lon); s = Math.min(s, voce.lat); n = Math.max(n, voce.lat); }
  const folga = Math.max(3, (l - o) * .1, (n - s) * .1); o -= folga; l += folga; s -= folga; n += folga;
  let L = l - o, A = n - s; const cx = (o + l) / 2, cy = (s + n) / 2; if (L / A > proporcao) A = L / proporcao; else L = A * proporcao;
  if (L > 340) return { oeste: -180, leste: 180, norte: 78, sul: -58 };
  return { oeste: cx - L / 2, leste: cx + L / 2, norte: cy + A / 2, sul: cy - A / 2 };
}

export async function desenharMapa(tela, { sci, paises = [], levada = [], ufs = [], gbif, lugar, meus = [], mundo = false, online = true, aoPintar }) {      // meus: onde a pessoa já encontrou a espécie, [lat, lon]
  const vez = tela.vez = (tela.vez || 0) + 1, atual = () => tela.dataset.sci === sci && tela.vez === vez;
  const [{ paises: P, estados: E }, cel, reg] = await Promise.all([abrirContornos(), celulas(sci), dados('registros')]);
  const campo = (reg.especies[sci] || []).map(i => [reg.lugares[i][1], reg.lugares[i][0]]);
  let pontos = [...cel, ...campo]; if (!cel.length) for (const c of paises.length ? paises : levada) for (const a of (c === 'BR' && ufs.length ? ufs.flatMap(u => E.get(u) || []) : P.get(c) || [])) if (a.p.length > 20 || (P.get(c) || []).length < 4) pontos.push([a.caixa[0], a.caixa[1]], [a.caixa[2], a.caixa[3]]);
  pontos = [...pontos, ...meus.flatMap(([lat, lon]) => Array(Math.max(1, Math.round(pontos.length * .02))).fill([lon, lat]))];
  if (!atual()) return null;                                        // a pessoa já abriu outra espécie, ou trocou entre o mundo e o pedaço

  const esc = Math.min(3, devicePixelRatio || 1), L = tela.clientWidth, A = tela.clientHeight; if (!L) return null;
  tela.width = Math.round(L * esc); tela.height = Math.round(A * esc);
  const v = mundo ? enquadrar([], L / A) : enquadrar(pontos, L / A, lugar), k = L / (v.leste - v.oeste), ky = mundo || v.leste - v.oeste >= 360 ? Math.min(k, A / (v.norte - v.sul)) : k;
  const fundo = Object.assign(document.createElement('canvas'), { width: tela.width, height: tela.height }), f = fundo.getContext('2d'), c = tela.getContext('2d'); f.setTransform(esc, 0, 0, esc, 0, 0); f.lineJoin = 'round';
  const alto = (A - (v.norte - v.sul) * ky) / 2, X = lon => (lon - v.oeste) * k, Y = lat => alto + (v.norte - lat) * ky;
  const passar = (lista, preencher, linha, grossura) => {
    f.beginPath();
    for (const { p, caixa } of lista) { if (caixa[2] < v.oeste || caixa[0] > v.leste || caixa[3] < v.sul || caixa[1] > v.norte) continue; for (let i = 0; i < p.length; i += 2) i ? f.lineTo(X(p[i]), Y(p[i + 1])) : f.moveTo(X(p[i]), Y(p[i + 1])); f.closePath(); }
    if (preencher) { f.fillStyle = preencher; f.fill(); } if (linha) { f.strokeStyle = linha; f.lineWidth = grossura; f.stroke(); }
  };
  // os contornos são o que mais custa: ficam prontos uma vez, e cada pedaço dos registros que chega só é colado por cima
  f.fillStyle = COR.mar; f.fillRect(0, 0, L, A);
  passar([...P.values()].flat(), COR.terra);
  passar(levada.flatMap(x => P.get(x) || []), COR.levada);
  passar(paises.filter(x => !(x === 'BR' && ufs.length)).flatMap(x => P.get(x) || []), COR.pais);
  if (ufs.length) passar(ufs.flatMap(u => E.get(u) || []), COR.pais);
  f.fillStyle = COR.area; f.beginPath(); for (const [lon, lat] of cel) f.rect(X(lon - .5), Y(lat + .5), k + .3, ky + .3); f.fill();
  if (k > 4) passar([...E.values()].flat(), null, 'rgba(10,26,18,.6)', .6);
  passar([...P.values()].flat(), null, COR.beira, k > 4 ? 1.1 : .6);
  const ladrilhos = []; let marcado = 0;
  const pintar = () => {
    marcado = 0; if (!atual()) return; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(fundo, 0, 0); c.setTransform(esc, 0, 0, esc, 0, 0);
    for (const q of ladrilhos) if (q.img.complete && q.img.naturalWidth) c.drawImage(q.img, X(q.o), Y(q.n), q.t * k, q.t * ky);
    c.fillStyle = COR.campo; for (const [lon, lat] of campo) { c.beginPath(); c.arc(X(lon), Y(lat), 1.7, 0, 7); c.fill(); }
    for (const [lat, lon] of meus) { c.beginPath(); c.arc(X(lon), Y(lat), 6.5, 0, 7); c.fillStyle = COR.meu; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#1d1206'; c.stroke(); }
    if (lugar) { const x = X(lugar.lon), y = Y(lugar.lat); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = COR.voce; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff8e0'; c.stroke(); }
  };
  pintar();

  // Registros de verdade do GBIF, quando há internet: mapas prontos em ladrilhos, colados por cima
  let comGbif = false;
  if (gbif && online && navigator.onLine !== false) {
    const z = Math.max(0, Math.min(6, Math.round(Math.log2(180 / (v.leste - v.oeste) * L / 420)))), t = 180 / 2 ** z;
    for (let x = Math.max(0, Math.floor((v.oeste + 180) / t)); x <= Math.min(2 ** (z + 1) - 1, Math.floor((v.leste + 180) / t)); x++) for (let y = Math.max(0, Math.floor((90 - v.norte) / t)); y <= Math.min(2 ** z - 1, Math.floor((90 - v.sul) / t)); y++) {
      const img = new Image(), q = { img, o: x * t - 180, n: 90 - y * t, t };
      img.onload = () => { if (!atual()) return; if (!comGbif) { comGbif = true; aoPintar?.(); } marcado ||= requestAnimationFrame(pintar); }; img.onerror = () => {};
      img.src = `https://api.gbif.org/v2/map/occurrence/density/${z}/${x}/${y}@2x.png?srs=EPSG:4326&taxonKey=${+gbif}&bin=hex&hexPerTile=57&style=orange.poly`; ladrilhos.push(q);
    }
  }
  return { area: cel.length > 0, campo: campo.length, vejoVoce: !!lugar && lugar.lon > v.oeste && lugar.lon < v.leste && lugar.lat > v.sul && lugar.lat < v.norte };
}

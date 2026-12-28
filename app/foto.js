// A identificação por foto: escolher ou tirar a foto, enquadrar o bicho e olhar. A foto não sai do aparelho.
import { dados, situacoesEm } from './catalogo.js';
import { corteDoAnuro, abrirRegua, chancesDaFoto, dizer, pesoDoLugar, reguaDaFoto } from './juntar.js';
import { nomeDoPonto, semanaDoAno } from './lugar.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), entre = (x, a, b) => Math.min(b, Math.max(a, x));
const paraJpeg = (tela, q = .88) => new Promise((ok, erro) => tela.toBlob(b => b ? ok(b) : erro(new Error('foto')), 'image/jpeg', q));

/* ----------------------------------------------- quando e onde foi tirada */

// Lê a data e o lugar que a câmera escreveu dentro do JPEG (EXIF). Muitos celulares tiram o lugar antes de entregar a foto
export async function lerExif(arquivo) {
  const s = { quando: null, lugar: null }; try {
    const v = new DataView(await arquivo.slice(0, 262144).arrayBuffer()); if (v.getUint16(0) !== 0xFFD8) return s;
    let p = 2; while (p + 10 < v.byteLength && !(v.getUint16(p) === 0xFFE1 && v.getUint32(p + 4) === 0x45786966)) { if (v.getUint8(p) !== 0xFF) return s; p += 2 + v.getUint16(p + 2); }
    const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
    const pasta = o => { const m = new Map(); for (let i = 0, n = u16(o); i < n; i++) { const e = o + 2 + i * 12; m.set(u16(e), { n: u32(e + 4), onde: e + 8 }); } return m; };
    const raiz = pasta(u32(4)), exif = raiz.has(0x8769) && pasta(u32(raiz.get(0x8769).onde)), gps = raiz.has(0x8825) && pasta(u32(raiz.get(0x8825).onde)), d = exif && (exif.get(0x9003) || exif.get(0x9004));
    if (d) { const o = u32(d.onde), x = Array.from({ length: 19 }, (_, i) => String.fromCharCode(v.getUint8(t + o + i))).join(''), m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(x); if (m && +m[1] > 1990) s.quando = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime(); }
    if (gps && gps.has(2) && gps.has(4)) { const grau = k => { const o = u32(gps.get(k).onde), r = i => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1); return r(0) + r(1) / 60 + r(2) / 3600; }, letra = k => gps.has(k) ? String.fromCharCode(v.getUint8(t + gps.get(k).onde)) : ''; const lat = grau(2) * (letra(1) === 'S' ? -1 : 1), lon = grau(4) * (letra(3) === 'W' ? -1 : 1); if ((lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) s.lugar = { lat: +lat.toFixed(2), lon: +lon.toFixed(2) }; }
  } catch {} return s;
}

/* ------------------------------------------------------------- o modelo */

let olho, info, abrindo; const esperando = new Map(); let pedido = 0;
const pedir = (tarefa, dados, levar = []) => new Promise((ok, erro) => { esperando.set(++pedido, { ok, erro }); olho.postMessage({ id: pedido, tarefa, dados }, levar); });
export function abrirOlho(avisar) {
  if (!abrindo) abrindo = (async () => {
    info = await fetch(new URL('modelo/olho.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('modelo das fotos'); return r.json(); }); await abrirRegua();
    olho = new Worker(new URL('olho.js', import.meta.url), { type: 'module' });
    olho.onmessage = ({ data: m }) => { if (m.tipo === 'progresso') return abrirOlho.avisar?.(m.parte); const p = esperando.get(m.id); esperando.delete(m.id); m.tipo === 'feito' ? p.ok(m.valor) : p.erro(new Error(m.erro)); };
    olho.onerror = () => { for (const { erro } of esperando.values()) erro(new Error('o navegador não abriu o modelo das fotos')); esperando.clear(); };
    await pedir('carregar', { info });
  })().catch(e => { abrindo = null; throw e; });
  abrirOlho.avisar = avisar; return abrindo;
}

// as espécies que o olho conhece
let lista; export const asDaFoto = () => lista ??= fetch(new URL('modelo/olho.json', import.meta.url)).then(r => r.json()).then(i => new Set(i.sci)).catch(() => { lista = null; return new Set(); });
export const conhecePelaFoto = async sci => (await asDaFoto()).has(sci);

// deixa o modelo guardado no aparelho, para identificar fotos sem internet (o sw.js guarda o que passa por ele)
export async function guardarOlho() { const i = await (await fetch(new URL('modelo/olho.json', import.meta.url))).json(); await (await fetch(new URL('modelo/olho.onnx?v=' + i.versao, import.meta.url))).arrayBuffer(); }

// tela: um quadrado com o bicho. Devolve o que dá para guardar: as espécies mais parecidas, sem contar o lugar, e o que mais a foto pode ser
async function olhar(tela) {
  // olha o quadro inteiro e depois só o meio dele, de perto: nas fotos de teste, acertou mais do que olhar uma vez só. Vista negativa: a mesma, espelhada
  const L = info.lado, vistas = (info.vistas || [1]).map(z => {
    const m = Math.max(1, Math.round(tela.width * Math.abs(z))), meio = new OffscreenCanvas(m, m), c = new OffscreenCanvas(L, L), x = c.getContext('2d', { willReadFrequently: true }), f = (tela.width - m) / 2;
    meio.getContext('2d').drawImage(tela, -f, -f); x.imageSmoothingQuality = 'high'; if (z < 0) { x.translate(L, 0); x.scale(-1, 1); } x.drawImage(reduzir(meio, L), 0, 0, L, L); return x.getImageData(0, 0, L, L).data;
  });
  const { p, outros } = await pedir('olhar', { vistas }), ordem = [...p.keys()].sort((a, b) => p[b] - p[a]);
  return { versao: info.versao, anuro: p.reduce((s, v) => s + v, 0), outros: Object.fromEntries(info.outros.map((n, i) => [n, +outros[i].toFixed(4)]).filter(([, v]) => v > .01)), especies: ordem.filter((i, k) => k < 60 && p[i] > 2e-5).map(i => [info.sci[i], +p[i].toPrecision(3)]) };
}
// Do mapa de 7 x 7 ao quadrado que enquadra o bicho. foto: onde a foto fica dentro do quadrado que o modelo viu ({ x, y, l, a }, de 0 a 1).
// Devolve { x, y, lado }: o centro e o lado, na mesma medida. treino/olho/prova.py faz a mesma conta
export function quadradoDoMapa(mapa, foto, N = 56) {
  const n = Math.round(Math.sqrt(mapa.length)), v = new Float64Array(N * N), menor = Math.min(foto.l, foto.a), centro = { x: foto.x + foto.l / 2, y: foto.y + foto.a / 2, lado: menor }; let max = 0;
  const em = i => { const u = entre((i + .5) * n / N - .5, 0, n - 1), a = Math.min(n - 2, Math.floor(u)); return [a, u - a]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = (j + .5) / N, cy = (i + .5) / N; if (cx < foto.x || cx > foto.x + foto.l || cy < foto.y || cy > foto.y + foto.a) continue; const [a, p] = em(i), [b, q] = em(j);
    v[i * N + j] = (mapa[a * n + b] * (1 - q) + mapa[a * n + b + 1] * q) * (1 - p) + (mapa[(a + 1) * n + b] * (1 - q) + mapa[(a + 1) * n + b + 1] * q) * p; max = Math.max(max, v[i * N + j]);
  }
  if (!(max > 0)) return centro; for (let k = 0; k < v.length; k++) v[k] = Math.max(0, v[k] - .35 * max);
  // a maior mancha
  let melhor = null, forca = 0; const visto = new Uint8Array(N * N);
  for (let k = 0; k < v.length; k++) if (v[k] > 0 && !visto[k]) { const pilha = [k], mancha = []; visto[k] = 1; let s = 0; while (pilha.length) { const c = pilha.pop(), i = Math.floor(c / N), j = c % N; mancha.push(c); s += v[c]; for (let a = Math.max(0, i - 1); a <= Math.min(N - 1, i + 1); a++) for (let b = Math.max(0, j - 1); b <= Math.min(N - 1, j + 1); b++) { const d = a * N + b; if (v[d] > 0 && !visto[d]) { visto[d] = 1; pilha.push(d); } } } if (s > forca) { forca = s; melhor = mancha; } }
  const cols = new Float64Array(N), lins = new Float64Array(N); for (const c of melhor) { lins[Math.floor(c / N)] += v[c]; cols[c % N] += v[c]; }
  const borda = (l, u) => { let s = 0; for (let i = 0; i < N; i++) { if (s + l[i] >= u * forca) return (i + (u * forca - s) / l[i]) / N; s += l[i]; } return 1; };
  const x0 = borda(cols, .04), x1 = borda(cols, .96), y0 = borda(lins, .04), y1 = borda(lins, .96), lado = entre(1.9 * Math.max(x1 - x0, y1 - y0), .3 * menor, menor), m = lado / 2;
  return { x: entre((x0 + x1) / 2, foto.x + m, foto.x + foto.l - m), y: entre((y0 + y1) / 2, foto.y + m, foto.y + foto.a - m), lado };
}
// Procura o bicho na foto inteira. Devolve o quadro { x, y, z } em pontos da foto, como o enquadrar usa
export async function acharBicho(bmp, avisar) {
  await abrirOlho(avisar); const L = info.lado, k = L / Math.max(bmp.width, bmp.height), l = Math.round(bmp.width * k), a = Math.round(bmp.height * k), x0 = (L - l) >> 1, y0 = (L - a) >> 1, c = new OffscreenCanvas(L, L), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = `rgb(${info.media.map(Math.round)})`; x.fillRect(0, 0, L, L); x.imageSmoothingQuality = 'high'; x.drawImage(reduzir(bmp, L), x0, y0, l, a);
  const q = quadradoDoMapa(await pedir('achar', { pixels: x.getImageData(0, 0, L, L).data }), { x: x0 / L, y: y0 / L, l: l / L, a: a / L });
  return { x: (q.x * L - x0) / l * bmp.width, y: (q.y * L - y0) / a * bmp.height, z: Math.min(l, a) / (q.lado * L) };
}
// o quadro com o bicho: o que o app achou, se cair dentro do que a pessoa mirou; senão, o dela
export async function melhorQuadro(bmp, mira, avisar) {
  const r = await acharBicho(bmp, avisar), m = mira && Math.min(bmp.width, bmp.height) / mira.z / 2; return !mira || (Math.abs(r.x - mira.x) <= m && Math.abs(r.y - mira.y) <= m) ? r : mira;
}
// diminuir pela metade várias vezes deixa a imagem limpa, sem serrilhado
function reduzir(t, L) { let a = t; while (a.width >= L * 2) { const n = new OffscreenCanvas(a.width >> 1, a.height >> 1), x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, n.width, n.height); a = n; } return a; }

/* ---------------------------------------------------- do olhar às chances */

// O que já se sabe do lugar e da época, para cada espécie que o olho conhece
export async function pesosDoLugar(app, lista, lugar, quando) {
  if (!lugar) return { peso: () => 1, situacao: () => null }; const E = app.especies(), I = app.indice(), { especies: mundo } = await dados('mundo'), linhas = new Map(mundo.map(m => [m[0], m]));
  const l = lista.map(sci => I.has(sci) ? E[I.get(sci)] : { sci, pa: linhas.get(sci)?.[3], intro: linhas.get(sci)?.[4], semCanto: true }), c = await app.chances({ lat: lugar.lat, lon: lugar.lon, semana: semanaDoAno(new Date(quando)) });
  const cc = l.map(e => I.has(e.sci) ? c?.[I.get(e.sci)] ?? null : null), s = await situacoesEm(l, lugar, cc), por = new Map(lista.map((sci, k) => [sci, { s: s[k], c: cc[k] }]));
  // sem mapa da espécie, viver no país já é alguma coisa: não é o mesmo que o mapa dizer que ela não vive aqui
  return { peso: sci => { const q = por.get(sci); return q ? pesoDoLugar(q.s === 'longe' && q.c === null ? 'semMapa' : q.s, q.c) : 1; }, situacao: sci => por.get(sci)?.s ?? null };
}

const GRUPOS = { lagarto: 'um lagarto ou uma lagartixa', cobra: 'uma cobra', salamandra: 'uma salamandra', 'cecília': 'uma cobra-cega', tartaruga: 'uma tartaruga ou um cágado', 'jacaré': 'um jacaré', inseto: 'um inseto', aranha: 'uma aranha', caramujo: 'um caramujo', caranguejo: 'um caranguejo', ave: 'uma ave', 'mamífero': 'um mamífero', planta: 'uma planta', fungo: 'um cogumelo', minhoca: 'uma minhoca', girino: 'um girino', ovos: 'uma desova de anuro', objeto: 'um objeto ou uma cena sem bicho' };

// Junta o olhar com o lugar. Devolve { tipo: 'anuro' | 'girino' | 'ovos' | 'outro', lista: [{ sci, situacao, p, pct, grau, texto }], genero, parece }
// sim: a pessoa garantiu que é um anuro adulto, e a dúvida passa a ser só qual
export async function interpretar(app, olhar, lugar, quando, sim = false) {
  await abrirRegua(); if (sim) olhar = { ...olhar, anuro: 1, outros: {} }; const maior = Object.entries(olhar.outros).sort((a, b) => b[1] - a[1])[0] || ['', 0], jovem = (olhar.outros.girino || 0) + (olhar.outros.ovos || 0);
  if (jovem > .5 && jovem > olhar.anuro) return { tipo: (olhar.outros.girino || 0) >= (olhar.outros.ovos || 0) ? 'girino' : 'ovos', lista: [], bruto: [] };
  const nomes = olhar.especies.map(([s]) => s), { peso, situacao } = await pesosDoLugar(app, nomes, lugar, quando), bruto = chancesDaFoto({ sci: nomes, p: olhar.especies.map(([, p]) => p), anuro: olhar.anuro }, peso);
  if (olhar.anuro < corteDoAnuro()) return { tipo: 'outro', parece: GRUPOS[maior[0]] || 'outra coisa', lista: [], bruto };
  const lista = bruto.map(([sci, p]) => ({ sci, situacao: situacao(sci), ...dizer(reguaDaFoto(p, !!lugar)) })), g = {}; for (const [sci, p] of bruto) g[sci.split(' ')[0]] = (g[sci.split(' ')[0]] || 0) + p;
  const [genero, pg] = Object.entries(g).sort((a, b) => b[1] - a[1])[0]; return { tipo: 'anuro', lista, bruto, genero: { nome: genero, irmas: bruto.filter(([s]) => s.startsWith(genero + ' ')).length, ...dizer(reguaDaFoto(pg, !!lugar)) }, duvidaBicho: olhar.anuro < (1 + corteDoAnuro()) / 2 ? GRUPOS[maior[0]] : null };
}

/* --------------------------------------------------------- enquadrar */

// Um quadrado com a foto dentro: arrastar move, dois dedos ou a barra aproximam. Devolve { pegar(lado): tela com o recorte, quadro, mexeu, ir(quadro) }
export function enquadrar(tela, barra, bmp, quadro = null) {
  const menor = Math.min(bmp.width, bmp.height), q = quadro ? { ...quadro } : { x: bmp.width / 2, y: bmp.height / 2, z: 1 }, dedos = new Map(); let antes = null, mexeu = false;
  const lado = () => menor / q.z, prender = () => { q.z = entre(q.z, 1, 8); const m = lado() / 2; q.x = entre(q.x, m, bmp.width - m); q.y = entre(q.y, m, bmp.height - m); };
  const pintar = () => { prender(); const L = tela.width = tela.height = Math.round(Math.min(900, tela.clientWidth * (devicePixelRatio || 1))) || 600, x = tela.getContext('2d'), m = lado(); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, q.x - m / 2, q.y - m / 2, m, m, 0, 0, L, L); if (barra) barra.value = Math.log2(q.z); };
  const medir = () => { const [a, b] = [...dedos.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { x: a.x, y: a.y, d: 0 }; };
  tela.onpointerdown = e => { mexeu = true; tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); antes = medir(); };
  tela.onpointermove = e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); const m = medir(), k = lado() / tela.clientWidth; q.x -= (m.x - antes.x) * k; q.y -= (m.y - antes.y) * k; if (m.d && antes.d) q.z *= m.d / antes.d; antes = m; pintar(); };
  tela.onpointerup = tela.onpointercancel = e => { dedos.delete(e.pointerId); antes = dedos.size ? medir() : null; };
  tela.onwheel = e => { e.preventDefault(); mexeu = true; q.z *= e.deltaY < 0 ? 1.12 : .89; pintar(); };
  tela.onkeydown = e => { const p = lado() * .06, a = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] }[e.key]; if (a) { e.preventDefault(); mexeu = true; q.x += a[0]; q.y += a[1]; pintar(); } };
  if (barra) barra.oninput = () => { mexeu = true; q.z = 2 ** +barra.value; pintar(); };
  // vai até outro quadro, devagar o bastante para se ver aonde
  const ir = n => new Promise(ok => {
    const de = { ...q }, t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420;
    const passo = t => { if (mexeu || !tela.isConnected) return ok(); const k = entre((t - t0) / dura, 0, 1), s = 1 - (1 - k) ** 3; q.x = de.x + (n.x - de.x) * s; q.y = de.y + (n.y - de.y) * s; q.z = de.z * (n.z / de.z) ** s; pintar(); k < 1 ? requestAnimationFrame(passo) : ok(); }; requestAnimationFrame(passo);
  });
  pintar(); return { ir, get mexeu() { return mexeu; }, get quadro() { return { ...q }; }, pegar(max = 1024) { prender(); const m = lado(), L = Math.round(Math.min(max, m)), c = new OffscreenCanvas(L, L), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, q.x - m / 2, q.y - m / 2, m, m, 0, 0, L, L); return c; } };
}

const blobDe = c => c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality: .88 }) : paraJpeg(c);
export async function abrirFoto(arquivo) { const b = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(arquivo)), k = Math.min(1, 1600 / Math.max(b.width, b.height)); if (k === 1) return b; const c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return createImageBitmap(c); }

// Olha o recorte e devolve tudo o que o registro precisa guardar da foto
export async function identificar(bmp, corte, quadro, avisar) {
  await abrirOlho(avisar); const olhou = await olhar(corte), toda = new OffscreenCanvas(...tamanho(bmp, 1280)); toda.getContext('2d').drawImage(bmp, 0, 0, toda.width, toda.height);
  return { olhar: olhou, foto: { corte: await blobDe(corte), inteira: await blobDe(toda), quadro: { x: quadro.x / bmp.width, y: quadro.y / bmp.height, z: quadro.z } } };
}
const tamanho = (b, max) => { const k = Math.min(1, max / Math.max(b.width, b.height)); return [Math.round(b.width * k), Math.round(b.height * k)]; };

/* --------------------------------------- fotografar enquanto o app ouve */

// Abre a câmera por cima da tela, sem sair do app: assim a gravação do som não para. Devolve a foto (só o quadro que a pessoa viu) ou null
export async function camera(folha) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('sem câmera', 'NotFoundError');
  const fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }), trilha = fluxo.getVideoTracks()[0], tem = trilha.getCapabilities?.() || {};
  const d = document.createElement('dialog'); d.className = 'camera'; d.innerHTML = `<video autoplay playsinline muted></video><span class="mira" aria-hidden="true"></span><p class="aviso">Deixe o bicho dentro do quadro. A gravação continua.</p><div class="botoes"><button class="quieto" data-fecha>Voltar</button><button class="disparo" data-tira aria-label="Tirar a foto"></button>${tem.torch ? '<button class="quieto" data-luz aria-pressed="false">Lanterna</button>' : '<span></span>'}</div>`;
  document.body.append(d); d.showModal(); const v = d.querySelector('video'); v.srcObject = fluxo; await v.play().catch(() => {});
  return new Promise(ok => {
    const fim = r => { fluxo.getTracks().forEach(t => t.stop()); d.close(); d.remove(); ok(r); }; d.oncancel = e => { e.preventDefault(); fim(null); }; trilha.onended = () => fim(null);
    d.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; if ('fecha' in b.dataset) return fim(null);
      if ('luz' in b.dataset) { const liga = b.ariaPressed !== 'true'; await trilha.applyConstraints({ advanced: [{ torch: liga }] }).then(() => { b.ariaPressed = String(liga); }).catch(() => {}); return; }
      const L = v.videoWidth, A = v.videoHeight; if (!L) return; const c = new OffscreenCanvas(L, A); c.getContext('2d').drawImage(v, 0, 0);
      // o quadrado da mira, em pontos do vídeo (o vídeo cobre a tela toda)
      const r = v.getBoundingClientRect(), m = d.querySelector('.mira').getBoundingClientRect(), k = Math.max(r.width / L, r.height / A), x = (m.left + m.width / 2 - r.left - r.width / 2) / k + L / 2, y = (m.top + m.height / 2 - r.top - r.height / 2) / k + A / 2;
      fim({ arquivo: await blobDe(c), quadro: { x, y, z: Math.max(1, Math.min(L, A) / (m.width / k)) }, quando: Date.now() });
    };
  });
}

/* ------------------------------------------------------------- a tela */

// app: o que o maestro empresta. aoIdentificar({ olhar, foto, quando, lugar, para }) guarda e abre o resultado
export function criarFoto(app) {
  const { $, recado, prefs } = app; let vez = 0, para = null, aoMudar = null;     // para: o registro que vai receber a foto, ou null
  const tela = () => $('tela-foto');
  function inicio(destino = null) {
    para = destino; vez++; tela().innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button><h1>Que bicho é este?</h1><p class="suave">Mostre uma foto, e o app diz que espécie parece ser. Ela não sai do seu aparelho.</p>
      <button class="lente" data-tirar><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.2l1.8-2.6h6L16.8 8H20v10.5H4z"/><circle cx="12" cy="13" r="3.4"/></svg>Tirar uma foto</button><button class="quieto" data-galeria>Escolher da galeria</button>
      <section class="dicas"><h2>Para acertar mais</h2><ul><li>Chegue perto, até o bicho encher a tela.</li><li>De lado ou de cima, com o corpo todo à mostra.</li><li>De noite, ilumine de lado, sem apontar a luz nos olhos dele.</li><li><b>Fotografe sem pegar.</b> Alguns têm veneno na pele, e a nossa mão também pode fazer mal a eles.</li></ul></section>`;
  }
  async function receber(arquivo, daCamera, quadro = null, ja = null) {
    const minha = ++vez, t = tela(); t.innerHTML = '<p class="suave">Abrindo a foto…</p>'; let bmp; try { bmp = await abrirFoto(arquivo); } catch { if (minha === vez) inicio(para); return recado('Não consegui abrir esta foto. Tente uma em JPG ou PNG.'); }
    const exif = ja || await lerExif(arquivo), quando = exif.quando || (daCamera ? Date.now() : arquivo.lastModified || Date.now()); let lugar = para?.lugar || (ja ? ja.lugar : exif.lugar && { ...exif.lugar, nome: await nomeDoPonto(exif.lugar.lat, exif.lugar.lon) }) || prefs.lugar; if (minha !== vez) return;
    t.innerHTML = `<button class="voltar" data-foto-inicio>‹ Outra foto</button><h1>Enquadre o bicho</h1><p class="suave" data-procura role="status">Procurando o bicho na foto…</p><canvas class="quadro" tabindex="0" aria-label="Foto para enquadrar. Use as setas para mover"></canvas><label class="aproximar"><span class="suave">Aproximar</span><input type="range" min="0" max="3" step="0.01" value="0"></label><p class="suave" data-de></p><button class="cheio grande" data-identificar>Identificar</button>`;
    const dizerOnde = () => { t.querySelector('[data-de]').innerHTML = `${new Date(quando).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}${lugar ? `, em ${limpo(lugar.nome)}` : ''}. ${exif.lugar || para ? '' : `<button class="ligado" data-lugar-da-foto>${lugar ? 'Foi em outro lugar?' : 'Dizer o lugar'}</button>`}`; }; dizerOnde();
    aoMudar = l => { if (minha === vez) { lugar = l; dizerOnde(); } };
    const q = enquadrar(t.querySelector('canvas'), t.querySelector('input'), bmp, quadro), conta = x => { if (minha === vez) t.querySelector('[data-procura]').textContent = x; };
    // o app procura o bicho e aproxima sozinho; quem já mexeu na foto continua mandando
    const procura = melhorQuadro(bmp, quadro, p => conta(p < 1 ? `Preparando o olho do app: ${Math.round(p * 100)}%` : 'Procurando o bicho na foto…')).then(async r => { if (minha !== vez) return; if (!q.mexeu) await q.ir(r); conta(q.mexeu ? 'Arraste a foto e aproxime até o bicho encher o quadro.' : 'O app procurou o bicho e aproximou. Se errou, arraste a foto e aproxime até ele encher o quadro.'); }).catch(() => conta('Arraste a foto e aproxime até o bicho encher o quadro.'));
    t.querySelector('[data-identificar]').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Olhando…'; const destino = para; if (!q.mexeu) await procura; if (minha !== vez) return; const corte = q.pegar();
      try { const r = await identificar(bmp, corte, q.quadro, p => { if (minha === vez) b.textContent = p < 1 ? `Preparando o olho do app: ${Math.round(p * 100)}%` : 'Olhando…'; }); if (minha !== vez) return; para = null; vez++; await app.aoIdentificar({ ...r, quando, lugar, para: destino }); }
      catch (x) { console.error(x); if (minha !== vez) return; b.disabled = false; b.textContent = 'Identificar'; recado('Não consegui olhar a foto. Na primeira vez, o app precisa de internet para baixar o modelo.'); }
    };
  }
  return { inicio, receber, mudarLugar: l => aoMudar?.(l), get para() { return para; } };
}

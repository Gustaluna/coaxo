// Faz o app abrir sem internet. O que é pesado e não muda (modelo, fontes) vem do cache;
// o resto tenta a internet primeiro, para as suas mudanças aparecerem logo.
const CACHE = 'coaxo-10-3', FOTOS = 'coaxo-fotos';
const BASICO = ['./', 'index.html', 'estilo.css', 'app.js', 'album.js', 'album-export.js', 'album-export-ui.js', 'aprender.js', 'bicho3d.js', 'cantos.js', 'catalogo.js', 'decisao.js', 'ensino.js', 'espectrograma.js', 'figuras.js', 'foto.js', 'fotos.js', 'gravacoes.js', 'grupos.js', 'juntar.js', 'licoes.js', 'lugar.js', 'mapa.js', 'mata.js', 'olho.js', 'olhos.js', 'ouvido.js', 'pagina.js', 'perto.js', 'registro.js', 'som.js', 'vigia.js', 'zip-writer.js', 'captura.worklet.js', 'manifest.webmanifest',
  'modelo/especies.json', 'modelo/extra.json', 'modelo/contraste.json', 'modelo/olho.json', ...['areas', 'cantos', 'cidades', 'fichas', 'fotos', 'grupos', 'iguais', 'mapa', 'miniaturas', 'mundo', 'outras', 'parecidas', 'registros', 'regua', 'tipos'].map(n => `dados/${n}.json`), ...['sapo', 'ra', 'perereca'].flatMap(n => [`bichos3d/${n}.bin`, `bichos3d/${n}.webp`]), 'icones/icone.svg', 'icones/icone-192.png', 'fontes/alegreya.woff2', 'fontes/alegreya-italico.woff2', 'fontes/alegreya-sans-400.woff2', 'fontes/alegreya-sans-500.woff2', 'fontes/alegreya-sans-700.woff2', 'vendor/ort/ort.mjs'];
const FIXO = /\.(onnx|bin|wasm|woff2|mp3|webp|pac)$|\/vendor\//;

const fresco = u => new Request(u, { cache: 'no-cache' });      // pergunta ao site se mudou, em vez de confiar na cópia que o navegador guardou: assim não se misturam arquivos de duas versões

// numa versão nova, o que é pesado e não mudou vem do celular, e não da internet de novo: os modelos (a versão está no endereço) e os
// pacotes de fotos (o nome muda com o conteúdo). Se o celular já tinha o modelo das fotos e ele mudou, o novo vem junto, para continuar valendo sem internet
const reaproveitar = async c => {
  const [som, foto, minis] = await Promise.all(['modelo/especies.json', 'modelo/olho.json', 'dados/miniaturas.json'].map(async a => (await c.match(a)).json())), pacotes = new Set(Object.values(minis).map(q => `${q[0]}.pac`)); let tinhaOlho = false;
  const serve = ({ pathname: p, search: v }) => p.endsWith('.wasm') || (p.endsWith('.pac') ? pacotes.has(p.split('/').pop()) : /\/(olho|ouvido|lugar)\.onnx$|\/cabeca\.bin$/.test(p) && v === `?v=${(p.endsWith('/olho.onnx') ? foto : som).versao}`);
  for (const n of (await caches.keys()).filter(n => /^coaxo-\d/.test(n) && n !== CACHE)) { const velho = await caches.open(n); for (const r of await velho.keys()) { const u = new URL(r.url); tinhaOlho ||= u.pathname.endsWith('/olho.onnx'); if (serve(u)) await c.put(r, await velho.match(r)); } }
  const olho = `modelo/olho.onnx?v=${foto.versao}`; if (tinhaOlho && !await c.match(olho)) await c.add(olho);
};

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE); await c.addAll(BASICO.map(fresco)); await reaproveitar(c).catch(() => {}); await c.add(fresco('modelo/contraste.bin?v=' + (await (await c.match('modelo/especies.json')).json()).versao)).catch(() => {});     // para ensinar no brejo, sem internet
  const fotos = await (await c.match('dados/fotos.json')).json(); await Promise.allSettled(Object.values(fotos).flatMap(f => [c.add(`fotos/${f.id}m.webp`), c.add(`fotos/${f.id}.webp`)]));   // as fotos que vêm no app
  await skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n !== CACHE && n !== FOTOS).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'inaturalist-open-data.s3.amazonaws.com')         // foto do iNaturalist: a que a pessoa guardou serve para qualquer tamanho
    return e.respondWith(caches.open(FOTOS).then(async c => (await c.match(url.href.replace(/\/(small|large)\./, '/medium.'))) || fetch(e.request)));
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), guardar = r => { if (r.ok && r.status === 200) cache.put(e.request, r.clone()); return r; };
    if (FIXO.test(url.pathname)) return (await cache.match(e.request)) || guardar(await fetch(e.request));
    try { return guardar(await fetch(e.request.url, { cache: 'no-cache', signal: AbortSignal.timeout(5000) })); }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});

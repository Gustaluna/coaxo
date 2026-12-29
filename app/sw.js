// Faz o app abrir sem internet. O que é pesado e não muda (modelo, fontes) vem do cache;
// o resto tenta a internet primeiro, para as suas mudanças aparecerem logo.
const CACHE = 'coaxo-10', FOTOS = 'coaxo-fotos';
const BASICO = ['./', 'index.html', 'estilo.css', 'app.js', 'album.js', 'aprender.js', 'bicho3d.js', 'cantos.js', 'catalogo.js', 'decisao.js', 'ensino.js', 'espectrograma.js', 'figuras.js', 'foto.js', 'fotos.js', 'gravacoes.js', 'grupos.js', 'juntar.js', 'licoes.js', 'lugar.js', 'mapa.js', 'mata.js', 'olho.js', 'olhos.js', 'ouvido.js', 'pagina.js', 'perto.js', 'registro.js', 'som.js', 'vigia.js', 'captura.worklet.js', 'manifest.webmanifest',
  'modelo/especies.json', 'modelo/extra.json', 'modelo/contraste.json', 'modelo/olho.json', ...['areas', 'cantos', 'cidades', 'fichas', 'fotos', 'grupos', 'iguais', 'mapa', 'miniaturas', 'mundo', 'outras', 'parecidas', 'registros', 'regua', 'tipos'].map(n => `dados/${n}.json`), ...['sapo', 'ra', 'perereca'].flatMap(n => [`bichos3d/${n}.bin`, `bichos3d/${n}.webp`]), 'icones/icone.svg', 'icones/icone-192.png', 'fontes/alegreya.woff2', 'fontes/alegreya-italico.woff2', 'fontes/alegreya-sans-400.woff2', 'fontes/alegreya-sans-500.woff2', 'fontes/alegreya-sans-700.woff2', 'vendor/ort/ort.mjs'];
const FIXO = /\.(onnx|bin|wasm|woff2|mp3|webp|pac)$|\/vendor\//;

// numa versão nova, o que é pesado e traz a própria versão no endereço vem do celular, e não da internet de novo: são uns 50 MB
const reaproveitar = async c => { for (const n of (await caches.keys()).filter(n => /^coaxo-\d/.test(n) && n !== CACHE)) { const velho = await caches.open(n); for (const r of await velho.keys()) if (/\.onnx\?v=|cabeca\.bin\?v=|\.wasm$/.test(r.url)) await c.put(r, await velho.match(r)); } };

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE); await reaproveitar(c).catch(() => {}); await c.addAll(BASICO); await c.add('modelo/contraste.bin?v=' + (await (await c.match('modelo/especies.json')).json()).versao).catch(() => {});     // para ensinar no brejo, sem internet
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

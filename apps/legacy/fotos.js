// Fotos das espécies, só as de licença aberta. No app vem uma de cada (juntas em poucos arquivos, dentro de fotos/); as outras vêm do iNaturalist.
import { dados } from './catalogo.js';

const API = 'https://api.inaturalist.org/v2/', COFRE = 'coaxo-fotos';
export const LICENCAS = { cc0: 'domínio público', 'cc-by': 'CC BY', 'cc-by-nc': 'CC BY-NC', 'cc-by-sa': 'CC BY-SA', 'cc-by-nc-sa': 'CC BY-NC-SA' };
const ABERTAS = Object.keys(LICENCAS).join(','), CAMPOS = 'photo:(id:!t,license_code:!t,attribution_name:!t,url:!t)';
export const SEM_REDE = false;   // verdadeiro só na cópia de teste que roda dentro do Claude, onde nada de fora abre
const pegar = async (caminho, espera = 9000) => { if (SEM_REDE) throw new Error('sem rede'); const r = await fetch(API + caminho, { signal: AbortSignal.timeout(espera) }); if (!r.ok) throw new Error('iNaturalist ' + r.status); return r.json(); };

// a mesma foto em três tamanhos: 240, 500 e 1.024 pontos
const daRede = p => { const url = t => p.url.replace(/\/square\./, `/${t}.`); return { id: p.id, autor: p.attribution_name || 'autor no iNaturalist', lic: p.license_code, mini: url('small'), media: url('medium'), grande: url('large'), foco: [.5, .5] }; };
const daqui = ([, f]) => ({ ...f, mini: `fotos/${f.id}m.webp`, media: `fotos/${f.id}.webp`, grande: `fotos/${f.id}.webp`, local: true });
export const credito = f => `${f.autor}, ${LICENCAS[f.lic] || f.lic}`;
export const paginaDaFoto = f => 'https://www.inaturalist.org/photos/' + f.id;

let embutidas;
export const prontas = async () => embutidas ??= new Map(Object.entries(await dados('fotos').catch(() => ({}))).map(e => [e[0], daqui(e)]));

// uma foto quadrada de cada espécie, para as listas, os cartões e o álbum: funciona sem internet
const pacotes = new Map(), quadradas = new Map();
export function noPacote(sci) {
  if (!quadradas.has(sci)) quadradas.set(sci, (async () => {
    const q = (await dados('miniaturas').catch(() => ({})))[sci]; if (!q) return null; const [pacote, de, tamanho, id, autor, lic] = q;
    if (!pacotes.has(pacote)) pacotes.set(pacote, fetch(new URL(`fotos/${pacote}.pac`, import.meta.url)).then(r => { if (!r.ok) throw new Error('fotos'); return r.arrayBuffer(); }).catch(e => { pacotes.delete(pacote); throw e; }));
    const url = URL.createObjectURL(new Blob([(await pacotes.get(pacote)).slice(de, de + tamanho)], { type: 'image/webp' })); return { id, autor, lic, mini: url, cartao: url, media: url, grande: url, foco: [.5, .5], local: true };
  })().catch(() => { quadradas.delete(sci); return null; }));
  return quadradas.get(sci);
}

/* O iNaturalist responde por até 30 espécies de uma vez: juntamos os pedidos que chegam quase juntos. */
const vistas = new Map(), fila = new Map(); let marcado;
const caixa = () => globalThis.caches ? caches.open(COFRE).catch(() => null) : null, chave = id => new URL(`fotos-guardadas/${id}`, import.meta.url).href;
function pedirLote(id) {
  if (vistas.has(id)) return vistas.get(id);
  const p = (async () => { const r = await (await caixa())?.match(chave(id)); if (r) return r.json(); return new Promise((ok, erro) => { fila.set(id, { ok, erro }); marcado ??= setTimeout(mandar, 80); }); })();
  vistas.set(id, p); p.catch(() => vistas.delete(id)); return p;
}
async function mandar() {
  marcado = null; const lote = [...fila].slice(0, 30); lote.forEach(([id]) => fila.delete(id)); if (fila.size) marcado = setTimeout(mandar, 1100);   // no máximo um pedido por segundo
  try {
    const { results } = await pegar(`taxa/${lote.map(([id]) => id).join(',')}?per_page=30&fields=(id:!t,taxon_photos:(${CAMPOS}))`), de = new Map(results.map(r => [r.id, r]));
    for (const [id, { ok }] of lote) ok((de.get(id)?.taxon_photos || []).map(x => x.photo).filter(p => p?.url && LICENCAS[p.license_code]).slice(0, 6).map(daRede));
  } catch (e) { for (const [, { erro }] of lote) erro(e); }
}

// O número da espécie no iNaturalist; para as que o modelo não conhece, procura pelo nome
const numeros = new Map();
export async function numeroNoInat(e, peloNome = false) {
  if (e.inat && !peloNome && !numeros.has(e.sci)) return e.inat; if (numeros.has(e.sci)) return numeros.get(e.sci);
  const { results } = await pegar(`taxa?q=${encodeURIComponent(e.sci)}&rank=species&per_page=5&fields=(id:!t,name:!t,ancestor_ids:!t)`), r = results.find(x => x.name === e.sci);
  numeros.set(e.sci, r?.id || null); return r?.id || null;
}

// Uma miniatura para as listas (null quando não há)
export async function miniatura(e) { const q = await noPacote(e.sci); if (q) return q; const l = await prontas(); if (l.has(e.sci)) return l.get(e.sci); return e.inat ? (await pedirLote(e.inat))[0] || null : null; }

// Todas as fotos para a página da espécie
export async function fotosDe(e) {
  const l = await prontas(), minha = l.get(e.sci); let resto = [], falhou = false;
  try {
    let id = await numeroNoInat(e); if (id) resto = await pedirLote(id);
    if (e.inat && !minha && !resto.length) { const novo = await numeroNoInat(e, true); if (novo && novo !== id) resto = await pedirLote(id = novo); }     // a espécie mudou de número por lá
    if (id && !minha && !resto.length) {      // as fotos da capa são todas fechadas: procura nas observações confirmadas
      const { results } = await pegar(`observations?taxon_id=${id}&photos=true&quality_grade=research&photo_license=${ABERTAS}&order_by=votes&per_page=6&fields=(photos:(id:!t,license_code:!t,attribution_name:!t,url:!t))`);
      resto = results.flatMap(o => o.photos.slice(0, 1)).filter(p => LICENCAS[p.license_code]).map(daRede);
    }
  } catch { falhou = true; }
  const daCasa = minha || (resto.length ? null : await noPacote(e.sci));         // sem internet, a que vem no app já resolve
  return { fotos: [...(daCasa ? [daCasa] : []), ...resto.filter(f => f.id !== minha?.id)].slice(0, 6), falhou };
}

// Cantos de referência, gravados por pessoas e com a espécie confirmada por outras
export async function cantosDe(e) {
  const id = await numeroNoInat(e); if (!id) return [];
  const { results } = await pegar(`observations?taxon_id=${id}&sounds=true&quality_grade=research&sound_license=${ABERTAS}&order_by=votes&per_page=4&fields=(id:!t,place_guess:!t,user:(name:!t,login:!t),sounds:(id:!t,license_code:!t,attribution:!t,file_url:!t))`);
  return results.map(o => { const s = o.sounds?.find(x => x.file_url && LICENCAS[x.license_code]); return s && { url: s.file_url, lic: LICENCAS[s.license_code], autor: o.user?.name || o.user?.login || 'autor no iNaturalist', onde: o.place_guess || 'lugar não informado', link: 'https://www.inaturalist.org/observations/' + o.id }; }).filter(Boolean).slice(0, 3);
}

// Guarda no aparelho uma foto de cada espécie da lista, para usar sem internet
export async function guardarFotos(lista, avisar) {
  const c = await caixa(); if (!c) throw new Error('sem lugar para guardar'); const l = await prontas(), falta = lista.filter(e => e.inat && !l.has(e.sci)); let feitas = 0, bytes = 0; await Promise.all(lista.map(e => noPacote(e.sci)));
  navigator.storage?.persist?.().catch(() => {});
  await Promise.allSettled(falta.map(e => pedirLote(e.inat)));                    // primeiro os créditos, 30 espécies por pedido
  for (let i = 0; i < falta.length; i += 4) await Promise.all(falta.slice(i, i + 4).map(async e => {
    try {
      const f = await pedirLote(e.inat); await c.put(chave(e.inat), new Response(JSON.stringify(f), { headers: { 'content-type': 'application/json' } }));
      if (f[0] && !await c.match(f[0].media)) { const r = await fetch(f[0].media, { mode: 'cors' }); if (r.ok) { bytes += +r.headers.get('content-length') || 0; await c.put(f[0].media, r); } }
    } catch {} finally { avisar?.(++feitas / falta.length); }
  }));
  return { total: falta.length, bytes };
}

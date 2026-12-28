// Tudo o que o app sabe sobre as espécies, menos o canto: nomes, países, áreas, medidas e notas com fonte.
const pegar = nome => fetch(new URL('dados/' + nome, import.meta.url)).then(r => { if (!r.ok) throw new Error(nome); return r.json(); });
const guardado = new Map();
export const dados = nome => { if (!guardado.has(nome)) guardado.set(nome, pegar(nome + '.json').catch(e => { guardado.delete(nome); throw e; })); return guardado.get(nome); };

export const semAcento = t => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const codigos = t => t ? t.split(',') : [];

/* ------------------------------------------------------------------ mapa */

// Cada anel vem como [x, y, passo, passo...] em vigésimos de grau
let contornos;
export async function abrirContornos() {
  if (contornos) return contornos; const m = await dados('mapa');
  const abrir = lista => lista.map(l => {
    const p = new Float32Array(l.length); let x = l[0], y = l[1], caixa = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < l.length; i += 2) { if (i) { x += l[i]; y += l[i + 1]; } const a = p[i] = x * m.passo, b = p[i + 1] = y * m.passo; caixa = [Math.min(caixa[0], a), Math.min(caixa[1], b), Math.max(caixa[2], a), Math.max(caixa[3], b)]; }
    return { p, caixa };
  });
  const mapear = o => new Map(Object.entries(o).map(([k, l]) => [k, abrir(l)]));
  return contornos = { paises: mapear(m.paises), estados: mapear(m.estados) };
}

function dentro({ p, caixa }, lon, lat) {
  if (lon < caixa[0] || lon > caixa[2] || lat < caixa[1] || lat > caixa[3]) return false;
  let sim = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > lat) !== (p[j + 1] > lat) && lon < (p[j] - p[i]) * (lat - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) sim = !sim;
  return sim;
}
// distância (em graus) de um ponto até a linha do contorno
function longeDe({ p }, lon, lat) {
  let m = Infinity; const c = Math.cos(lat * Math.PI / 180);
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = (p[j] - lon) * c, ay = p[j + 1] - lat, bx = (p[i] - lon) * c, by = p[i + 1] - lat, dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy;
    const t = n ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0; m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return m;
}

// Em que país (e estado, no Brasil) fica este ponto. Na praia, o contorno simplificado pode errar por pouco: vale o mais perto.
function regiao(mapa, lon, lat, folga = 0.35) {
  for (const [k, l] of mapa) if (l.some(a => dentro(a, lon, lat))) return k;
  let melhor = null, menor = folga;
  for (const [k, l] of mapa) for (const a of l) { const [x0, y0, x1, y1] = a.caixa; if (lon < x0 - 1 || lon > x1 + 1 || lat < y0 - 1 || lat > y1 + 1) continue; const d = longeDe(a, lon, lat); if (d < menor) { menor = d; melhor = k; } }
  return melhor;
}
export async function ondeFica(lat, lon) {
  const { paises, estados } = await abrirContornos(), pais = regiao(paises, lon, lat);
  return { pais, uf: pais === 'BR' ? regiao(estados, lon, lat) : null };
}

/* ----------------------------------------------- situação em um lugar */

export const km = (a, b, c, d) => { const r = Math.PI / 180, s = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };

// Junta três fontes: o modelo de lugar (registros do GBIF), a lista de países de cada espécie e os 1.163
// levantamentos da Mata Atlântica. Devolve, para cada espécie: esperada, rara, longe (vive no país, mas não por
// aqui) ou fora. O modelo sozinho erra dos dois jeitos: esquece espécies pouco fotografadas e às vezes põe uma
// espécie onde ela não vive. Os levantamentos corrigem isso onde existem.
const GRAVADA_KM = 100;      // a menos que isto de uma gravação conferida à mão, a espécie é esperada, diga o mapa o que disser
export async function situacoesEm(especies, lugar, chances) {
  if (!lugar) return null;
  const [{ fichas }, reg, { pais, uf }, outras] = await Promise.all([dados('fichas'), dados('registros'), ondeFica(lugar.lat, lugar.lon), especies.some(e => e.semCanto) ? dados('outras').catch(() => ({})) : {}]);      // semCanto: espécie que o app só reconhece por foto
  const longe = reg.lugares.map(([a, b]) => km(lugar.lat, lugar.lon, a, b)), estudada = longe.filter(d => d < 160).length >= 10, generos = {};
  const vista = especies.map(e => { const d = (reg.especies[e.sci] || []).map(k => longe[k]); return { n60: d.filter(x => x < 60).length, n160: d.filter(x => x < 160).length, n300: d.filter(x => x < 300).length }; });
  especies.forEach((e, i) => { if (vista[i].n160) (generos[e.sci.split(' ')[0]] ??= []).push(chances?.[i] ?? 0); });
  return especies.map((e, i) => {
    if (e.pontos?.some(([a, b]) => km(lugar.lat, lugar.lon, a, b) < 300) || e.gravada?.some(([a, b]) => km(lugar.lat, lugar.lon, a, b) < GRAVADA_KM)) return 'esperada';      // ensinada com gravações feitas por perto, ou já gravada aqui do lado
    const c = chances?.[i] ?? null, v = vista[i], f = fichas[e.sci] || outras[e.sci] || {}, lista = [...codigos(e.pa), ...codigos(e.intro)], noPais = lista.length && pais ? lista.includes(pais) : null;
    // lugar bem estudado onde ninguém viu a espécie: ou o modelo errou, ou ela mudou de nome (e aí há registro de uma parente que o modelo não espera)
    const estranha = estudada && !v.n300 && c < 0.3 && !(generos[e.sci.split(' ')[0]] || []).some(x => x < c / 4);
    if (v.n60 >= 2 || v.n160 >= 4 || (v.n160 && c >= 0.003) || (c >= 0.02 && noPais !== false && !estranha)) return 'esperada';
    if (v.n160 || c >= 0.02 || (c >= 0.003 && noPais !== false) || (uf && [...(f.uf || []), ...(f.ufa || [])].includes(uf))) return 'rara';
    if (e.ensinada && c === null && !e.pontos?.length && noPais !== false) return 'esperada';           // ensinada sem dizer onde foi gravada
    return noPais === false || (noPais === null && c !== null) ? 'fora' : 'longe';
  });
}

/* ----------------------------------------------- tudo sobre uma espécie */

// Junta em um lugar só o que os arquivos dizem de uma espécie, reconhecida pelo app ou não
export async function dossie(sci, doModelo) {
  const [f, m] = await Promise.all([dados('fichas'), dados('mundo')]), linha = m.especies.find(l => l[0] === sci);
  const extra = f.fichas[sci] || (await dados('outras').catch(() => ({})))[sci] || {}, e = { sci, ...(doModelo || {}) };
  const fam = e.fam || (linha && m.familias[linha[1]]) || '', nota = grupo => { for (const k of ['s:' + sci, 'g:' + sci.split(' ')[0], 'f:' + fam, '*']) if (f[grupo][k]) return { de: k, valor: f[grupo][k] }; };
  return { ...extra, ...e, fam, grupo: e.grupo || extra.grupo || 'Anuro', en: e.en || extra.en, conhecida: !!doModelo,
    paises: linha ? codigos(linha[3]) : codigos(e.pa), levada: linha ? codigos(linha[4]) : codigos(e.intro), iucn: extra.iucn || (linha && m.situacoes[linha[2]]) || '', aweb: extra.aweb || linha?.[5] || 0,
    nomePais: c => m.paises[c] || c, veneno: nota('veneno'), comida: nota('comida'), sexo: nota('sexo'), canto: f.canto[sci], sobre: f.sobre[sci], familia: f.familias[fam], fontes: f.fontes };
}

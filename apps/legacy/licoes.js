// Antes de aprender com um som, desconfiar dele: tem anuro? É a espécie do nome? Já ouvi este mesmo som?
import { D } from './aprender.js';
import { REGRAS } from './decisao.js';

export const PRECISA = 3;                                   // gravações diferentes para o app tentar aprender
const MESMO_SOM = 0.78;                                     // o mesmo som regravado dá uns 0,87; outra pessoa, mesma espécie, uns 0,56

const meioDeCima = l => { const o = [...l].sort((a, b) => a - b); const c = o.slice(o.length >> 1); return c.length ? c[c.length >> 1] : 0; };

// janelas: [{ t, notas, barulho, anuro, resumo, forca }], uma por segundo de som; i: a espécie no modelo (undefined se ele não a conhece); vive: esta espécie poderia estar no lugar da gravação?
// Devolve { ok: 'sim' | 'duvida' | 'nao', motivo, x: linhas boas para aprender }
export function avaliar({ janelas, i, especies, ruidos, parecidas = {}, vive = () => true }) {
  const fala = j => Math.max(j.barulho[ruidos.indexOf('voz')] || 0, j.barulho[ruidos.indexOf('música')] || 0) >= 0.5, limpas = janelas.filter(j => !fala(j));
  if (!limpas.length) return { ok: 'nao', motivo: 'Só ouvi gente falando ou música. Use um trecho só com o canto.' };
  const treinada = k => vive(k) && ((especies[k].am || 0) >= REGRAS.poucasAmostras || especies[k].ensinada?.aqui), canta = limpas.filter(j => j.anuro >= REGRAS.temAnuro).length, irmas = new Set([i, ...(parecidas[i] || [])]), minha = i === undefined ? 0 : Math.max(...limpas.map(j => j.notas[i])), fortes = i === undefined ? 0 : limpas.filter(j => j.notas[i] >= 0.3).length;
  let outra = -1, forca = 0;
  for (let k = 0; k < especies.length; k++) {
    let m = 0; for (const j of limpas) if (j.notas[k] > m) m = j.notas[k];
    if (m >= 0.3 && !irmas.has(k) && treinada(k)) { const f = meioDeCima(limpas.map(j => j.notas[k])); if (f > forca) { forca = f; outra = k; } }
  }
  // dentro do som, só servem os segundos com canto: os mais fortes, sem fala e sem outra espécie por cima
  const alto = Math.max(...limpas.map(j => j.forca)), encoberta = j => { for (let k = 0; k < especies.length; k++) if (j.notas[k] >= 0.5 && !irmas.has(k) && treinada(k)) return true; return false; };
  const boas = limpas.filter(j => (i !== undefined && j.notas[i] >= 0.3) || (j.forca >= alto * 0.25 && !encoberta(j))), usar = (boas.length ? boas : limpas).sort((a, b) => (i === undefined ? 0 : b.notas[i] - a.notas[i]) || b.forca - a.forca).slice(0, 12);
  const x = new Float32Array(usar.length * D); usar.forEach((j, n) => x.set(j.resumo, n * D));
  const r = (ok, motivo, mais) => ({ ok, motivo, x, segundos: usar.length + 2, ...mais });
  if (minha >= 0.5 || fortes >= 2) return r('sim', 'Reconheci um pouco deste canto: o nome combina.');
  if (forca >= 0.5) return r('duvida', 'Para mim, isto soa como outra espécie:', { outra });
  if (canta < Math.min(2, limpas.length)) return r('duvida', 'Não tenho certeza de que isto é um anuro. Pode ser um canto muito diferente dos que conheço, ou outro bicho.');
  return r('sim', 'Tem um anuro cantando, e nada contradiz o nome.');
}

// Gravações que soam quase iguais (o mesmo vídeo, a mesma noite) valem por uma só. linhas: uma gravação por item, já normalizada
export function juntarIguais(linhas) {
  const perto = (a, b) => { const m = []; for (let i = 0; i < a.length; i += D) { let melhor = -1; for (let j = 0; j < b.length; j += D) { let s = 0; for (let k = 0; k < D; k++) s += a[i + k] * b[j + k]; if (s > melhor) melhor = s; } m.push(melhor); } m.sort((p, q) => p - q); return m[m.length >> 1]; };
  const grupo = linhas.map((_, a) => a), m = new Map();
  for (let a = 0; a < linhas.length; a++) for (let b = 0; b < a; b++) if (grupo[a] !== grupo[b] && Math.max(perto(linhas[a], linhas[b]), perto(linhas[b], linhas[a])) >= MESMO_SOM) { const de = grupo[a], para = grupo[b]; grupo.forEach((g, k) => { if (g === de) grupo[k] = para; }); }
  grupo.forEach((g, k) => { if (!m.has(g)) m.set(g, []); m.get(g).push(k); });
  return [...m.values()];
}

/* ------------------------------------------------ passar para o computador */

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function para16(x) {                                                  // números de 16 bits ocupam metade do espaço
  const s = new Uint16Array(x.length);
  for (let i = 0; i < x.length; i++) {
    f32[0] = x[i]; const b = u32[0], sinal = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112, m = b & 0x7fffff;
    s[i] = e >= 31 ? sinal | 0x7bff : e > 0 ? sinal | Math.min(0x7bff, ((e << 10) | (m >> 13)) + ((m >> 12) & 1)) : e < -10 ? sinal : sinal | (((m | 0x800000) >> (14 - e)) + (((m | 0x800000) >> (13 - e)) & 1));
  }
  return s;
}
const base64 = bytes => { let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t); };
export const pacote = licoes => JSON.stringify({ coaxo: 1, licoes: licoes.map(({ sci, quando, origem, credito, lugar, certeza, x }) => ({ sci, quando, origem, credito, certeza, lugar: lugar && { nome: lugar.nome, lat: +lugar.lat.toFixed(1), lon: +lugar.lon.toFixed(1) }, x: base64(new Uint8Array(para16(x).buffer)) })) });

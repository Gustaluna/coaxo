// Onde a pessoa está: busca de cidades, nome para um ponto do GPS e época do ano.
import { dados, semAcento, km } from './catalogo.js';

// O modelo de lugar divide o ano em 48 semanas, 4 por mês
export const semanaDoAno = (d = new Date()) => d.getMonth() * 4 + Math.min(4, Math.ceil(d.getDate() / 7));

let lista;
async function cidades() {
  if (lista) return lista; const [c, { paises }] = await Promise.all([dados('cidades'), dados('mundo')]);
  // no Brasil vem "BR-" e a sigla do estado; fora, o código do país
  return lista = c.map(([nome, onde, lat, lon]) => ({ nome: `${nome}, ${onde.startsWith('BR-') ? onde.slice(3) : paises[onde] || onde}`, lat, lon, chave: semAcento(nome) }));
}

export async function buscarCidade(texto) {
  const t = semAcento(texto.trim()); if (t.length < 2) return [];
  const l = await cidades(), comeca = l.filter(c => c.chave.startsWith(t)), tem = l.filter(c => !c.chave.startsWith(t) && c.chave.includes(t));
  return [...comeca, ...tem].slice(0, 8);
}

export async function nomeDoPonto(lat, lon) {
  let perto = null; for (const c of await cidades().catch(() => [])) { const d = km(lat, lon, c.lat, c.lon); if (!perto || d < perto.d) perto = { d, nome: c.nome }; }
  if (perto && perto.d < 25) return perto.nome; if (perto && perto.d < 120) return 'Perto de ' + perto.nome;
  return `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'O' : 'L'}`;
}

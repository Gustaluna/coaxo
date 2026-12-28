// Quanto confiar: transforma o que o app ouviu, o que viu na foto e o que vive no lugar em uma porcentagem e uma frase.
// Os números vêm de testes com gravações e fotos de pessoas que o treino nunca viu (dados/regua.json; quem mede é treino/medir_confianca.py).
import { dados } from './catalogo.js';

const sigmoide = x => 1 / (1 + Math.exp(-x)), logito = p => Math.log(p / (1 - p)), entre = (x, a, b) => Math.min(b, Math.max(a, x));
let R; export const abrirRegua = async () => R ??= await dados('regua');

// As frases. grau: 1 a 4, para as cores e para saber o que já vai sozinho para o álbum
export const FRASES = [[.9, 4, 'muito provável'], [.7, 3, 'provável'], [.4, 2, 'talvez'], [0, 1, 'pouco provável']];
export function dizer(p) { p = entre(p, .01, .99); const [, grau, texto] = FRASES.find(([c]) => p >= c); return { p, pct: Math.round(p * 100), grau, texto }; }

// Espécie incomum ou rara no lugar: a bolinha do Merlin. Laranja pela metade: incomum aqui. Vermelha cheia: rara aqui
export const RARIDADE = { rara: { cor: 'laranja', texto: 'incomum aqui' }, longe: { cor: 'vermelha', texto: 'rara aqui' }, fora: { cor: 'vermelha', texto: 'fora da área conhecida' } };

// A chance de a espécie estar mesmo cantando, dado o que o app ouviu. a: um achado de decisao.js
export function chanceDoCanto(a) {
  if (!R) return dizer(a.melhor >= .75 ? .9 : a.melhor >= .5 ? .75 : .5); const c = R.canto, nota = entre(a.melhor, .02, .995);
  let x = c.base + c.nota * logito(nota) + c.vezes * Math.log(Math.min(30, Math.max(1, a.vezes || 1))) + (c.situacao[a.situacao] ?? c.situacao.semLugar) + (a.treinada === false ? c.teste : 0) + (a.rivais?.length ? c.rival : 0);
  return dizer(Math.min(sigmoide(x), a.uma ? c.tetoUma : .99));
}
// Uma candidata que não chegou à nota mínima: "pode ser"
export const chanceDaCandidata = ordem => dizer((R?.candidatas || [.3, .15, .1])[ordem] ?? .08);

/* ------------------------------------------------------------------ foto */

// Peso de cada espécie no lugar e na época, antes de olhar a foto. chance: do mapa (0 a 1), ou null
export function pesoDoLugar(situacao, chance) {
  const f = R?.foto || { piso: { esperada: .05, rara: .012, longe: .002, fora: .0003 }, forca: .6 }; if (!situacao) return 1;
  return Math.max(f.piso[situacao] ?? .01, situacao === 'esperada' || situacao === 'rara' ? chance || 0 : 0) ** f.forca;
}

/* olhar: { sci: [nomes], p: [0..1], bicho: o que parece, anuro: 0..1 }, da visão pura; peso(sci): pesoDoLugar.
   Devolve a lista das espécies com a chance de cada uma, já contando o lugar. */
export function chancesDaFoto(olhar, peso = () => 1) {
  const l = olhar.sci.map((sci, i) => [sci, olhar.p[i] * peso(sci)]), soma = l.reduce((s, [, v]) => s + v, 0) || 1;
  return l.map(([sci, v]) => [sci, v / soma * olhar.anuro]).sort((a, b) => b[1] - a[1]);
}
// abaixo disto, a foto não parece de um anuro adulto. Medido nas fotos de teste: perto de 1 em cada 70 anuros de verdade fica abaixo
export const corteDoAnuro = () => R?.foto?.corte ?? .8;
// a nota não é a chance de acertar: a régua medida nas fotos de teste corrige. Há uma para quando se sabe o lugar e outra para quando não
export const reguaDaFoto = (p, lugar = true) => { const r = (!lugar && R?.foto?.semLugar) || R?.foto?.regua; if (!r) return p; let i = 1; while (i < r.length - 1 && r[i][0] < p) i++; const [a, b] = [r[i - 1], r[i]]; return entre(a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0] || 1), 0, .99); };

/* ------------------------------------------------------------ foto e canto */

/* A foto mostra um bicho só; a gravação pode ter vários cantando. Quem foi fotografado durante a gravação pode ser um dos que
   cantavam (na maioria das vezes) ou outro qualquer da região. fotos: chancesDaFoto; cantos: [[sci, chance de estar cantando]]. */
export function cruzar(fotos, cantos, juntos = R?.foto?.juntos ?? .7) {
  const total = cantos.reduce((s, [, p]) => s + p, 0); if (!total) return fotos;
  const canta = new Map(cantos.map(([s, p]) => [s, p / Math.max(1, total)])), resto = 1 - juntos * Math.min(1, total), media = 1 / Math.max(20, fotos.length);
  const l = fotos.map(([sci, p]) => [sci, p * (resto * media + juntos * (canta.get(sci) || 0))]), soma = l.reduce((s, [, v]) => s + v, 0) || 1, tudo = fotos.reduce((s, [, p]) => s + p, 0);
  return l.map(([sci, v]) => [sci, v / soma * tudo]).sort((a, b) => b[1] - a[1]);
}
// E o contrário: a foto do bicho também dá força ao canto dele. cantos: [[sci, chance]]; devolve sci -> chance nova
export function confirmarCanto(fotos, cantos, juntos = R?.foto?.juntos ?? .7) {
  const n = Math.max(1, cantos.reduce((s, [, p]) => s + p, 0)), media = 1 / Math.max(20, fotos.length), p = new Map(fotos), fundo = fotos.reduce((s, [, q]) => s + q, 0) * (1 - juntos) + .02;
  const parte = ([sci, c]) => (p.get(sci) || 0) * juntos * c / n / media, tudo = cantos.reduce((s, x) => s + parte(x), 0);
  return new Map(cantos.map(([sci, c]) => { const outros = fundo + tudo - parte([sci, c]), a = (p.get(sci) || 0) * juntos / n / media, k = (outros + a) / outros * c / Math.max(1e-6, 1 - c); return [sci, Math.min(.99, k / (1 + k))]; }));
}

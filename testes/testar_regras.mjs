// Testa as regras que decidem "ouvi esta espécie" (apps/legacy/decisao.js), sem navegador: node testes/testar_regras.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Decisor, REGRAS, certeza } from '../apps/legacy/decisao.js';

const ok = t => console.log('  ok ', t), total = 4;
// situacoes: onde cada espécie vive; notas: a nota de cada uma, igual em todas as escutas
function ouvir(situacoes, notas, parecidas = {}, escutas = 6, treinada = () => true, mais = {}) {
  const d = new Decisor({ total, situacoes, parecidas, treinada, ...mais }); for (let t = 0; t < escutas; t++) d.ouvir(t + 3, Float32Array.from(notas), []); return d;
}
let l = ouvir(['esperada', 'longe', 'fora', 'fora'], [0.6, 0.9, 0, 0], { 0: [1], 1: [0] }).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.deepEqual(l[0].rivais, [1]); assert.equal(certeza(l[0]).grau, 2); ok('entre duas parecidas, vence a que vive no lugar, e a certeza cai');
l = ouvir(['esperada', 'longe', 'fora', 'fora'], [0.6, 0.9, 0, 0]).lista();
assert.deepEqual(l.map(a => a.i), [1, 0]); ok('duas que não se parecem podem cantar juntas: aparecem as duas');
l = ouvir(['esperada', 'esperada', 'fora', 'fora'], [0.9, 0.4, 0, 0], { 0: [1] }).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.deepEqual(l[0].rivais, [1]); ok('se as duas vivem no lugar, a bem mais forte fica, e a outra vira “também pode ser”');
l = ouvir(['esperada', 'esperada', 'fora', 'fora'], [0.9, 0.8, 0, 0], { 0: [1] }).lista();
assert.deepEqual(l.map(a => a.i), [0, 1]); ok('quase empatadas: o app mostra as duas');
l = ouvir(['longe', 'fora', 'fora', 'fora'], [0.7, 0.9, 0, 0]).lista();
assert.equal(l.length, 0); ok('espécie de longe com nota média não é afirmada');
l = ouvir(['esperada', 'fora', 'fora', 'fora'], [0.9, 0, 0, 0]).lista();
assert.equal(certeza(l[0]).texto, 'muito provável'); l = ouvir(['esperada', 'fora', 'fora', 'fora'], [0.9, 0, 0, 0], {}, 6, () => false).lista(); assert.equal(certeza(l[0]).texto, 'provável'); ok('espécie em teste nunca chega a “muito provável”');
l = ouvir(['esperada', 'fora', 'fora', 'fora'], [0.3, 0, 0, 0], {}, 1).lista();
assert.equal(l.length, 0); ok('um segundo solto não basta');
{ const g = new Decisor({ total, situacoes: ['esperada', 'esperada', 'fora', 'fora'], parecidas: { 0: [1, 2] }, gemeas: { 0: [1, 2] } }); for (let t = 0; t < 6; t++) g.ouvir(t + 3, Float32Array.of(0.95, 0, 0, 0), []); l = g.lista(); assert.deepEqual(l[0].rivais, [1]); assert.equal(certeza(l[0]).texto, 'provável'); ok('canto igual ao de outra que vive aqui: o app avisa que pode ser a outra'); }
l = ouvir(['esperada', 'longe', 'longe', 'fora'], [0.12, 0.9, 0, 0], {}, 6, () => true, { iguais: { 1: [2, 0] } }).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.deepEqual(l[0].rivais, [1]); assert.equal(certeza(l[0]).texto, 'talvez'); ok('soou como uma que não vive aqui, e a de canto quase igual vive: o app diz a daqui, com “talvez”, e avisa da outra');
l = ouvir(['esperada', 'longe', 'rara', 'fora'], [0.6, 0.9, 0.7, 0], {}, 6, () => true, { iguais: { 1: [0], 2: [0] } }).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.deepEqual([...l[0].rivais].sort(), [1, 2]); assert.equal(l[0].momentos.length, 1); ok('duas de fora que soam como a daqui: tudo vira a daqui');
l = ouvir(['esperada', 'rara', 'fora', 'fora'], [0, 0.97, 0, 0], {}, 6, () => true, { iguais: { 1: [0] } }).lista();
assert.deepEqual(l.map(a => a.i), [1]); ok('se o canto da rara é claríssimo, fica a rara');
l = ouvir(['esperada', 'longe', 'fora', 'fora'], [0, 0.9, 0, 0]).lista();
assert.equal(certeza(l[0]).texto, 'talvez'); ok('espécie de longe nunca passa de “talvez”');
l = ouvir(null, [0.95, 0.85, 0.7, 0]).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.deepEqual(l[0].rivais, [1]); assert.equal(certeza(l[0]).texto, 'provável'); ok('sem lugar escolhido: só a mais forte de cada momento, e com nota mais alta');
l = ouvir(null, [0.85, 0, 0, 0], {}, 6, () => true, { nova: () => true }).lista();
assert.equal(l.length, 0); ok('sem lugar, espécie ensinada com poucas gravações precisa de nota ainda mais alta');
l = ouvir(['esperada', 'longe', 'fora', 'fora'], [REGRAS.tetoUma, REGRAS.tetoUma, 0, 0]).lista();
assert.deepEqual(l.map(a => a.i), [0]); assert.equal(certeza(l[0]).texto, 'talvez'); assert.equal(ouvir(null, [REGRAS.tetoUma, 0, 0, 0]).lista().length, 0); ok('espécie aprendida com uma gravação só: “talvez” no máximo, e só onde ela é esperada');
const d = ouvir(['esperada', 'esperada', 'fora', 'fora'], [0.08, 0.05, 0, 0]); assert.equal(d.lista().length, 0); assert.deepEqual(d.palpites(), [0, 1]); ok('ouviu anuro sem certeza: só mostra palpites');
// o lugar: o mapa do modelo não espera a Gastrotheca pulchra em Murici, AL, mas uma gravação conferida à mão foi feita lá
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(await readFile(new URL(u), 'utf8')) }); const { situacoesEm } = await import('../apps/legacy/catalogo.js');
const sit = async (gravada, lat, lon) => (await situacoesEm([{ sci: 'Gastrotheca pulchra', pa: 'BR', gravada }], { lat, lon }, [0.12]))[0], murici = [[-9.2, -35.9]];
assert.equal(await sit(undefined, -9.21, -35.88), 'rara'); assert.equal(await sit(murici, -9.21, -35.88), 'esperada'); assert.equal(await sit(murici, -8.05, -34.9), await sit(undefined, -8.05, -34.9)); ok('perto de uma gravação conferida à mão, a espécie é esperada; longe dela, nada muda');
// quanto confiar: porcentagem, frase e o encontro da foto com o canto (apps/legacy/juntar.js)
const { abrirRegua, dizer, chanceDoCanto, pesoDoLugar, chancesDaFoto, cruzar, confirmarCanto } = await import('../apps/legacy/juntar.js'); await abrirRegua();
assert.deepEqual([.95, .9, .8, .7, .5, .4, .2].map(p => dizer(p).texto), ['muito provável', 'muito provável', 'provável', 'provável', 'talvez', 'talvez', 'pouco provável']); assert.equal(dizer(1).pct, 99); assert.equal(dizer(0).pct, 1); ok('as frases combinam com a porcentagem, e o app nunca diz 100%');
const canto = (melhor, mais = {}) => chanceDoCanto({ melhor, vezes: 6, situacao: 'esperada', treinada: true, rivais: [], ...mais }).p;
assert(canto(.9) > canto(.6) && canto(.6) > canto(.3)); assert(canto(.9) > canto(.9, { rivais: [1] }) && canto(.9) > canto(.9, { situacao: 'rara' }) && canto(.9, { situacao: 'rara' }) > canto(.9, { situacao: 'longe' }) && canto(.9, { situacao: 'longe' }) > canto(.9, { situacao: 'fora' })); assert.equal(chanceDoCanto({ melhor: .49, vezes: 30, situacao: 'esperada', treinada: true, rivais: [], uma: true }).texto, 'talvez'); ok('nota maior dá mais confiança; rival, espécie incomum e uma gravação só dão menos');
assert(pesoDoLugar('esperada', .5) > pesoDoLugar('esperada', .01) && pesoDoLugar('esperada', 0) > pesoDoLugar('rara', 0) && pesoDoLugar('rara', 0) > pesoDoLugar('fora', null));
const olhar = { sci: ['A', 'B', 'C', ...Array.from({ length: 40 }, (_, k) => 'x' + k)], p: [.4, .35, .2, ...Array(40).fill(.00125)], anuro: 1 }, foto = chancesDaFoto(olhar), chance = (l, s) => l.find(([x]) => x === s)[1];
const junto = cruzar(foto, [['B', .9]]); assert.equal(foto[0][0], 'A'); assert.equal(junto[0][0], 'B'); assert(chance(junto, 'B') > .8); assert(Math.abs(junto.reduce((s, [, p]) => s + p, 0) - 1) < 1e-6); ok('a foto sozinha apontava uma; com o canto da outra na gravação, a certa passa à frente');
const nada = cruzar(foto, [['Z', .9]]); assert.equal(nada[0][0], 'A'); assert(Math.abs(chance(nada, 'A') / chance(nada, 'B') - .4 / .35) < 1e-6); ok('se o canto é de um bicho que a foto não mostra, a foto continua valendo');
const c2 = confirmarCanto([['A', .9], ['B', .1]], [['A', .6], ['Q', .5]]); assert(c2.get('A') > .85 && c2.get('Q') <= .51); ok('ver o bicho também dá força ao canto dele, e só ao dele');
console.log('Tudo certo.');
